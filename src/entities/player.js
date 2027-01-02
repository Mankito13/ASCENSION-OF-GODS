// Player Entity: Hits-based HP & Shield, Mana, 2 Weapon Slots, Divine Ability (Mana + Seconds CD),
// All 5 Gods' Passives, Procedural Animations, and Dual-Aim Ground Preview.

import * as THREE from 'three';
import { PLAYER_CONFIG, TILE_SIZE } from '../core/constants.js';
import { getGodStatsAtLevel } from '../data/gods.js';
import { getSkinById } from '../data/skins.js';
import { getStarterWeapon } from '../data/weapons.js';
import { createGodModel, createWeaponMesh, setHitFlash } from './models.js';
import { animateGodHaloAndExtras } from './skinModels.js';
import { createStatusVfxRig, updateStatusVfxRig, disposeStatusVfxRig } from './statusEffects.js';
import { clamp, angleBetween, angleDiff, dist2D } from '../core/math.js';

export const ALCHEMION_ELEMENTS = ['fire', 'ice', 'poison', 'thunder'];
export const ALCHEMION_ELEMENT_META = {
  fire: { icon: '🔥', label: 'Fuego', core: 0xff5400, ring: 0xffe066, style: 'player-dmg' },
  ice: { icon: '❄️', label: 'Hielo', core: 0x7ef5ff, ring: 0xd9fbff, style: 'shield' },
  poison: { icon: '☠️', label: 'Veneno', core: 0x56f07a, ring: 0xc77dff, style: 'heal' },
  thunder: { icon: '⚡', label: 'Trueno', core: 0x38d9ff, ring: 0xffe57f, style: 'info' },
};

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.godId = 'kronar';
    this.godConfig = null;
    this.level = 1;
    this.weaponUpgraded = false;
    this.skinId = null;
    this.visualAscended = false;
    this.weaponSkinResolver = null;

    this.x = 0;
    this.z = 0;
    this.radius = PLAYER_CONFIG.RADIUS;
    this.facingAngle = -Math.PI / 2;
    this.aimAngle = -Math.PI / 2;
    this.lastMoveAngle = -Math.PI / 2;
    this.aimTargetPos = { x: 0, z: 0 };

    // Discrete Hit Resources
    this.maxHp = 6;
    this.hp = 6;
    this.maxShield = 6;
    this.shield = 6;
    this.maxMana = 120;
    this.mana = 120;

    this.timeSinceDamage = 99;
    this.shieldRegenAccum = 0;
    this.invulnTimer = 0;
    this.hitFlashTimer = 0;

    // 2 Weapon Slots (independent per-slot cooldowns prevent quick-swap spam)
    this.weapons = [null, null];
    this.activeSlot = 0;
    this.slotCooldowns = [0, 0];
    this.slotMaxCooldowns = [0, 0];
    this.emergencyNoticeTimer = 0;
    this.sylvanaHitCounter = 0;

    // Divine Ability (starts READY = 0 cooldown!)
    this.abilityCooldown = 0;
    this.abilityMaxCooldown = 8;
    this.abilityWasReady = true;

    // Active Movement States (Kronar Leap / Zephyrion Dash)
    this.leapState = null;
    this.dashState = null;
    this.zephyrBoostTimer = 0;
    this.slowTimer = 0;
    this.sylvanaPulseTimer = 0;
    this.sylvanaPulseCount = 0;
    this.staticChargeHits = 0;
    this.staticHasteTimer = 0;
    this.hasActiveClones = false;
    this.alchemionNextRune = ALCHEMION_ELEMENTS[Math.floor(Math.random() * ALCHEMION_ELEMENTS.length)];
    this.alchemionNextRune2 = ALCHEMION_ELEMENTS[Math.floor(Math.random() * ALCHEMION_ELEMENTS.length)];
    this.alchemionHasteTimer = 0;
    this.alchemionShieldKillCd = 0;
    this.alchemionPassiveNoticeCd = 0;
    this.alchemionTransmuteCd = 0;
    this.alchemionAimHolding = false;
    this.hasActiveTurrets = false;
    this.hefaestionAimHolding = false;
    this.seleneiraAimHolding = false;
    this.dualWieldTimer = 0;
    this.dualWieldMaxDuration = 4.5;
    this.aureliusTemperTimer = 0;
    this._dualParticleAccum = 0;
    this.umbralCastSurgeTimer = 0;
    this._umbralSparkAccum = 0;
    this.bowCharging = false;
    this.bowCharge = 0;
    this.bowFullFlashDone = false;
    this.bowManualAimed = false;
    this.bowLastManualAngle = 0;
    this.petaliaBreezeTimer = 0;

    // Unified 4 Elemental Status Effects (Burn, Frost/Freeze, Poison/Friendly-Fire, Shock/Root)
    this.burnTimer = 0;
    this.burnTick = 0;
    this.frostStacks = 0;
    this.frostDecayTimer = 0;
    this.freezeTimer = 0;
    this.freezeImmuneTimer = 0;
    this.poisonTimer = 0;
    this.poisonTick = 0;
    this.shockStacks = 0;
    this.shockDecayTimer = 0;
    this.rootTimer = 0;
    this.rootImmuneTimer = 0;
    this.statusRig = null;

    // Run-Only Divine Blessings
    this.blessings = [];
    this.blessingIds = new Set();
    this.blessingKillCounter = 0;
    this.shockWardHasteTimer = 0;
    this.phoenixUsed = false;
    this.wardNoticeCd = 0;

    // Animation timers
    this.animTime = 0;
    this.walkCycle = 0;
    this.attackAnimTimer = 0;
    this.offhandAttackAnimTimer = 0;
    this.offhandPopTimer = 0;
    this.abilityAnimTimer = 0;
    this.alive = true;
    this.defeatAnimTimer = 0;

    this.model = null;
    this.weaponMesh = null;
    this.offhandWeaponMesh = null;

    // Dual-Aim Ground Preview & Auto-Aim Reticle
    this.previewGroup = new THREE.Group();
    this.previewGroup.position.y = 0.09;
    this.previewGroup.visible = false;
    this.scene.add(this.previewGroup);
    this._buildAimPreviews();

    const lockGroup = new THREE.Group();
    const lockOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.88, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffd15c,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    lockOuter.rotation.x = -Math.PI / 2;
    const lockInner = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 4),
      new THREE.MeshBasicMaterial({
        color: 0xfff5c2,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    );
    lockInner.rotation.x = -Math.PI / 2;
    lockInner.position.y = 0.02;
    lockGroup.add(lockOuter, lockInner);
    lockGroup.position.y = 0.12;
    lockGroup.visible = false;
    lockGroup.userData.outer = lockOuter;
    lockGroup.userData.inner = lockInner;
    this.lockReticle = lockGroup;
    this.scene.add(this.lockReticle);
  }

  _buildAimPreviews() {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x62efff,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const edgeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Line preview (centered from origin forward along +X)
    this.previewLine = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.36), mat.clone());
    this.previewLine.rotation.x = -Math.PI / 2;
    this.previewLine.geometry.translate(0.5, 0, 0);
    this.previewGroup.add(this.previewLine);

    // Cone preview (dynamic sector rebuilt cleanly or scaled)
    this.previewCone = new THREE.Mesh(new THREE.CircleGeometry(1, 20, -Math.PI / 4, Math.PI / 2), mat.clone());
    this.previewCone.rotation.x = -Math.PI / 2;
    this.previewGroup.add(this.previewCone);

    const makeCirclePreview = () => {
      const grp = new THREE.Group();
      const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 28), mat.clone());
      fill.rotation.x = -Math.PI / 2;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.90, 1.0, 28), edgeMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.01;
      const centerDot = new THREE.Mesh(
        new THREE.CircleGeometry(0.16, 16),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      centerDot.rotation.x = -Math.PI / 2;
      centerDot.position.y = 0.02;
      centerDot.visible = false;
      grp.add(fill, ring, centerDot);
      grp.userData.fill = fill;
      grp.userData.ring = ring;
      grp.userData.centerDot = centerDot;
      grp.visible = false;
      this.scene.add(grp);
      return grp;
    };

    // Parabolic / Sky-Lightning / Elemental Rune Circle previews (primary + secondary for Alchemion Lv.4+/Ascended!)
    this.previewCircle = makeCirclePreview();
    this.previewCircle2 = makeCirclePreview();
  }

  getSkinVfx() {
    return this.skinId ? getSkinById(this.skinId)?.vfx || null : null;
  }

  initForRun(godId, level, weaponUpgraded, spawnPos, ascended = false, cosmetics = null) {
    this.godId = godId;
    this.level = level;
    this.weaponUpgraded = weaponUpgraded;
    this.ascended = Boolean(ascended);
    if (cosmetics) {
      this.skinId = cosmetics.skinId || null;
      this.visualAscended = cosmetics.visualAscended !== undefined ? Boolean(cosmetics.visualAscended) : this.ascended;
      if (typeof cosmetics.weaponSkinResolver === 'function') {
        this.weaponSkinResolver = cosmetics.weaponSkinResolver;
      }
    } else {
      this.visualAscended = this.ascended;
    }
    this.godConfig = getGodStatsAtLevel(godId, level, this.ascended);
    const st = this.godConfig.stats;

    this.maxHp = st.hp;
    this.hp = st.hp;
    this.maxShield = st.shield;
    this.shield = st.shield;
    this.maxMana = st.mana;
    this.mana = st.mana;

    this.x = spawnPos.x;
    this.z = spawnPos.z;
    this.facingAngle = -Math.PI / 2;
    this.aimAngle = -Math.PI / 2;
    this.lastMoveAngle = -Math.PI / 2;

    this.timeSinceDamage = 99;
    this.shieldRegenAccum = 0;
    this.invulnTimer = 0;
    this.hitFlashTimer = 0;
    this.slotCooldowns = [0, 0];
    this.slotMaxCooldowns = [0, 0];
    this.emergencyNoticeTimer = 0;
    this.sylvanaHitCounter = 0;

    // Reset Run Blessings
    this.blessings = [];
    this.blessingIds.clear();
    this.blessingKillCounter = 0;

    // Ability starts CHARGED and ready!
    this.abilityMaxCooldown = st.abilityCd;
    this.abilityCooldown = 0;
    this.abilityWasReady = true;

    this.leapState = null;
    this.dashState = null;
    this.zephyrBoostTimer = 0;
    this.slowTimer = 0;
    this.sylvanaPulseTimer = 0;
    this.sylvanaPulseCount = 0;
    this.staticChargeHits = 0;
    this.staticHasteTimer = 0;
    this.hasActiveClones = false;
    this.rollNextAlchemionRune();
    this.alchemionHasteTimer = 0;
    this.alchemionShieldKillCd = 0;
    this.alchemionPassiveNoticeCd = 0;
    this.alchemionTransmuteCd = 0;
    this.alchemionAimHolding = false;
    this.hasActiveTurrets = false;
    this.hefaestionAimHolding = false;
    this.dualWieldTimer = 0;
    this.dualWieldMaxDuration = st.dualDuration || 4.5;
    this.aureliusTemperTimer = 0;
    this._dualParticleAccum = 0;
    this.umbralCastSurgeTimer = 0;
    this._umbralSparkAccum = 0;
    this.bowCharging = false;
    this.bowCharge = 0;
    this.bowFullFlashDone = false;
    this.petaliaBreezeTimer = 0;
    this.shockWardHasteTimer = 0;
    this.petHasteTimer = 0;
    this.phoenixUsed = false;
    this.wardNoticeCd = 0;
    this.clearStatuses();

    this.alive = true;
    this.defeatAnimTimer = 0;
    this.attackAnimTimer = 0;
    this.abilityAnimTimer = 0;

    // Weapons: Starter in Slot 0 (0 mana base, 2-4 mana Lv.5 forged), Slot 1 empty (or carried from Lobby Prayer Statue!)
    this.weapons = [getStarterWeapon(godId, weaponUpgraded), null];
    this.activeSlot = 0;

    // Dispose prior status rig if reinitializing a run
    if (this.statusRig) {
      disposeStatusVfxRig(this.statusRig);
      this.statusRig = null;
    }

    // Build 3D model (Base, Supreme Ascended Form, or Equipped Season Skin!)
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.model = createGodModel(godId, this.visualAscended, this.skinId);
    if (this.model.runeOrbGroup2) {
      this.model.runeOrbGroup2.visible = (st.runeCount || 1) >= 2;
    }
    this.group.add(this.model.root);
    this.statusRig = createStatusVfxRig(1.08);
    this.group.add(this.statusRig.root);
    this._refreshWeaponVisual();
    this.group.position.set(this.x, 0, this.z);
    this.group.visible = true;
  }

  /**
   * Rebuilds the live Player 3D model, stats & starter weapon in-place (used during the Supreme Forger
   * anvil + lightning bolt evolution cinematic and in-lobby level-ups!) while preserving any Prayer Statue weapon.
   */
  rebuildForProgress(level, weaponUpgraded, ascended, cosmetics = null, { preserveVitals = false } = {}) {
    const oldStarterId = getStarterWeapon(this.godId, this.weaponUpgraded)?.id;
    const oldBaseId = getStarterWeapon(this.godId, false)?.id;
    const prevHp = this.hp;
    const prevShield = this.shield;
    const prevMana = this.mana;
    const prevAbilityCd = this.abilityCooldown;
    const prevDualTimer = this.dualWieldTimer;
    this.level = level;
    this.weaponUpgraded = Boolean(weaponUpgraded);
    this.ascended = Boolean(ascended);
    if (cosmetics) {
      this.skinId = cosmetics.skinId || null;
      this.visualAscended = cosmetics.visualAscended !== undefined ? Boolean(cosmetics.visualAscended) : this.ascended;
      if (typeof cosmetics.weaponSkinResolver === 'function') {
        this.weaponSkinResolver = cosmetics.weaponSkinResolver;
      }
    } else if (!this.ascended) {
      this.visualAscended = false;
    }
    this.godConfig = getGodStatsAtLevel(this.godId, this.level, this.ascended);
    const st = this.godConfig.stats;

    this.maxHp = st.hp;
    this.maxShield = st.shield;
    this.maxMana = st.mana;
    this.abilityMaxCooldown = st.abilityCd;
    this.dualWieldMaxDuration = st.dualDuration || 4.5;
    if (preserveVitals) {
      this.hp = Math.min(this.maxHp, prevHp);
      this.shield = Math.min(this.maxShield, prevShield);
      this.mana = Math.min(this.maxMana, prevMana);
      this.abilityCooldown = prevAbilityCd;
      this.dualWieldTimer = prevDualTimer;
    } else {
      this.hp = st.hp;
      this.shield = st.shield;
      this.mana = st.mana;
      this.abilityCooldown = 0;
      this.dualWieldTimer = 0;
      this.aureliusTemperTimer = 0;
      this.umbralCastSurgeTimer = 0;
      this._umbralSparkAccum = 0;
    }

    // Upgrade starter weapon slot in place if still equipped, preserving any Prayer Statue weapon in the other slot!
    const newStarter = getStarterWeapon(this.godId, this.weaponUpgraded);
    let replacedStarter = false;
    for (let i = 0; i < this.weapons.length; i++) {
      if (
        this.weapons[i] &&
        (this.weapons[i].isStarter ||
          this.weapons[i].id === oldStarterId ||
          this.weapons[i].id === oldBaseId ||
          this.weapons[i].rarity === 'starter')
      ) {
        this.weapons[i] = newStarter;
        replacedStarter = true;
        break;
      }
    }
    if (!replacedStarter && !this.weapons[0]) {
      this.weapons[0] = newStarter;
    }

    if (this.statusRig) {
      disposeStatusVfxRig(this.statusRig);
      this.statusRig = null;
    }
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.model = createGodModel(this.godId, this.visualAscended, this.skinId);
    if (this.model.runeOrbGroup2) {
      this.model.runeOrbGroup2.visible = (st.runeCount || 1) >= 2;
    }
    this.group.add(this.model.root);
    this.statusRig = createStatusVfxRig(1.08);
    this.group.add(this.statusRig.root);
    this.group.position.set(this.x, 0, this.z);
    if (this.model?.root) {
      this.model.root.rotation.y = Math.PI / 2 - (this.facingAngle || 0);
    }
    this._refreshWeaponVisual();
  }

  rollNextAlchemionRune() {
    this.alchemionNextRune = ALCHEMION_ELEMENTS[Math.floor(Math.random() * ALCHEMION_ELEMENTS.length)];
    this.alchemionNextRune2 = ALCHEMION_ELEMENTS[Math.floor(Math.random() * ALCHEMION_ELEMENTS.length)];
    return this.alchemionNextRune;
  }

  /**
   * Alchemion Passive ("Catalizador Rúnico"): whenever ANY Unstable Rune detonates
   * (Forged Rune, dungeon Rune trap, or Rune-Bearer Leaper), restore +15 Mana & grant +18% speed for 2.5s!
   */
  onUnstableRuneDetonated(game) {
    if (!this.alive || this.godId !== 'alchemion') return;
    this.addMana(15);
    this.alchemionHasteTimer = Math.max(this.alchemionHasteTimer, 2.5);
    if (game && this.alchemionPassiveNoticeCd <= 0) {
      this.alchemionPassiveNoticeCd = 0.65;
      game.combat.spawnParticles(this.x, 1.15, this.z, 0x3ef0be, 7, 4.4, 0.85);
      game.spawnFloatingText(this.x, 2.25, this.z, '⚗️ +15✦ · +VEL', 'mana');
    }
  }

  clearStatuses() {
    this.burnTimer = 0;
    this.burnTick = 0;
    this.frostStacks = 0;
    this.frostDecayTimer = 0;
    this.freezeTimer = 0;
    this.freezeImmuneTimer = 0;
    this.poisonTimer = 0;
    this.poisonTick = 0;
    this.shockStacks = 0;
    this.shockDecayTimer = 0;
    this.rootTimer = 0;
    this.rootImmuneTimer = 0;
    this.slowTimer = 0;
  }

  get fireCooldown() {
    return this.slotCooldowns[this.activeSlot] || 0;
  }

  set fireCooldown(val) {
    this.slotCooldowns[this.activeSlot] = Math.max(0, val);
  }

  getSlotCooldownRatio(slot) {
    const cd = this.slotCooldowns[slot] || 0;
    const maxCd = this.slotMaxCooldowns[slot] || 0;
    if (cd <= 0 || maxCd <= 0) return 0;
    return Math.min(1, Math.max(0, cd / maxCd));
  }

  hasBlessing(id) {
    return this.blessingIds.has(id);
  }

  addBlessing(blessingDef, game = null) {
    if (!blessingDef || this.blessingIds.has(blessingDef.id)) return false;
    this.blessings.push(blessingDef);
    this.blessingIds.add(blessingDef.id);

    if (blessingDef.id === 'aegis_plate') {
      this.maxShield += 2;
      this.shield = this.maxShield;
    } else if (blessingDef.id === 'titan_heart') {
      this.maxHp += 2;
      this.healHp(2);
    } else if (blessingDef.id === 'astral_conduit') {
      this.maxMana += 45;
      this.addMana(45);
    } else if (blessingDef.id === 'quick_prayer') {
      this.abilityMaxCooldown = Number((this.abilityMaxCooldown * 0.78).toFixed(2));
      this.abilityCooldown = Math.min(this.abilityCooldown, this.abilityMaxCooldown);
    } else if (blessingDef.id === 'fire_ward') {
      this.burnTimer = 0;
      this.burnTick = 0;
    } else if (blessingDef.id === 'frost_ward') {
      this.frostStacks = 0;
      this.frostDecayTimer = 0;
      this.freezeTimer = 0;
    } else if (blessingDef.id === 'poison_ward') {
      this.poisonTimer = 0;
      this.poisonTick = 0;
    } else if (blessingDef.id === 'shock_ward') {
      this.shockStacks = 0;
      this.shockDecayTimer = 0;
      this.rootTimer = 0;
    } else if (blessingDef.id === 'prismatic_bastion') {
      this.clearStatuses();
      this.maxHp += 1;
      this.healHp(1);
      this.maxShield += 1;
      this.healShield(1);
    }

    if (game) {
      game.sound.playUpgrade();
      game.combat.spawnShockwave(this.x, this.z, 3.2, 0x63e6be, 0.45);
      game.combat.spawnParticles(this.x, 1.2, this.z, 0xffe066, 16, 6.5, 1.15);
      game.spawnFloatingText(this.x, 2.4, this.z, `${blessingDef.icon} ${blessingDef.name}`, 'crit');
    }
    return true;
  }

  hasFireImmunity() {
    return this.hasBlessing('fire_ward') || this.hasBlessing('prismatic_bastion');
  }

  hasFrostImmunity() {
    return this.hasBlessing('frost_ward') || this.hasBlessing('prismatic_bastion');
  }

  hasPoisonImmunity() {
    return this.hasBlessing('poison_ward') || this.hasBlessing('prismatic_bastion');
  }

  hasShockImmunity() {
    return this.hasBlessing('shock_ward') || this.hasBlessing('prismatic_bastion');
  }

  getDamageMult() {
    let m = 1.0;
    if (this.hasBlessing('solar_fury')) m *= 1.28;
    if (this.hasBlessing('ricochet_bless')) m *= 1.15;
    return m;
  }

  getFireRateMult() {
    let m = this.hasBlessing('wind_strider') ? 1.2 : 1.0;
    if (this.staticHasteTimer > 0) m *= 1.15;
    if (this.hasActiveClones) m *= 1.10;
    if (this.hasActiveTurrets) m *= 1.15;
    if (this.petHasteTimer > 0) m *= 1.22;
    return m;
  }

  getCritBonus() {
    let c = 0;
    if (this.hasBlessing('thunder_crits')) c += 0.08;
    if (this.hasBlessing('executioner_mark')) c += 0.06;
    if (this.petaliaBreezeTimer > 0) c += 0.10;
    return c;
  }

  _resetBowCharge() {
    this.bowCharging = false;
    this.bowCharge = 0;
    this.bowFullFlashDone = false;
    this.bowManualAimed = false;
  }

  _resolveWeaponSkinId(weaponId) {
    if (!weaponId || typeof this.weaponSkinResolver !== 'function') return null;
    return this.weaponSkinResolver(weaponId) || null;
  }

  _refreshWeaponVisual() {
    if (!this.model) return;
    while (this.model.weaponPivot.children.length > 0) {
      this.model.weaponPivot.remove(this.model.weaponPivot.children[0]);
    }
    const w = this.getActiveWeapon();
    if (w) {
      const wSkinId = this._resolveWeaponSkinId(w.id);
      this.weaponMesh = createWeaponMesh(w.id, w.color, w.type, w.rarity, wSkinId);
      const isNyxarioDagger =
        wSkinId === 'wskin_nyxario_eclipse' || w.id === 'starter_nyxario' || w.id === 'starter_nyxario_lv5';
      if (this.godId === 'nyxario' && isNyxarioDagger && (wSkinId === 'wskin_nyxario_eclipse' || this.skinId === 'nyxario_eclipse')) {
        this.weaponMesh.rotation.set(0.14, 0.36, 0.08);
      }
      this.model.weaponPivot.add(this.weaponMesh);
    }
    this._refreshOffhandWeaponVisual();
  }

  /**
   * Materializes a matching twin copy of the currently equipped weapon in Aurelius's opposite hand
   * while "Furia Dual" is active (automatically updates if the player swaps weapons mid-ability!).
   */
  _refreshOffhandWeaponVisual() {
    if (!this.model?.offhandWeaponPivot) return;
    const pivot = this.model.offhandWeaponPivot;
    while (pivot.children.length > 0) {
      pivot.remove(pivot.children[0]);
    }
    this.offhandWeaponMesh = null;

    const w = this.getActiveWeapon();
    const wSkinId = w ? this._resolveWeaponSkinId(w.id) : null;
    const isAureliusDual = this.godId === 'aurelius' && this.dualWieldTimer > 0 && Boolean(w);
    const isNyxarioDagger =
      Boolean(w) &&
      (wSkinId === 'wskin_nyxario_eclipse' || w.id === 'starter_nyxario' || w.id === 'starter_nyxario_lv5');
    const isNyxarioTwin =
      this.godId === 'nyxario' &&
      isNyxarioDagger &&
      (wSkinId === 'wskin_nyxario_eclipse' || (this.skinId === 'nyxario_eclipse' && this.visualAscended));
    const shouldShow = isAureliusDual || isNyxarioTwin;
    pivot.visible = shouldShow;
    if (!shouldShow) return;

    const mesh = createWeaponMesh(w.id, w.color, w.type, w.rarity, wSkinId);
    if (isNyxarioTwin) {
      mesh.rotation.set(0.14, -0.36, -0.08);
      pivot.add(mesh);
      pivot.userData.glowRing = null;
      this.offhandWeaponMesh = mesh;
      return;
    }
    const skinVfx = this.getSkinVfx();
    // Luminous summoning halo ring around the offhand grip so Furia Dual reads unmistakably at a glance!
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.044, 6, 14),
      new THREE.MeshBasicMaterial({
        color: skinVfx ? skinVfx.primary : this.ascended ? 0xffe57f : 0x62b4ff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glowRing.position.set(0, 0.04, 0.28);
    glowRing.userData.isOffhandRing = true;
    pivot.add(mesh, glowRing);
    pivot.userData.glowRing = glowRing;
    this.offhandWeaponMesh = mesh;
  }

  getActiveWeapon() {
    return this.weapons[this.activeSlot] || this.weapons[0];
  }

  swapWeapon(targetSlot = null) {
    if (targetSlot !== null) {
      if (targetSlot === this.activeSlot || !this.weapons[targetSlot]) return false;
      this.activeSlot = targetSlot;
    } else {
      const other = this.activeSlot === 0 ? 1 : 0;
      if (!this.weapons[other]) return false;
      this.activeSlot = other;
    }
    this._resetBowCharge();
    this._refreshWeaponVisual();
    return true;
  }

  equipWeapon(newWeapon, intoEmptySlot = false) {
    let targetSlot = this.activeSlot;
    if (intoEmptySlot && !this.weapons[1]) {
      this.weapons[1] = { ...newWeapon };
      this.activeSlot = 1;
      targetSlot = 1;
    } else {
      this.weapons[this.activeSlot] = { ...newWeapon };
    }
    this.slotCooldowns[targetSlot] = 0;
    this.slotMaxCooldowns[targetSlot] = 0;
    this._resetBowCharge();
    this._refreshWeaponVisual();
  }

  /**
   * Direct weapon acquisition:
   * - If either hand slot is empty, automatically equips into that empty hand and activates it!
   * - If both hands are occupied, swaps directly with the currently held weapon (`activeSlot`) and returns the discarded weapon.
   */
  equipWeaponDirect(newWeapon) {
    const emptySlot = !this.weapons[0] ? 0 : !this.weapons[1] ? 1 : -1;
    if (emptySlot !== -1) {
      this.weapons[emptySlot] = { ...newWeapon };
      this.activeSlot = emptySlot;
      this.slotCooldowns[emptySlot] = 0;
      this.slotMaxCooldowns[emptySlot] = 0;
      this._resetBowCharge();
      this._refreshWeaponVisual();
      return { action: 'equipped_empty', slot: emptySlot, discarded: null };
    }
    const discarded = this.weapons[this.activeSlot] ? { ...this.weapons[this.activeSlot] } : null;
    this.weapons[this.activeSlot] = { ...newWeapon };
    this.slotCooldowns[this.activeSlot] = 0;
    this.slotMaxCooldowns[this.activeSlot] = 0;
    this._resetBowCharge();
    this._refreshWeaponVisual();
    return { action: 'swapped', slot: this.activeSlot, discarded };
  }

  applySlow(duration) {
    if (!this.alive || this.leapState || this.dashState) return;
    if (this.hasBlessing('trap_walker')) return;
    this.slowTimer = Math.max(this.slowTimer, duration);
  }

  applyBurn(duration = 3.5, game = null) {
    if (!this.alive || this.leapState || this.dashState) return;
    if (this.hasFireImmunity()) {
      if (game && this.wardNoticeCd <= 0) {
        this.wardNoticeCd = 0.85;
        game.combat.spawnParticles(this.x, 1.0, this.z, 0xff9f1c, 5, 3.6, 0.78);
        game.spawnFloatingText(this.x, 2.15, this.z, '🔥 INMUNE', 'shield');
      }
      return;
    }
    const wasBurning = this.burnTimer > 0;
    this.burnTimer = Math.max(this.burnTimer, duration);
    if (!wasBurning) {
      this.burnTick = 1.5;
      if (game) {
        game.combat.spawnParticles(this.x, 1.0, this.z, 0xff6b2b, 6, 4.0, 0.85);
        game.spawnFloatingText(this.x, 2.15, this.z, '🔥 ¡QUEMADO!', 'player-dmg');
      }
    }
  }

  applyFrost(stacks = 1, { forceFreeze = false, slowDuration = 2.6, freezeDuration = 1.35 } = {}, game = null) {
    if (!this.alive || this.leapState || this.dashState) return false;
    if (this.hasFrostImmunity()) {
      if (game && this.wardNoticeCd <= 0) {
        this.wardNoticeCd = 0.85;
        game.combat.spawnParticles(this.x, 1.0, this.z, 0x7ef5ff, 5, 3.6, 0.78);
        game.spawnFloatingText(this.x, 2.15, this.z, '🧊 INMUNE', 'shield');
      }
      return false;
    }
    this.slowTimer = Math.max(this.slowTimer, slowDuration);
    if (this.freezeTimer > 0) return false;

    const shouldFreeze = forceFreeze || (this.freezeImmuneTimer <= 0 && this.frostStacks + stacks >= 3);
    if (shouldFreeze && (forceFreeze || this.freezeImmuneTimer <= 0)) {
      this.frostStacks = 0;
      this.frostDecayTimer = 0;
      this.freezeTimer = Math.max(this.freezeTimer, freezeDuration);
      this.freezeImmuneTimer = freezeDuration + 2.4;
      if (game) {
        game.sound.playFreeze();
        game.addShake(0.28);
        game.combat.spawnShockwave(this.x, this.z, 1.9, 0x7ef5ff, 0.30);
        game.combat.spawnParticles(this.x, 1.0, this.z, 0xb8f8ff, 12, 5.4, 0.95);
        game.spawnFloatingText(this.x, 2.2, this.z, '🧊 ¡CONGELADO!', 'shield');
      }
      return true;
    }

    this.frostStacks = Math.min(2, this.frostStacks + stacks);
    this.frostDecayTimer = 5.0;
    if (game) {
      game.combat.spawnParticles(this.x, 0.95, this.z, 0x7ef5ff, 5, 3.2, 0.78);
      game.spawnFloatingText(this.x, 2.1, this.z, `❄️ ESCARCHA ${this.frostStacks}/3`, 'shield');
    }
    return false;
  }

  applyPoison(duration = 6.0, game = null) {
    if (!this.alive || this.leapState || this.dashState) return;
    if (this.hasPoisonImmunity()) {
      if (game && this.wardNoticeCd <= 0) {
        this.wardNoticeCd = 0.85;
        game.combat.spawnParticles(this.x, 1.0, this.z, 0x56f07a, 5, 3.6, 0.78);
        game.spawnFloatingText(this.x, 2.15, this.z, '☠️ INMUNE', 'heal');
      }
      return;
    }
    const wasPoisoned = this.poisonTimer > 0;
    this.poisonTimer = Math.max(this.poisonTimer, duration);
    if (!wasPoisoned) {
      this.poisonTick = 1.8;
      if (game) {
        game.sound.playPoison();
        game.combat.spawnParticles(this.x, 1.1, this.z, 0x56f07a, 8, 4.2, 0.9);
        game.spawnFloatingText(this.x, 2.2, this.z, '☠️ ¡ENVENENADO!', 'heal');
      }
    }
  }

  applyShock(stacks = 1, { forceRoot = false, rootDuration = 1.15 } = {}, game = null) {
    if (!this.alive || this.leapState || this.dashState) return false;
    if (this.hasShockImmunity()) {
      if (this.hasBlessing('shock_ward') && this.wardNoticeCd <= 0) {
        this.wardNoticeCd = 0.45;
        this.addMana(18);
        this.shockWardHasteTimer = Math.max(this.shockWardHasteTimer, 2.5);
        if (game) {
          game.sound.playShieldRegen();
          game.combat.spawnShockwave(this.x, this.z, 1.7, 0x38d9ff, 0.24);
          game.combat.spawnParticles(this.x, 1.1, this.z, 0xffe57f, 8, 4.6, 0.85);
          game.spawnFloatingText(this.x, 2.2, this.z, '⚡ +18✦ · +VEL', 'mana');
        }
      } else if (game && this.wardNoticeCd <= 0) {
        this.wardNoticeCd = 0.85;
        game.combat.spawnParticles(this.x, 1.0, this.z, 0x4ceeff, 5, 3.6, 0.78);
        game.spawnFloatingText(this.x, 2.15, this.z, '⚡ INMUNE', 'info');
      }
      return false;
    }
    if (this.rootTimer > 0) return false;

    const shouldRoot = forceRoot || (this.rootImmuneTimer <= 0 && this.shockStacks + stacks >= 4);
    if (shouldRoot && (forceRoot || this.rootImmuneTimer <= 0)) {
      this.shockStacks = 0;
      this.shockDecayTimer = 0;
      this.rootTimer = Math.max(this.rootTimer, rootDuration);
      this.rootImmuneTimer = rootDuration + 2.2;
      if (game) {
        game.sound.playRoot();
        game.addShake(0.24);
        game.combat.spawnShockwave(this.x, this.z, 1.95, 0x4ceeff, 0.30);
        game.combat.spawnParticles(this.x, 0.7, this.z, 0xffe57f, 12, 5.4, 0.9);
        game.spawnFloatingText(this.x, 2.2, this.z, '⚡ ¡ROOTEADO!', 'info');
      }
      return true;
    }

    this.shockStacks = Math.min(3, this.shockStacks + stacks);
    this.shockDecayTimer = 5.5;
    if (game) {
      game.combat.spawnParticles(this.x, 1.0, this.z, 0x4ceeff, 5, 3.6, 0.75);
      game.spawnFloatingText(this.x, 2.1, this.z, `⚡ CARGA ${this.shockStacks}/4`, 'info');
    }
    return false;
  }

  /**
   * Moderate Status DoT ticks for Player:
   * - 'burn': -1 discrete hit every 1.5s (Shield absorbs first, then HP; bypasses projectile invulnTimer).
   * - 'poison': -1 Shield ONLY every 1.8s when shield > 0 (never kills HP directly; enables Friendly Fire vs allies!).
   */
  takeStatusHit(game, kind = 'burn') {
    if (!this.alive) return { type: 'ignored' };

    if (kind === 'poison') {
      if (this.shield > 0) {
        this.shield -= 1;
        this.timeSinceDamage = 0;
        this.shieldRegenAccum = 0;
        this.hitFlashTimer = 0.1;
        setHitFlash(this.model.bodyGroup, true);
        if (this.shield === 0) {
          game.sound.playShieldBreak();
          game.addShake(0.32);
          if (game.triggerShieldBreakFlash) game.triggerShieldBreakFlash();
          game.spawnFloatingText(this.x, 2.05, this.z, '☠️ ¡ESCUDO ROTO!', 'heal');
          this._triggerFrostWardNova(game);
          this._triggerAureliusTemplanza(game);
        } else {
          game.sound.playShieldDamage();
          game.spawnFloatingText(this.x, 1.95, this.z, '☠️ -1 ESCUDO', 'heal');
        }
        game.combat.spawnParticles(this.x, 1.0, this.z, 0x56f07a, 8, 4.2, 0.85);
        return { type: 'shield' };
      }
      // Shield is already 0: Poison never kills HP directly, just keeps toxic pressure & friendly fire active
      game.combat.spawnParticles(this.x, 1.05, this.z, 0x70ff7a, 5, 3.0, 0.75);
      return { type: 'ignored' };
    }

    // Burn DoT tick: Shield first, then HP
    this.timeSinceDamage = 0;
    this.shieldRegenAccum = 0;
    this.hitFlashTimer = 0.12;
    setHitFlash(this.model.bodyGroup, true);

    if (this.shield > 0) {
      this.shield -= 1;
      if (this.shield === 0) {
        game.sound.playShieldBreak();
        game.addShake(0.38);
        if (game.triggerShieldBreakFlash) game.triggerShieldBreakFlash();
        game.spawnFloatingText(this.x, 2.05, this.z, '🔥 ¡ESCUDO ROTO!', 'player-dmg');
        this._triggerFrostWardNova(game);
        this._triggerAureliusTemplanza(game);
      } else {
        game.sound.playShieldDamage();
        game.spawnFloatingText(this.x, 1.95, this.z, '🔥 -1 ESCUDO', 'player-dmg');
      }
      game.combat.spawnParticles(this.x, 1.0, this.z, 0xff7b29, 9, 4.8, 0.9);
      return { type: 'shield' };
    }

    this.hp = Math.max(0, this.hp - 1);
    game.sound.playLifeDamage();
    game.addShake(0.45);
    game.triggerDamageVignette();
    game.spawnFloatingText(this.x, 2.0, this.z, '🔥 -1 VIDA', 'player-dmg');
    game.combat.spawnParticles(this.x, 1.0, this.z, 0xff5400, 12, 5.5, 0.95);

    if (this.hp <= 0) {
      if (this._tryPhoenixRevive(game)) {
        return { type: 'phoenix' };
      }
      this.alive = false;
      this.defeatAnimTimer = 0.01;
      this.hidePreviews();
      return { type: 'dead' };
    }
    return { type: 'hp' };
  }

  /**
   * Aurelius Passive: Templanza del Novato — whenever Shield breaks to 0, grants +0.4s extra invulnerability
   * and +15% movement speed for 2.0s!
   */
  _triggerAureliusTemplanza(game) {
    if (this.godId !== 'aurelius') return;
    this.invulnTimer = Math.max(this.invulnTimer + 0.4, 0.4);
    this.aureliusTemperTimer = Math.max(this.aureliusTemperTimer, 2.0);
    if (game) {
      game.combat.spawnShockwave(this.x, this.z, 2.5, 0x62b4ff, 0.30);
      game.combat.spawnParticles(this.x, 1.05, this.z, 0xffe066, 10, 5.0, 0.95);
      game.spawnFloatingText(this.x, 2.35, this.z, '⚔️ TEMPLANZA (+VEL)', 'info');
    }
  }

  /**
   * Blessing: Sangre de Bóreas (frost_ward) — breaking Shield releases a 4.2m glacial nova applying +2 Frost!
   */
  _triggerFrostWardNova(game) {
    if (!game || !this.hasBlessing('frost_ward')) return;
    const novaR = 4.2;
    game.sound.playFreeze();
    game.combat.spawnShockwave(this.x, this.z, novaR, 0x7ef5ff, 0.36);
    game.combat.spawnParticles(this.x, 1.0, this.z, 0xb8f8ff, 18, 6.8, 1.15);
    game.spawnFloatingText(this.x, 2.3, this.z, '🧊 ¡NOVA GLACIAL!', 'shield');
    const dmg = Math.max(8, Math.round(16 * this.getDamageMult()));
    const targets = game.combat._getAllLivingTargets();
    for (const t of targets) {
      if (!t.alive) continue;
      if (dist2D(this.x, this.z, t.x, t.z) <= novaR + t.radius) {
        game.combat.damageTarget(t, dmg, 0.12 + this.getCritBonus(), 1.6, null);
        if (t.alive && t.applyFrost) t.applyFrost(2, {}, game);
      }
    }
  }

  /**
   * Blessing: Velo del Fénix (phoenix_aegis) — once per run, lethal hit revives with 3 HP, full Shield,
   * 2.0s invulnerability, and a 5.5m solar blast that knocks back & stuns enemies for 1.4s!
   */
  _tryPhoenixRevive(game) {
    if (!game || !this.hasBlessing('phoenix_aegis') || this.phoenixUsed) return false;
    this.phoenixUsed = true;
    this.alive = true;
    this.hp = Math.min(this.maxHp, 3);
    this.shield = this.maxShield;
    this.invulnTimer = 2.0;
    this.clearStatuses();

    game.sound.playExplosion(true);
    game.addShake(0.68);
    game.triggerHitStop(0.055);
    game.combat.explodeArea({
      x: this.x,
      z: this.z,
      radius: 5.5,
      damage: Math.round(45 * this.getDamageMult()),
      stunDuration: 1.4,
      knockback: 4.5,
      color: 0xff5a36,
      destroyCrates: false,
      ascendedFx: true,
      applyBurnDuration: 3.5,
      critChance: 0.25 + this.getCritBonus(),
      critMult: 1.8,
    });
    game.spawnFloatingText(this.x, 2.45, this.z, '🩸 ¡VELO DEL FÉNIX!', 'crit');
    game.showAnnouncement('🩸 ¡VELO DEL FÉNIX ACTIVADO! · SEGUNDA OPORTUNIDAD', 2.4);
    if (game.hud) game.hud._syncBlessings(this.blessings, true);
    return true;
  }

  getMoveSpeed(inBush = false) {
    if (this.freezeTimer > 0 || this.rootTimer > 0) return 0;
    let spd = this.godConfig.stats.speed;
    if (this.godId === 'zephyrion' && (inBush || this.zephyrBoostTimer > 0)) {
      spd *= 1.28;
    }
    if (this.aureliusTemperTimer > 0) {
      spd *= 1.15;
    }
    if (this.dualWieldTimer > 0 && this.godConfig?.abilityUpgraded) {
      spd *= 1.10;
    }
    if (this.hasActiveClones) {
      spd *= 1.12;
    }
    if (this.alchemionHasteTimer > 0) {
      spd *= 1.18;
    }
    if (this.shockWardHasteTimer > 0) {
      spd *= 1.2;
    }
    if (this.petHasteTimer > 0) {
      spd *= 1.22;
    }
    if (this.hasBlessing('wind_strider')) {
      spd *= 1.18;
    }
    if (this.petaliaBreezeTimer > 0) {
      spd *= 1.18;
    }
    if (this.bowCharging && this.bowCharge > 0.15) {
      spd *= 0.86;
    }
    if (this.frostStacks > 0) {
      spd *= this.frostStacks >= 2 ? 0.56 : 0.72;
    } else if (this.slowTimer > 0) {
      spd *= 0.54;
    }
    return spd;
  }

  isAbilityReady() {
    return this.abilityCooldown <= 0 && this.mana >= this.godConfig.ability.manaCost;
  }

  addMana(amount) {
    this.mana = Math.min(this.maxMana, this.mana + amount);
  }

  healHp(hits = 1) {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + hits);
    return this.hp - before;
  }

  healShield(hits = 1) {
    const before = this.shield;
    this.shield = Math.min(this.maxShield, this.shield + hits);
    return this.shield - before;
  }

  /**
   * Takes 1 discrete hit of damage. Shield absorbs first, then HP.
   * Returns { mitigated, type: 'shield'|'hp'|'dead'|'ignored'|'phoenix' }
   */
  takeHit(game, fromTrap = false) {
    if (!this.alive || this.invulnTimer > 0 || this.dashState || this.leapState) {
      return { mitigated: false, type: 'ignored' };
    }

    // Blessing: Paso Imperturbable (50% chance to nullify trap hits!)
    if (fromTrap && this.hasBlessing('trap_walker') && Math.random() < 0.5) {
      this.invulnTimer = 0.48;
      game.spawnFloatingText(this.x, 2.0, this.z, '¡ESQUIVADA!', 'shield');
      game.sound.playShieldRegen();
      game.combat.spawnShockwave(this.x, this.z, 1.5, 0xf2c14e);
      return { mitigated: true, type: 'ignored' };
    }

    // Kronar Passive: Piel de Basalto (<50% HP => 35% mitigation chance)
    if (this.godId === 'kronar' && this.hp <= Math.ceil(this.maxHp * 0.5) && Math.random() < 0.35) {
      this.invulnTimer = 0.4;
      game.spawnFloatingText(this.x, 2.0, this.z, '¡MITIGADO!', 'shield');
      game.sound.playShieldRegen();
      game.combat.spawnShockwave(this.x, this.z, 1.5, 0xffd15c);
      return { mitigated: true, type: 'ignored' };
    }

    this.timeSinceDamage = 0;
    this.shieldRegenAccum = 0;
    this.invulnTimer = PLAYER_CONFIG.INVULN_DURATION;
    this.hitFlashTimer = 0.14;
    setHitFlash(this.model.bodyGroup, true);

    if (this.shield > 0) {
      this.shield -= 1;
      if (this.shield === 0) {
        // Dramatic Shield Break feedback so player immediately knows next hit costs real HP!
        game.sound.playShieldBreak();
        game.addShake(0.48);
        game.triggerHitStop(0.04);
        if (game.triggerShieldBreakFlash) game.triggerShieldBreakFlash();
        game.spawnFloatingText(this.x, 2.05, this.z, '¡ESCUDO ROTO!', 'shield');
        game.combat.spawnShockwave(this.x, this.z, 2.8, 0x4cc9f0, 0.34);
        game.combat.spawnParticles(this.x, 1.0, this.z, 0x72efdd, 16, 6.8, 1.15);
        this._triggerFrostWardNova(game);
        this._triggerAureliusTemplanza(game);
      } else {
        game.sound.playShieldDamage();
        game.addShake(0.32);
        game.spawnFloatingText(this.x, 1.9, this.z, '-1 ESCUDO', 'shield');
        game.combat.spawnParticles(this.x, 1.0, this.z, 0x4cc9f0, 10, 5);
      }
      return { mitigated: false, type: 'shield' };
    }

    this.hp = Math.max(0, this.hp - 1);
    game.sound.playLifeDamage();
    game.addShake(0.58);
    game.triggerHitStop(0.045);
    game.triggerDamageVignette();
    game.spawnFloatingText(this.x, 2.0, this.z, '-1 VIDA', 'player-dmg');
    game.combat.spawnParticles(this.x, 1.0, this.z, 0xff4d6d, 14, 6);

    if (this.hp <= 0) {
      if (this._tryPhoenixRevive(game)) {
        return { mitigated: true, type: 'phoenix' };
      }
      this.alive = false;
      this.defeatAnimTimer = 0.01;
      this.hidePreviews();
      return { mitigated: false, type: 'dead' };
    }
    return { mitigated: false, type: 'hp' };
  }

  hidePreviews() {
    this.previewGroup.visible = false;
    this.previewCircle.visible = false;
    if (this.previewCircle2) this.previewCircle2.visible = false;
    this.lockReticle.visible = false;
    this.alchemionAimHolding = false;
    this.hefaestionAimHolding = false;
    this.petaliaAimHolding = false;
    this.seleneiraAimHolding = false;
    this._resetBowCharge();
  }

  /**
   * Restores the player from defeat (Second Chance ad/Essence revive) cleanly upright with zero lingering death pose.
   */
  revive(hpAmount, invulnSeconds = 2.4) {
    this.alive = true;
    this.defeatAnimTimer = 0;
    this.hp = Math.min(this.maxHp, Math.max(1, hpAmount));
    this.shield = this.maxShield;
    this.invulnTimer = invulnSeconds;
    this.leapState = null;
    this.knockbackVx = 0;
    this.knockbackVz = 0;
    this.attackAnimTimer = 0;
    this.offhandAttackAnimTimer = 0;
    this._resetBowCharge();
    this.clearStatuses();
    if (this.statusRig) this.statusRig.root.visible = true;
    if (this.model) {
      this.model.bodyGroup.rotation.set(0, 0, 0);
      this.model.bodyGroup.position.set(0, 0, 0);
      this.model.bodyGroup.visible = true;
      if (this.model.leftLeg) this.model.leftLeg.rotation.x = 0;
      if (this.model.rightLeg) this.model.rightLeg.rotation.x = 0;
      if (this.model.dualFuryAura) this.model.dualFuryAura.visible = this.dualWieldTimer > 0;
    }
  }

  update(dt, input, dungeon, enemies, boss, game) {
    this.animTime += dt;

    if (!this.alive) {
      this.defeatAnimTimer += dt;
      if (this.statusRig) this.statusRig.root.visible = false;
      if (this.model) {
        const t = Math.min(1, this.defeatAnimTimer / 0.65);
        this.model.bodyGroup.rotation.x = -t * (Math.PI / 2);
        this.model.bodyGroup.position.y = -t * 0.25;
        this.model.auraRing.visible = false;
        if (this.model.dualFuryAura) this.model.dualFuryAura.visible = false;
      }
      return;
    }
    if (this.statusRig) this.statusRig.root.visible = true;

    // Cooldowns & timers (both weapon slots tick independently so quick-swapping never bypasses cooldown!)
    for (let s = 0; s < 2; s++) {
      if (this.slotCooldowns[s] > 0) {
        this.slotCooldowns[s] = Math.max(0, this.slotCooldowns[s] - dt);
        if (this.slotCooldowns[s] === 0) this.slotMaxCooldowns[s] = 0;
      }
    }
    if (this.emergencyNoticeTimer > 0) this.emergencyNoticeTimer = Math.max(0, this.emergencyNoticeTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.zephyrBoostTimer > 0) this.zephyrBoostTimer -= dt;
    if (this.staticHasteTimer > 0) this.staticHasteTimer -= dt;
    if (this.alchemionHasteTimer > 0) this.alchemionHasteTimer = Math.max(0, this.alchemionHasteTimer - dt);
    if (this.alchemionShieldKillCd > 0) this.alchemionShieldKillCd = Math.max(0, this.alchemionShieldKillCd - dt);
    if (this.alchemionPassiveNoticeCd > 0) this.alchemionPassiveNoticeCd = Math.max(0, this.alchemionPassiveNoticeCd - dt);
    if (this.alchemionTransmuteCd > 0) this.alchemionTransmuteCd = Math.max(0, this.alchemionTransmuteCd - dt);
    if (this.shockWardHasteTimer > 0) this.shockWardHasteTimer = Math.max(0, this.shockWardHasteTimer - dt);
    if (this.petHasteTimer > 0) this.petHasteTimer = Math.max(0, this.petHasteTimer - dt);
    if (this.wardNoticeCd > 0) this.wardNoticeCd = Math.max(0, this.wardNoticeCd - dt);
    if (this.aureliusTemperTimer > 0) this.aureliusTemperTimer = Math.max(0, this.aureliusTemperTimer - dt);
    if (this.petaliaBreezeTimer > 0) this.petaliaBreezeTimer = Math.max(0, this.petaliaBreezeTimer - dt);
    if (this.dualWieldTimer > 0) {
      this.dualWieldTimer = Math.max(0, this.dualWieldTimer - dt);
      this._dualParticleAccum += dt;
      const dualVfx = this.getSkinVfx();
      const isP1Dual = this.skinId === 'aurelius_eclipse_astral';
      const isA3Dual = this.skinId === 'aurelius_eclipse_solar';
      const dualMainCol = dualVfx ? dualVfx.primary : this.ascended ? 0xffe57f : 0x62b4ff;
      const dualSubCol = dualVfx ? dualVfx.secondary : 0xffe57f;
      const pInterval = isP1Dual ? 0.11 : isA3Dual ? 0.13 : 0.16;
      if (this._dualParticleAccum >= pInterval) {
        this._dualParticleAccum = 0;
        if (isP1Dual) {
          const pCols = [0xff2b55, 0xffe696, 0xfafbfd];
          const cPick = pCols[Math.floor(Math.random() * pCols.length)];
          game.combat.spawnParticles(
            this.x + (Math.random() - 0.5) * 1.15,
            0.88 + Math.random() * 0.55,
            this.z + (Math.random() - 0.5) * 1.15,
            cPick,
            2,
            3.1,
            0.88
          );
        } else {
          game.combat.spawnParticles(
            this.x + (Math.random() - 0.5) * 0.85,
            0.95,
            this.z + (Math.random() - 0.5) * 0.85,
            isA3Dual && Math.random() < 0.5 ? 0xd946ef : dualMainCol,
            2,
            2.7,
            0.80
          );
        }
      }
      if (this.dualWieldTimer === 0) {
        // Dismiss Aurelius's materialized offhand weapon cleanly with a burst at the opposite hand!
        this._refreshOffhandWeaponVisual();
        const offX = this.x - Math.sin(this.facingAngle) * 0.56;
        const offZ = this.z + Math.cos(this.facingAngle) * 0.56;
        game.combat.spawnParticles(offX, 0.95, offZ, dualMainCol, isP1Dual ? 14 : 8, isP1Dual ? 4.8 : 3.8, 0.92);
        if (isP1Dual) {
          game.combat._spawnAureliusPrestigeFinale?.(this, this.ascended);
        }
        if (this.godId === 'aurelius' && this.ascended) {
          const gained = this.healShield(1);
          game.sound.playShieldRegen();
          game.combat.spawnShockwave(this.x, this.z, isP1Dual ? 3.2 : 2.6, dualSubCol, 0.34);
          game.spawnFloatingText(this.x, 2.25, this.z, gained > 0 ? '⚔️👑 +1 ESCUDO' : '⚔️👑 FURIA FIN', 'shield');
        }
      }
    }
    if (this.umbralCastSurgeTimer > 0) {
      this.umbralCastSurgeTimer = Math.max(0, this.umbralCastSurgeTimer - dt);
      this._umbralSparkAccum += dt;
      if (this._umbralSparkAccum >= 0.065) {
        this._umbralSparkAccum = 0;
        const backAng = this.facingAngle + Math.PI;
        const sideAng = this.facingAngle + Math.PI / 2;
        const isVulkanox = this.godId === 'vulkanox';
        const isSeleneira = this.godId === 'seleneira';
        const isAureliusP1 = this.godId === 'aurelius' && this.skinId === 'aurelius_eclipse_astral';
        const isAureliusA3 = this.godId === 'aurelius' && this.skinId === 'aurelius_eclipse_solar';
        const colL = isVulkanox ? 0xff9224 : isSeleneira ? 0xc084fc : isAureliusP1 ? 0xff2b55 : isAureliusA3 ? 0xd946ef : 0xec4899;
        const colR = isVulkanox ? 0xa855f7 : isSeleneira ? 0xffe38f : isAureliusP1 ? 0xffe696 : isAureliusA3 ? 0xffdb73 : 0xffe596;
        for (const side of [-1, 1]) {
          const wx = this.x + Math.cos(backAng) * 0.36 + Math.cos(sideAng) * (0.86 * side) + (Math.random() - 0.5) * 0.35;
          const wz = this.z + Math.sin(backAng) * 0.36 + Math.sin(sideAng) * (0.86 * side) + (Math.random() - 0.5) * 0.35;
          game.combat.spawnParticles(wx, 1.05 + Math.random() * 0.55, wz, side < 0 ? colL : colR, 1, 2.8, 0.86);
        }
        if (isVulkanox || isSeleneira || isAureliusP1 || isAureliusA3) {
          // Rising Eclipse Halo / Sovereign Crown Sparks pouring directly out of the Ascended Halo!
          const hx = this.x + Math.cos(backAng) * 0.44 + (Math.random() - 0.5) * 0.72;
          const hz = this.z + Math.sin(backAng) * 0.44 + (Math.random() - 0.5) * 0.72;
          const haloCol = isAureliusP1
            ? (Math.random() < 0.45 ? 0xffe696 : Math.random() < 0.78 ? 0xff385c : 0xfafbfd)
            : isAureliusA3
            ? (Math.random() < 0.55 ? 0xffdb73 : 0xd946ef)
            : (Math.random() < 0.55 ? 0xffe596 : 0xc084fc);
          game.combat.spawnParticles(hx, (isAureliusA3 ? 2.25 : 1.95) + Math.random() * 0.55, hz, haloCol, 1, 3.2, 0.90);
        }
      }
    }
    if (this.slowTimer > 0) this.slowTimer -= dt;
    if (this.attackAnimTimer > 0) this.attackAnimTimer -= dt;
    if (this.offhandAttackAnimTimer > 0) this.offhandAttackAnimTimer = Math.max(0, this.offhandAttackAnimTimer - dt);
    if (this.offhandPopTimer > 0) this.offhandPopTimer = Math.max(0, this.offhandPopTimer - dt);
    if (this.abilityAnimTimer > 0) this.abilityAnimTimer -= dt;

    // Unified 4 Elemental Status Timers & DoT Ticks
    if (this.freezeImmuneTimer > 0) this.freezeImmuneTimer = Math.max(0, this.freezeImmuneTimer - dt);
    if (this.rootImmuneTimer > 0) this.rootImmuneTimer = Math.max(0, this.rootImmuneTimer - dt);
    if (this.frostDecayTimer > 0) {
      this.frostDecayTimer -= dt;
      if (this.frostDecayTimer <= 0) this.frostStacks = 0;
    }
    if (this.shockDecayTimer > 0) {
      this.shockDecayTimer -= dt;
      if (this.shockDecayTimer <= 0) this.shockStacks = 0;
    }
    if (this.burnTimer > 0) {
      this.burnTimer = Math.max(0, this.burnTimer - dt);
      this.burnTick -= dt;
      if (this.burnTick <= 0) {
        this.burnTick = 1.5;
        this.takeStatusHit(game, 'burn');
        if (!this.alive) return;
      }
    }
    if (this.poisonTimer > 0) {
      this.poisonTimer = Math.max(0, this.poisonTimer - dt);
      this.poisonTick -= dt;
      if (this.poisonTick <= 0) {
        this.poisonTick = 1.8;
        this.takeStatusHit(game, 'poison');
      }
    }
    if (this.freezeTimer > 0) this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    if (this.rootTimer > 0) this.rootTimer = Math.max(0, this.rootTimer - dt);

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) setHitFlash(this.model.bodyGroup, false);
    }

    // Divine Ability Cooldown (in seconds!)
    if (this.abilityCooldown > 0) {
      this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
      if (this.abilityCooldown === 0 && !this.abilityWasReady) {
        this.abilityWasReady = true;
        game.sound.playAbilityReady();
        game.spawnFloatingText(this.x, 2.2, this.z, '¡HABILIDAD LISTA!', 'info');
        game.combat.spawnShockwave(this.x, this.z, 2.0, this.godConfig.auraHex);
      }
    }

    // Hefaestion Passive ("Sobremarcha Mecánica"): track active turrets for +15% Fire Rate & 35% faster Shield Regen!
    this.hasActiveTurrets = this.godId === 'hefaestion' && game.combat.getActiveTurretCount() > 0;

    // Shield Automatic Regeneration after delay without damage (respects Torment IV-V Sello de Sangre!)
    this.timeSinceDamage += dt;
    const aegisFactor = this.hasBlessing('aegis_plate') ? 0.75 : 1.0;
    const mechShieldFactor = this.hasActiveTurrets ? 0.65 : 1.0;
    const tormentBonus = game.getCombatSettings ? (game.getCombatSettings().shieldDelayBonus || 0) : 0;
    const baseDelay =
      this.godId === 'kronar' && this.hp <= Math.ceil(this.maxHp * 0.5)
        ? PLAYER_CONFIG.SHIELD_REGEN_DELAY * 0.7
        : PLAYER_CONFIG.SHIELD_REGEN_DELAY;
    const regenDelay = (baseDelay + tormentBonus) * aegisFactor * mechShieldFactor;
    const regenInterval = PLAYER_CONFIG.SHIELD_REGEN_INTERVAL * aegisFactor * mechShieldFactor;

    if (
      this.shield < this.maxShield &&
      this.timeSinceDamage >= regenDelay &&
      this.burnTimer <= 0 &&
      this.poisonTimer <= 0
    ) {
      this.shieldRegenAccum += dt;
      if (this.shieldRegenAccum >= regenInterval) {
        this.shieldRegenAccum = 0;
        this.shield += 1;
        game.sound.playShieldRegen();
        game.combat.spawnParticles(this.x, 1.0, this.z, this.hasActiveTurrets ? 0x45e8ff : 0x4cc9f0, 5, 2.8);
      }
    }

    // Sylvana Passive: Periodic gentle healing pulse
    if (this.godId === 'sylvana') {
      this.sylvanaPulseTimer += dt;
      if (this.sylvanaPulseTimer >= 9.0) {
        this.sylvanaPulseTimer = 0;
        this.sylvanaPulseCount += 1;
        let healed = false;
        if (this.sylvanaPulseCount % 3 === 0 && this.hp < this.maxHp) {
          this.healHp(1);
          game.spawnFloatingText(this.x, 2.1, this.z, '+1 VIDA', 'heal');
          healed = true;
        } else if (this.shield < this.maxShield) {
          this.healShield(1);
          game.spawnFloatingText(this.x, 2.1, this.z, '+1 ESCUDO', 'shield');
          healed = true;
        }
        if (healed) {
          game.sound.playHeal();
          game.combat.spawnShockwave(this.x, this.z, 2.8, 0x42f59b);
        }
      }
    }

    // Nyxario Passive ("Eco del Velo"): track whether any shadow clone is alive for +12% speed & +10% fire rate
    this.hasActiveClones = this.godId === 'nyxario' && game.combat.getActiveCloneCount() > 0;

    const isFrozen = this.freezeTimer > 0;
    const isRooted = this.rootTimer > 0;

    // Handle active special movement abilities (Kronar Leap or Zephyrion Dash)
    if (this.leapState) {
      this._updateKronarLeap(dt, dungeon, game);
    } else if (this.dashState) {
      this._updateZephyrDash(dt, dungeon, enemies, boss, game);
    } else if (isFrozen || isRooted) {
      // Both Freeze and Root block movement completely!
      this.walkCycle = 0;
    } else {
      // Standard free sliding movement
      const moveVec = { x: 0, z: 0 };
      input.getMoveVector(moveVec);
      const inBush = dungeon.isInsideBush(this.x, this.z);
      const speed = this.getMoveSpeed(inBush);

      if (moveVec.x !== 0 || moveVec.z !== 0) {
        this.x += moveVec.x * speed * dt;
        this.z += moveVec.z * speed * dt;
        dungeon.resolveEntityCollision(this, this.radius);
        this.walkCycle += dt * speed * 1.6;
        if (Math.hypot(moveVec.x, moveVec.z) > 0.08) {
          this.lastMoveAngle = Math.atan2(moveVec.z, moveVec.x);
        }
      } else {
        this.walkCycle = 0;
      }
    }

    // Dual-Aim Logic:
    // - PC: Manual cursor aim when holding LMB (or no target), Auto-aim on quick tap
    // - Mobile: Smart Facing (follows walk direction when idle/no enemy, NEVER stale mouseWorld!),
    //   Auto-Aim on tap/center-hold, 360° manual twin-stick with proportional distance on drag,
    //   and Brawl-Stars-style drag-to-aim on Divine Ability (⚡)!
    const activeWeapon = this.getActiveWeapon();
    const ignoresWalls = activeWeapon?.type === 'lightning_strike';
    const nearestTarget = this._findNearestVisibleTarget(dungeon, enemies, boss, ignoresWalls, activeWeapon?.range || 22);

    let showWeaponPreview = false;
    let previewCanceled = false;
    let abilityPreview = null;
    const abCfg = this.godConfig?.ability;
    const abilityReadyNow =
      !isFrozen &&
      !this.leapState &&
      !this.dashState &&
      this.abilityCooldown <= 0 &&
      Boolean(abCfg) &&
      this.mana >= abCfg.manaCost;
    const alchemionCanCast = this.godId === 'alchemion' && abilityReadyNow;
    const hefaestionCanCast = this.godId === 'hefaestion' && abilityReadyNow;
    const petaliaCanCast = this.godId === 'petalia' && abilityReadyNow;
    const seleneiraCanCast = this.godId === 'seleneira' && abilityReadyNow;

    const useGamepadAim = Boolean(input.gamepad?.active);

    if (useGamepadAim) {
      const gp = input.gamepad;
      const wRange = Math.min(activeWeapon?.range || 12, 14.5);
      const gpAimHeld = Boolean(gp.aimActive);
      const gpHoldAng = gpAimHeld
        ? Math.atan2(gp.aimZ, gp.aimX)
        : Math.hypot(gp.moveX, gp.moveZ) > 0.22
        ? Math.atan2(gp.moveZ, gp.moveX)
        : nearestTarget
        ? angleBetween(this.x, this.z, nearestTarget.x, nearestTarget.z)
        : this.lastMoveAngle;
      const gpHoldMag = gpAimHeld ? gp.aimMag : 0.62;

      if (gp.abilityHeld && (alchemionCanCast || hefaestionCanCast || petaliaCanCast || seleneiraCanCast)) {
        const abSpec = this.computeMobileAbilityAim(gpHoldAng, gpHoldMag, dungeon);
        this.aimAngle = abSpec.angle;
        this.aimTargetPos.x = abSpec.targetX;
        this.aimTargetPos.z = abSpec.targetZ;
        abilityPreview = abSpec;
        showWeaponPreview = false;
        this.alchemionAimHolding = alchemionCanCast;
        this.hefaestionAimHolding = hefaestionCanCast;
        this.petaliaAimHolding = petaliaCanCast;
        this.seleneiraAimHolding = seleneiraCanCast;
      } else {
        this.alchemionAimHolding = false;
        this.hefaestionAimHolding = false;
        this.petaliaAimHolding = false;
        this.seleneiraAimHolding = false;
        if (gp.aimActive) {
          // Right Stick 360° Twin-Stick Manual Aim with proportional ground distance!
          const stickAng = Math.atan2(gp.aimZ, gp.aimX);
          const minDist = activeWeapon?.previewShape === 'circle' ? 1.8 : 2.3;
          const targetDist = minDist + clamp(gp.aimMag, 0, 1) * Math.max(1.2, wRange - minDist);
          this.aimAngle = stickAng;
          this.aimTargetPos.x = this.x + Math.cos(stickAng) * targetDist;
          this.aimTargetPos.z = this.z + Math.sin(stickAng) * targetDist;
          showWeaponPreview = true;
          if (activeWeapon?.type === 'bow' && this.bowCharging) {
            this.bowManualAimed = true;
            this.bowLastManualAngle = stickAng;
          }
        } else if (
          (input.fireJustReleased && (gp.hadAimOnFire || (activeWeapon?.type === 'bow' && this.bowManualAimed))) ||
          (activeWeapon?.type === 'bow' && this.bowCharging && this.bowManualAimed)
        ) {
          // Preserve exact Right Stick aim while charging or releasing Bow / Precision trigger
          const relAng = gp.hadAimOnFire ? gp.lastAimAngle : this.bowLastManualAngle;
          const minDist = activeWeapon?.previewShape === 'circle' ? 1.8 : 2.3;
          const targetDist = minDist + clamp(gp.lastAimMag, 0, 1) * Math.max(1.2, wRange - minDist);
          this.aimAngle = relAng;
          this.aimTargetPos.x = this.x + Math.cos(relAng) * targetDist;
          this.aimTargetPos.z = this.z + Math.sin(relAng) * targetDist;
        } else if (nearestTarget) {
          // Smart Auto-Aim onto nearest visible enemy when Right Stick is neutral!
          this.aimAngle = angleBetween(this.x, this.z, nearestTarget.x, nearestTarget.z);
          this.aimTargetPos.x = nearestTarget.x;
          this.aimTargetPos.z = nearestTarget.z;
        } else {
          // Smart Controller Facing: follow Left Stick movement direction (NEVER stale mouse cursor!)
          this.aimAngle = this.lastMoveAngle;
          const fwdDist = Math.min(wRange, 7.5);
          this.aimTargetPos.x = this.x + Math.cos(this.aimAngle) * fwdDist;
          this.aimTargetPos.z = this.z + Math.sin(this.aimAngle) * fwdDist;
        }
      }
    } else if (input.isTouchDevice) {
      const ta = input.touchAim;
      const abDrag = input.touchAbility;
      const wRange = Math.min(activeWeapon?.range || 12, 14.5);

      if (abDrag.active && abDrag.isManualDrag) {
        // Dragging ⚡ Divine Ability stick: show live 3D ability ground telegraph & turn toward target!
        const abAngle = Math.atan2(abDrag.z, abDrag.x);
        const abSpec = this.computeMobileAbilityAim(abAngle, abDrag.mag, dungeon);
        this.aimAngle = abSpec.angle;
        this.aimTargetPos.x = abSpec.targetX;
        this.aimTargetPos.z = abSpec.targetZ;
        abilityPreview = abSpec;
        previewCanceled = Boolean(abDrag.canceled);
        this.alchemionAimHolding = alchemionCanCast;
        this.hefaestionAimHolding = hefaestionCanCast;
        this.petaliaAimHolding = petaliaCanCast;
        this.seleneiraAimHolding = seleneiraCanCast;
      } else if (alchemionCanCast && abDrag.active && abDrag.heldTime >= 0.12) {
        // Holding ⚡ on mobile with Alchemion (before dragging far): immediately preview default landing circle(s)!
        const defX = nearestTarget ? nearestTarget.x : this.x + Math.cos(this.lastMoveAngle) * 6.0;
        const defZ = nearestTarget ? nearestTarget.z : this.z + Math.sin(this.lastMoveAngle) * 6.0;
        const abSpec = this.computeAlchemionAimSpec(defX, defZ, this.lastMoveAngle, dungeon);
        this.aimAngle = abSpec.angle;
        this.aimTargetPos.x = abSpec.targetX;
        this.aimTargetPos.z = abSpec.targetZ;
        abilityPreview = abSpec;
        previewCanceled = Boolean(abDrag.canceled);
        this.alchemionAimHolding = true;
        this.hefaestionAimHolding = false;
        this.petaliaAimHolding = false;
        this.seleneiraAimHolding = false;
      } else if (hefaestionCanCast && abDrag.active && abDrag.heldTime >= 0.12) {
        // Holding ⚡ on mobile with Hefaestion (before dragging far): preview default turret deployment spot + range!
        const defAng = nearestTarget ? angleBetween(this.x, this.z, nearestTarget.x, nearestTarget.z) : this.lastMoveAngle;
        const abSpec = this.computeHefaestionAimSpec(
          this.x + Math.cos(defAng) * 2.6,
          this.z + Math.sin(defAng) * 2.6,
          defAng,
          dungeon
        );
        this.aimAngle = abSpec.angle;
        this.aimTargetPos.x = abSpec.targetX;
        this.aimTargetPos.z = abSpec.targetZ;
        abilityPreview = abSpec;
        previewCanceled = Boolean(abDrag.canceled);
        this.alchemionAimHolding = false;
        this.hefaestionAimHolding = true;
        this.petaliaAimHolding = false;
        this.seleneiraAimHolding = false;
      } else if (petaliaCanCast && abDrag.active && abDrag.heldTime >= 0.12) {
        // Holding ⚡ on mobile with Petalia: preview Blossom Arrow trajectory & Magic Flower Garden bloom spot!
        const defX = nearestTarget ? nearestTarget.x : this.x + Math.cos(this.lastMoveAngle) * 7.2;
        const defZ = nearestTarget ? nearestTarget.z : this.z + Math.sin(this.lastMoveAngle) * 7.2;
        const abSpec = this.computePetaliaAimSpec(defX, defZ, this.lastMoveAngle, dungeon);
        this.aimAngle = abSpec.angle;
        this.aimTargetPos.x = abSpec.targetX;
        this.aimTargetPos.z = abSpec.targetZ;
        abilityPreview = abSpec;
        previewCanceled = Boolean(abDrag.canceled);
        this.alchemionAimHolding = false;
        this.hefaestionAimHolding = false;
        this.petaliaAimHolding = true;
        this.seleneiraAimHolding = false;
      } else if (seleneiraCanCast && abDrag.active && abDrag.heldTime >= 0.12) {
        // Holding ⚡ on mobile with Seleneira: preview live Astral / Black Moon Beam line before dragging!
        const defX = nearestTarget ? nearestTarget.x : this.x + Math.cos(this.lastMoveAngle) * 14.5;
        const defZ = nearestTarget ? nearestTarget.z : this.z + Math.sin(this.lastMoveAngle) * 14.5;
        const abSpec = this.computeSeleneiraAimSpec(defX, defZ, this.lastMoveAngle, dungeon);
        this.aimAngle = abSpec.angle;
        this.aimTargetPos.x = abSpec.targetX;
        this.aimTargetPos.z = abSpec.targetZ;
        abilityPreview = abSpec;
        previewCanceled = Boolean(abDrag.canceled);
        this.alchemionAimHolding = false;
        this.hefaestionAimHolding = false;
        this.petaliaAimHolding = false;
        this.seleneiraAimHolding = true;
      } else {
        this.alchemionAimHolding = false;
        this.hefaestionAimHolding = false;
        this.petaliaAimHolding = false;
        this.seleneiraAimHolding = false;
        if (ta.active && ta.isManualDrag) {
          // Dragging right attack stick manually: 360° angle + proportional ground target distance!
          const dragAng = Math.atan2(ta.z, ta.x);
          const normPull = clamp((ta.mag - 0.14) / 0.86, 0, 1);
          const minDist = activeWeapon?.previewShape === 'circle' ? 1.7 : 2.2;
          const targetDist = minDist + normPull * Math.max(1.0, wRange - minDist);
          this.aimAngle = dragAng;
          this.aimTargetPos.x = this.x + Math.cos(dragAng) * targetDist;
          this.aimTargetPos.z = this.z + Math.sin(dragAng) * targetDist;
          showWeaponPreview = true;
          previewCanceled = Boolean(ta.canceled);
          if (activeWeapon?.type === 'bow') {
            this.bowManualAimed = true;
            this.bowLastManualAngle = dragAng;
          }
        } else if (
          ta.justReleased &&
          !ta.releaseCanceled &&
          (ta.releaseWasManual || (activeWeapon?.type === 'bow' && this.bowManualAimed))
        ) {
          // Precision / Bow release shot: strictly preserve exact released manual angle & distance!
          const relAng = ta.releaseWasManual ? ta.releaseAngle : this.bowLastManualAngle;
          const normPull = clamp((ta.releaseMag - 0.14) / 0.86, 0, 1);
          const minDist = activeWeapon?.previewShape === 'circle' ? 1.7 : 2.2;
          const targetDist = minDist + normPull * Math.max(1.0, wRange - minDist);
          this.aimAngle = relAng;
          this.aimTargetPos.x = this.x + Math.cos(relAng) * targetDist;
          this.aimTargetPos.z = this.z + Math.sin(relAng) * targetDist;
        } else if (ta.active && activeWeapon?.type === 'bow' && this.bowManualAimed) {
          // Keep manual bow aim locked while holding draw even if thumb relaxes slightly near deadzone
          this.aimAngle = this.bowLastManualAngle;
          const fwdDist = Math.min(wRange, 10.5);
          this.aimTargetPos.x = this.x + Math.cos(this.aimAngle) * fwdDist;
          this.aimTargetPos.z = this.z + Math.sin(this.aimAngle) * fwdDist;
          showWeaponPreview = true;
        } else if (nearestTarget) {
          // Auto-Aim Lock onto nearest visible target!
          this.aimAngle = angleBetween(this.x, this.z, nearestTarget.x, nearestTarget.z);
          this.aimTargetPos.x = nearestTarget.x;
          this.aimTargetPos.z = nearestTarget.z;
        } else {
          // Smart Mobile Facing: look in the direction you are walking / last faced (NEVER stale mouseWorld!)
          this.aimAngle = this.lastMoveAngle;
          const fwdDist = Math.min(wRange, 7.5);
          this.aimTargetPos.x = this.x + Math.cos(this.aimAngle) * fwdDist;
          this.aimTargetPos.z = this.z + Math.sin(this.aimAngle) * fwdDist;
        }
      }
    } else if (alchemionCanCast && input.abilityHeld) {
      // Desktop PC Alchemion Hold-to-Aim: holding Space or Right-Click lets you position the 1 or 2 elemental landing circles!
      const abSpec = this.computeAlchemionAimSpec(input.mouseWorld.x, input.mouseWorld.z, this.aimAngle, dungeon);
      this.aimAngle = abSpec.angle;
      this.aimTargetPos.x = abSpec.targetX;
      this.aimTargetPos.z = abSpec.targetZ;
      abilityPreview = abSpec;
      showWeaponPreview = false;
      this.alchemionAimHolding = true;
      this.hefaestionAimHolding = false;
      this.petaliaAimHolding = false;
      this.seleneiraAimHolding = false;
    } else if (hefaestionCanCast && input.abilityHeld) {
      // Desktop PC Hefaestion Hold-to-Aim: holding Space or Right-Click lets you choose where to deploy the Celestial Turret!
      const abSpec = this.computeHefaestionAimSpec(input.mouseWorld.x, input.mouseWorld.z, this.aimAngle, dungeon);
      this.aimAngle = abSpec.angle;
      this.aimTargetPos.x = abSpec.targetX;
      this.aimTargetPos.z = abSpec.targetZ;
      abilityPreview = abSpec;
      showWeaponPreview = false;
      this.alchemionAimHolding = false;
      this.hefaestionAimHolding = true;
      this.petaliaAimHolding = false;
      this.seleneiraAimHolding = false;
    } else if (petaliaCanCast && input.abilityHeld) {
      // Desktop PC Petalia Hold-to-Aim: holding Space or Right-Click lets you select exactly where to shoot Blossom Arrow!
      const abSpec = this.computePetaliaAimSpec(input.mouseWorld.x, input.mouseWorld.z, this.aimAngle, dungeon);
      this.aimAngle = abSpec.angle;
      this.aimTargetPos.x = abSpec.targetX;
      this.aimTargetPos.z = abSpec.targetZ;
      abilityPreview = abSpec;
      showWeaponPreview = false;
      this.alchemionAimHolding = false;
      this.hefaestionAimHolding = false;
      this.petaliaAimHolding = true;
      this.seleneiraAimHolding = false;
    } else if (seleneiraCanCast && input.abilityHeld) {
      // Desktop PC Seleneira Hold-to-Aim: holding Space or Right-Click previews the exact Astral / Black Moon Beam path!
      const abSpec = this.computeSeleneiraAimSpec(input.mouseWorld.x, input.mouseWorld.z, this.aimAngle, dungeon);
      this.aimAngle = abSpec.angle;
      this.aimTargetPos.x = abSpec.targetX;
      this.aimTargetPos.z = abSpec.targetZ;
      abilityPreview = abSpec;
      showWeaponPreview = false;
      this.alchemionAimHolding = false;
      this.hefaestionAimHolding = false;
      this.petaliaAimHolding = false;
      this.seleneiraAimHolding = true;
    } else {
      this.alchemionAimHolding = false;
      this.hefaestionAimHolding = false;
      this.petaliaAimHolding = false;
      this.seleneiraAimHolding = false;
      // Desktop PC Dual-Aim:
      // - Holding or releasing a charged bow ALWAYS respects manual cursor aim (never snaps to nearestTarget on release!)
      const isBowManual =
        activeWeapon?.type === 'bow' &&
        ((input.fireHeld && input.fireHoldTime >= 0.08) ||
          (input.fireJustReleased && (input.fireReleasedWasManual || this.bowManualAimed)) ||
          (this.bowCharging && this.bowCharge >= 0.1));
      const useManual = input.manualAimActive || isBowManual || !nearestTarget;
      if (useManual) {
        this.aimAngle = angleBetween(this.x, this.z, input.mouseWorld.x, input.mouseWorld.z);
        const distToMouse = Math.hypot(input.mouseWorld.x - this.x, input.mouseWorld.z - this.z);
        const clampedDist = Math.min(activeWeapon ? activeWeapon.range : 12, Math.max(1.2, distToMouse));
        this.aimTargetPos.x = this.x + Math.cos(this.aimAngle) * clampedDist;
        this.aimTargetPos.z = this.z + Math.sin(this.aimAngle) * clampedDist;
        if (activeWeapon?.type === 'bow' && this.bowCharging) {
          this.bowManualAimed = true;
          this.bowLastManualAngle = this.aimAngle;
        }
      } else {
        this.aimAngle = angleBetween(this.x, this.z, nearestTarget.x, nearestTarget.z);
        this.aimTargetPos.x = nearestTarget.x;
        this.aimTargetPos.z = nearestTarget.z;
      }
      showWeaponPreview = input.manualAimActive || isBowManual;
    }

    // Update Upgraded Dual-Ring Auto-Aim Reticle & Manual Ground Preview
    const showAutoLock = Boolean(nearestTarget && !showWeaponPreview && !abilityPreview);
    if (showAutoLock) {
      this.lockReticle.visible = true;
      this.lockReticle.position.set(nearestTarget.x, 0.12, nearestTarget.z);
      const pulse = (nearestTarget.isBoss ? 1.65 : 1.0) * (1.0 + Math.sin(this.animTime * 8) * 0.08);
      this.lockReticle.scale.setScalar(pulse);
      this.lockReticle.userData.outer.rotation.z += dt * 2.6;
      this.lockReticle.userData.inner.rotation.z -= dt * 3.8;
      this.lockReticle.userData.outer.material.color.setHex(nearestTarget.isBoss ? 0xff5a5f : 0xffd15c);
    } else {
      this.lockReticle.visible = false;
    }

    if (abilityPreview && !isFrozen) {
      this._updateAbilityGroundPreview(abilityPreview, previewCanceled);
    } else {
      const showBowDrawPreview = Boolean(activeWeapon?.type === 'bow' && this.bowCharging);
      this._updateGroundPreview((showWeaponPreview || showBowDrawPreview) && !isFrozen, activeWeapon, previewCanceled);
    }

    // Smoothly turn character toward aimAngle (still allowed while Rooted; locked while Frozen!)
    if (!isFrozen) {
      const diff = angleDiff(this.facingAngle, this.aimAngle);
      this.facingAngle += diff * Math.min(1, dt * 18);
    }

    // Weapon Swap (blocked while Frozen, allowed while Rooted!)
    if (!isFrozen) {
      if (input.requestSlot !== null && input.requestSlot !== undefined) {
        if (this.swapWeapon(input.requestSlot)) game.sound.playWeaponSwap();
      } else if (input.swapPressed) {
        if (this.swapWeapon()) game.sound.playWeaponSwap();
      }
    }

    // Attack Trigger: BLOCKED while Frozen; ALLOWED while Rooted!
    const fireWeapon = this.getActiveWeapon();
    let triggerFire = false;
    let triggerBowCharge = 0;

    if (fireWeapon && fireWeapon.type === 'bow') {
      if (isFrozen || this.leapState || this.dashState || input.isBowCanceled()) {
        this._resetBowCharge();
      } else if (this.slotCooldowns[this.activeSlot] <= 0) {
        const holding = input.isBowHolding();
        const released = input.isBowReleased();
        const sameFrameTap = !input.isTouchDevice && input.fireJustPressed && input.fireJustReleased;
        if (holding) {
          const isEclipseBow = this._resolveWeaponSkinId?.(fireWeapon.id) === 'wskin_petalia_eclipse';
          if (!this.bowCharging) {
            this.bowCharging = true;
            this.bowCharge = 0;
            this.bowFullFlashDone = false;
            this.bowManualAimed = false;
            if (isEclipseBow) {
              game.sound.playEclipseStarBowDraw?.(false);
            } else {
              game.sound.playBowDraw?.(false);
            }
          }
          const cTime = Math.max(0.22, (fireWeapon.chargeTime || 0.58) / Math.max(0.75, Math.sqrt(this.getFireRateMult())));
          this.bowCharge = Math.min(1, this.bowCharge + dt / cTime);
          if (this.bowCharge >= 0.72 && !this.bowFullFlashDone) {
            this.bowFullFlashDone = true;
            if (isEclipseBow) {
              game.sound.playEclipseStarBowDraw?.(true);
            } else {
              game.sound.playBowDraw?.(true);
            }
            const tipX = this.x + Math.cos(this.aimAngle) * 0.95;
            const tipZ = this.z + Math.sin(this.aimAngle) * 0.95;
            game.combat.spawnParticles(
              tipX,
              1.05,
              tipZ,
              isEclipseBow ? 0xffe799 : fireWeapon.arrowTipColor || 0xf8c971,
              isEclipseBow ? 8 : 6,
              3.8,
              0.78
            );
            if (isEclipseBow) {
              game.combat.spawnParticles(tipX, 1.05, tipZ, 0xa855f7, 5, 3.2, 0.72);
            }
          }
        }
        if ((released && this.bowCharging) || sameFrameTap) {
          triggerFire = true;
          triggerBowCharge = sameFrameTap ? 0 : this.bowCharge;
          this._resetBowCharge();
        }
      }
    } else {
      if (this.bowCharging) this._resetBowCharge();
      if (!isFrozen && !this.leapState && !this.dashState && input.isFiring(fireWeapon) && fireWeapon && this.slotCooldowns[this.activeSlot] <= 0) {
        triggerFire = true;
      }
    }

    if (triggerFire && fireWeapon) {
      const dualActive = this.dualWieldTimer > 0;
      const latX = Math.sin(this.aimAngle) * 0.68;
      const latZ = -Math.cos(this.aimAngle) * 0.68;
      const primaryTarget = dualActive
        ? { x: this.aimTargetPos.x + latX * 0.85, z: this.aimTargetPos.z + latZ * 0.85 }
        : this.aimTargetPos;
      const fireOpts = {
        ...(dualActive ? { handSide: 1 } : {}),
        ...(fireWeapon.type === 'bow' ? { bowCharge: triggerBowCharge } : {}),
      };
      const fireResult = game.combat.firePlayerWeapon(
        this,
        fireWeapon,
        this.aimAngle,
        primaryTarget,
        Object.keys(fireOpts).length > 0 ? fireOpts : null
      );
      if (fireResult === 'weapon') {
        const cd = 1 / Math.max(0.15, fireWeapon.fireRate * this.getFireRateMult());
        // Petalia Passive ("Brisa de Pétalos"): releasing a charged bow shot grants +18% move speed & +10% crit for 2.4s!
        if (this.godId === 'petalia' && fireWeapon.type === 'bow' && triggerBowCharge >= 0.72) {
          this.petaliaBreezeTimer = Math.max(this.petaliaBreezeTimer, 2.4);
          game.combat.spawnParticles(this.x, 1.05, this.z, 0xf8c971, 6, 3.8, 0.8);
          game.combat.spawnShockwave(this.x, this.z, 1.65, 0xff70a6, 0.22);
        }
        // Aurelius "Furia Dual": immediately unleashes a synchronized 2nd twin strike/shot from his opposite hand at 0 extra Mana!
        if (dualActive) {
          const isMeleeW = fireWeapon.type === 'melee_cone' || fireWeapon.type === 'melee_fan';
          const twinAngle = this.aimAngle + (isMeleeW ? -0.12 : 0.0);
          const twinTarget = {
            x: this.aimTargetPos.x - latX * 0.85,
            z: this.aimTargetPos.z - latZ * 0.85,
          };
          const freeTwinWeapon = { ...fireWeapon, manaCost: 0 };
          game.combat.firePlayerWeapon(this, freeTwinWeapon, twinAngle, twinTarget, {
            handSide: -1,
            ...(fireWeapon.type === 'bow' ? { bowCharge: triggerBowCharge } : {}),
          });
          this.offhandAttackAnimTimer = Math.min(0.2, cd * 0.55);
          // Ascended Aurelius ("Campeón del Panteón ★"): emits an extra piercing golden solar wave down the center on every dual attack!
          if (this.ascended) {
            const solarDmg = Math.max(12, Math.round(16 * this.getDamageMult()));
            game.combat.spawnProjectile({
              x: this.x + Math.cos(this.aimAngle) * 0.78,
              z: this.z + Math.sin(this.aimAngle) * 0.78,
              vx: Math.cos(this.aimAngle) * 25.0,
              vz: Math.sin(this.aimAngle) * 25.0,
              damage: solarDmg,
              critChance: 0.28 + this.godConfig.stats.critBonus + this.getCritBonus(),
              critMult: 1.9,
              radius: 0.30,
              life: 0.72,
              pierce: 1,
              color: 0xffe57f,
              fromPlayer: true,
              friendlyFire: (this.poisonTimer || 0) > 0,
            });
          }
        }
        this.slotCooldowns[this.activeSlot] = cd;
        this.slotMaxCooldowns[this.activeSlot] = cd;
        this.attackAnimTimer = Math.min(0.2, cd * 0.55);
        // Subtle tactile recoil pushback on heavy/high-impact weapons (suppressed while Rooted!)
        if (!isRooted && fireWeapon.recoil && fireWeapon.recoil > 0) {
          this.x -= Math.cos(this.aimAngle) * fireWeapon.recoil;
          this.z -= Math.sin(this.aimAngle) * fireWeapon.recoil;
          dungeon.resolveEntityCollision(this, this.radius);
        }
      } else if (fireResult === 'emergency_melee') {
        const cd = 0.42;
        this.slotCooldowns[this.activeSlot] = cd;
        this.slotMaxCooldowns[this.activeSlot] = cd;
        this.attackAnimTimer = 0.16;
      }
    }

    // Divine Ability Trigger (blocked while Frozen; movement abilities blocked while Rooted inside _tryCastAbility!)
    if (!isFrozen && !this.leapState && !this.dashState) {
      if (
        (this.godId === 'alchemion' ||
          this.godId === 'hefaestion' ||
          this.godId === 'petalia' ||
          this.godId === 'seleneira') &&
        !input.isTouchDevice
      ) {
        // Hold-to-Aim Abilities on PC (Alchemion Runes, Hefaestion Turret, Petalia Blossom Arrow & Seleneira Beam):
        // - Holding Space / Right-Click aims with live ground preview; releasing casts at the chosen direction/spot!
        // - Quick tap (< 0.12s) uses smart default (nearest enemy or current aim direction).
        // - Pressing while on cooldown / low mana shows immediate feedback once on press.
        // - One-shot programmatic / HUD button clicks (abilityPressed without abilityHeld) cast immediately!
        if (input.abilityPressed && !input.abilityHeld) {
          this._tryCastAbility(input, dungeon, game);
        } else if (input.abilityPressed && input.abilityHeld && !abilityReadyNow) {
          this._tryCastAbility(input, dungeon, game);
        } else if (input.abilityJustReleased) {
          if (abilityReadyNow) {
            const aimTx = useGamepadAim ? this.aimTargetPos.x : input.mouseWorld.x;
            const aimTz = useGamepadAim ? this.aimTargetPos.z : input.mouseWorld.z;
            if (this.godId === 'alchemion') {
              const usedHoldAim = input.abilityReleasedHoldTime >= 0.12 || !nearestTarget;
              if (usedHoldAim) {
                const spec = this.computeAlchemionAimSpec(aimTx, aimTz, this.aimAngle, dungeon);
                input.abilityAimOverride = { angle: spec.angle, targetX: spec.targetX, targetZ: spec.targetZ };
              } else {
                const ang = angleBetween(this.x, this.z, nearestTarget.x, nearestTarget.z);
                input.abilityAimOverride = { angle: ang, targetX: nearestTarget.x, targetZ: nearestTarget.z };
              }
            } else if (this.godId === 'hefaestion') {
              const usedHoldAim = input.abilityReleasedHoldTime >= 0.12;
              if (usedHoldAim) {
                const spec = this.computeHefaestionAimSpec(aimTx, aimTz, this.aimAngle, dungeon);
                input.abilityAimOverride = { angle: spec.angle, targetX: spec.targetX, targetZ: spec.targetZ };
              } else {
                const ang = nearestTarget ? angleBetween(this.x, this.z, nearestTarget.x, nearestTarget.z) : this.aimAngle;
                const spec = this.computeHefaestionAimSpec(
                  this.x + Math.cos(ang) * 2.5,
                  this.z + Math.sin(ang) * 2.5,
                  ang,
                  dungeon
                );
                input.abilityAimOverride = { angle: spec.angle, targetX: spec.targetX, targetZ: spec.targetZ };
              }
            } else if (this.godId === 'petalia') {
              const usedHoldAim = input.abilityReleasedHoldTime >= 0.12 || !nearestTarget;
              if (usedHoldAim) {
                const spec = this.computePetaliaAimSpec(aimTx, aimTz, this.aimAngle, dungeon);
                input.abilityAimOverride = {
                  angle: spec.angle,
                  targetX: spec.targetX,
                  targetZ: spec.targetZ,
                  targetDist: spec.dist,
                };
              } else {
                const ang = angleBetween(this.x, this.z, nearestTarget.x, nearestTarget.z);
                const d = dist2D(this.x, this.z, nearestTarget.x, nearestTarget.z);
                input.abilityAimOverride = {
                  angle: ang,
                  targetX: nearestTarget.x,
                  targetZ: nearestTarget.z,
                  targetDist: clamp(d, 2.0, 13.5),
                };
              }
            } else if (this.godId === 'seleneira') {
              const usedHoldAim =
                input.abilityReleasedHoldTime >= 0.12 || !nearestTarget || Boolean(useGamepadAim && input.gamepad?.aimActive);
              if (usedHoldAim) {
                const spec = this.computeSeleneiraAimSpec(aimTx, aimTz, this.aimAngle, dungeon);
                input.abilityAimOverride = { angle: spec.angle, targetX: spec.targetX, targetZ: spec.targetZ };
              } else {
                const ang = angleBetween(this.x, this.z, nearestTarget.x, nearestTarget.z);
                input.abilityAimOverride = { angle: ang, targetX: nearestTarget.x, targetZ: nearestTarget.z };
              }
            }
            this._tryCastAbility(input, dungeon, game);
          }
          this.alchemionAimHolding = false;
          this.hefaestionAimHolding = false;
          this.petaliaAimHolding = false;
          this.seleneiraAimHolding = false;
        }
      } else if (input.abilityPressed) {
        this._tryCastAbility(input, dungeon, game);
      }
    } else {
      this.alchemionAimHolding = false;
      this.hefaestionAimHolding = false;
      this.petaliaAimHolding = false;
      this.seleneiraAimHolding = false;
    }

    // Procedural Character Animation + 3D Status VFX Rig
    this._updateVisuals(dt);
  }

  /**
   * Computes exact 1-rune (Lv.1-3) or 2-rune (Lv.4+/Ascended) Forged Rune landing positions & elemental colors
   * matching launchAlchemionRune() 1:1 (including dungeon/lobby collision clamping).
   */
  computeAlchemionAimSpec(targetX, targetZ, fallbackAngle = this.aimAngle, dungeon = null) {
    const st = this.godConfig?.stats || {};
    const dx = targetX - this.x;
    const dz = targetZ - this.z;
    const rawDist = Math.hypot(dx, dz);
    const dist = clamp(rawDist, 2.1, 9.8);
    const angle = rawDist > 0.05 ? Math.atan2(dz, dx) : fallbackAngle;
    const centerX = this.x + Math.cos(angle) * dist;
    const centerZ = this.z + Math.sin(angle) * dist;

    const count = st.runeCount || 1;
    const elem1 = this.alchemionNextRune || ALCHEMION_ELEMENTS[0];
    const elem2 = this.alchemionNextRune2 || ALCHEMION_ELEMENTS[1];
    const perpX = -Math.sin(angle);
    const perpZ = Math.cos(angle);
    const points = [];

    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i === 0 ? -1.55 : 1.55);
      const elem = i === 0 ? elem1 : elem2;
      const meta = ALCHEMION_ELEMENT_META[elem] || ALCHEMION_ELEMENT_META.fire;
      const pos = {
        x: centerX + perpX * offset,
        z: centerZ + perpZ * offset,
      };
      if (dungeon) {
        if (!dungeon.galleryBounds && dungeon.cols && dungeon.rows) {
          const halfW = (dungeon.cols * TILE_SIZE) / 2 - TILE_SIZE - 0.9;
          const halfH = (dungeon.rows * TILE_SIZE) / 2 - TILE_SIZE - 0.9;
          pos.x = Math.max(-halfW, Math.min(halfW, pos.x));
          pos.z = Math.max(-halfH, Math.min(halfH, pos.z));
        }
        dungeon.resolveEntityCollision?.(pos, 0.72);
        dungeon.resolveEntityCollision?.(pos, 0.72);
      }
      points.push({
        x: pos.x,
        z: pos.z,
        element: elem,
        color: meta.core,
        ringColor: this.ascended ? 0xffe57f : meta.ring,
      });
    }

    return {
      shape: 'alchemion_dual',
      angle,
      dist,
      targetX: centerX,
      targetZ: centerZ,
      radius: count >= 2 ? 1.42 : 1.65,
      color: points[0].color,
      points,
    };
  }

  /**
   * Computes wall-safe Celestial Turret deployment coordinates & firing-range preview for HEFAESTION.
   */
  computeHefaestionAimSpec(targetX, targetZ, fallbackAngle = this.aimAngle, dungeon = null) {
    const st = this.godConfig?.stats || {};
    const dx = targetX - this.x;
    const dz = targetZ - this.z;
    const rawDist = Math.hypot(dx, dz);
    const dist = clamp(rawDist, 1.6, 7.5);
    const angle = rawDist > 0.05 ? Math.atan2(dz, dx) : fallbackAngle;
    const pos = {
      x: this.x + Math.cos(angle) * dist,
      z: this.z + Math.sin(angle) * dist,
    };
    if (dungeon) {
      if (!dungeon.galleryBounds && dungeon.cols && dungeon.rows) {
        const halfW = (dungeon.cols * TILE_SIZE) / 2 - TILE_SIZE - 0.9;
        const halfH = (dungeon.rows * TILE_SIZE) / 2 - TILE_SIZE - 0.9;
        pos.x = Math.max(-halfW, Math.min(halfW, pos.x));
        pos.z = Math.max(-halfH, Math.min(halfH, pos.z));
      }
      dungeon.resolveEntityCollision?.(pos, 0.72);
      dungeon.resolveEntityCollision?.(pos, 0.72);
    }
    const finalDx = pos.x - this.x;
    const finalDz = pos.z - this.z;
    return {
      shape: 'hefaestion_turret',
      angle: Math.hypot(finalDx, finalDz) > 0.05 ? Math.atan2(finalDz, finalDx) : angle,
      dist: Math.hypot(finalDx, finalDz),
      targetX: pos.x,
      targetZ: pos.z,
      radius: 1.05,
      rangeRadius: Math.min(11.5, st.turretRange || 11.5),
      color: this.ascended ? 0xffe27a : 0x45e8ff,
      ringColor: this.ascended ? 0xfff5b8 : 0xf4c44e,
    };
  }

  /**
   * Computes exact Blossom Arrow flight trajectory & Magic Flower Garden landing circle for PETALIA hold-to-aim!
   */
  computePetaliaAimSpec(targetX, targetZ, fallbackAngle = this.aimAngle, dungeon = null) {
    const st = this.godConfig?.stats || {};
    const dx = targetX - this.x;
    const dz = targetZ - this.z;
    const rawDist = Math.hypot(dx, dz);
    const dist = clamp(rawDist, 2.0, 13.5);
    const angle = rawDist > 0.05 ? Math.atan2(dz, dx) : fallbackAngle;
    const pos = {
      x: this.x + Math.cos(angle) * dist,
      z: this.z + Math.sin(angle) * dist,
    };
    if (dungeon && !dungeon.galleryBounds && dungeon.cols && dungeon.rows) {
      const halfW = (dungeon.cols * TILE_SIZE) / 2 - TILE_SIZE - 0.6;
      const halfH = (dungeon.rows * TILE_SIZE) / 2 - TILE_SIZE - 0.6;
      pos.x = Math.max(-halfW, Math.min(halfW, pos.x));
      pos.z = Math.max(-halfH, Math.min(halfH, pos.z));
    }
    const finalDx = pos.x - this.x;
    const finalDz = pos.z - this.z;
    const finalDist = Math.hypot(finalDx, finalDz);
    return {
      shape: 'petalia_bloom',
      angle: finalDist > 0.05 ? Math.atan2(finalDz, finalDx) : angle,
      dist: clamp(finalDist, 2.0, 13.5),
      targetX: pos.x,
      targetZ: pos.z,
      radius: st.zoneRadius || 3.4,
      color: 0xff70a6,
      ringColor: this.ascended ? 0xffe066 : 0xff9ec4,
    };
  }

  /**
   * Computes exact piercing beam aim angle, width & palette for Seleneira Hold-to-Aim (PC, Mobile & Gamepad).
   */
  computeSeleneiraAimSpec(targetX, targetZ, fallbackAngle = this.aimAngle, _dungeon = null) {
    const st = this.godConfig?.stats || {};
    const dx = targetX - this.x;
    const dz = targetZ - this.z;
    const rawDist = Math.hypot(dx, dz);
    const angle = rawDist > 0.05 ? Math.atan2(dz, dx) : fallbackAngle;
    const len = 18.5;
    const isBlackMoon = this.skinId === 'seleneira_eclipse';
    return {
      shape: 'seleneira_beam',
      angle,
      length: len,
      width: st.abilityWidth || 1.15,
      targetX: this.x + Math.cos(angle) * len,
      targetZ: this.z + Math.sin(angle) * len,
      color: isBlackMoon ? 0xc084fc : this.ascended ? 0xffe57f : 0x7ef5ff,
      ringColor: isBlackMoon ? 0xffe38f : this.ascended ? 0xfff3b0 : 0xd8f8ff,
    };
  }

  /**
   * Computes exact ground target coordinates, angle, and preview shape when dragging the ⚡ Ability button on mobile.
   */
  computeMobileAbilityAim(angle, mag, dungeon = null) {
    const st = this.godConfig?.stats || {};
    const pull = clamp((mag - 0.24) / 0.76, 0, 1);

    if (this.godId === 'petalia') {
      const dist = 2.0 + pull * (13.5 - 2.0);
      return this.computePetaliaAimSpec(
        this.x + Math.cos(angle) * dist,
        this.z + Math.sin(angle) * dist,
        angle,
        dungeon
      );
    }
    if (this.godId === 'kronar') {
      const dist = 1.6 + pull * (8.5 - 1.6);
      return {
        shape: 'circle',
        angle,
        targetX: this.x + Math.cos(angle) * dist,
        targetZ: this.z + Math.sin(angle) * dist,
        radius: st.abilityRadius || 3.4,
        color: this.ascended ? 0xffe27a : 0x62efff,
      };
    }
    if (this.godId === 'vulkanox') {
      const dist = 1.8 + pull * (13.0 - 1.8);
      const bmMult = this.hasBlessing('blast_mastery') ? 1.25 : 1.0;
      const isSolarSkin = this.skinId === 'vulkanox_eclipse';
      return {
        shape: 'circle',
        angle,
        targetX: this.x + Math.cos(angle) * dist,
        targetZ: this.z + Math.sin(angle) * dist,
        radius: (st.abilityRadius || 3.6) * bmMult,
        color: isSolarSkin ? 0xa855f7 : this.ascended ? 0xffbe0b : 0xff6b2b,
      };
    }
    if (this.godId === 'alchemion') {
      const dist = 2.1 + pull * (9.8 - 2.1);
      return this.computeAlchemionAimSpec(
        this.x + Math.cos(angle) * dist,
        this.z + Math.sin(angle) * dist,
        angle,
        dungeon
      );
    }
    if (this.godId === 'hefaestion') {
      const dist = 1.6 + pull * (7.5 - 1.6);
      return this.computeHefaestionAimSpec(
        this.x + Math.cos(angle) * dist,
        this.z + Math.sin(angle) * dist,
        angle,
        dungeon
      );
    }
    if (this.godId === 'aetherion') {
      const dist = 1.6 + pull * (10.5 - 1.6);
      return {
        shape: 'circle',
        angle,
        targetX: this.x + Math.cos(angle) * dist,
        targetZ: this.z + Math.sin(angle) * dist,
        radius: 2.8,
        color: this.ascended ? 0xffe57f : 0x38d9ff,
      };
    }
    if (this.godId === 'seleneira') {
      return this.computeSeleneiraAimSpec(
        this.x + Math.cos(angle) * 14.5,
        this.z + Math.sin(angle) * 14.5,
        angle,
        dungeon
      );
    }
    if (this.godId === 'zephyrion') {
      const len = st.abilityDist || 7.5;
      return {
        shape: 'line',
        angle,
        targetX: this.x + Math.cos(angle) * len,
        targetZ: this.z + Math.sin(angle) * len,
        length: len,
        color: this.ascended ? 0xffe57f : 0x63e6be,
      };
    }
    if (this.godId === 'sylvana') {
      return {
        shape: 'circle',
        angle,
        targetX: this.x,
        targetZ: this.z,
        radius: st.treeRadius || 4.8,
        color: this.ascended ? 0xffe57f : 0x63e6be,
      };
    }
    if (this.godId === 'aurelius') {
      return {
        shape: 'circle',
        angle,
        targetX: this.x,
        targetZ: this.z,
        radius: 2.35,
        color: this.ascended ? 0xffe57f : 0x62b4ff,
      };
    }
    if (this.godId === 'petalia') {
      const len = 16.0;
      return {
        shape: 'line',
        angle,
        targetX: this.x + Math.cos(angle) * len,
        targetZ: this.z + Math.sin(angle) * len,
        length: len,
        color: this.ascended ? 0xffe485 : 0xff70a6,
      };
    }
    // Nyxario (self-summon clones)
    return {
      shape: 'circle',
      angle,
      targetX: this.x,
      targetZ: this.z,
      radius: 2.1,
      color: this.ascended ? 0xffe57f : 0xc77dff,
    };
  }

  _updateAbilityGroundPreview(spec, canceled = false) {
    const col = canceled ? 0xff4d5a : spec.color || 0x63e6be;
    const ringCol = canceled ? 0xff8a92 : 0xffffff;
    if (spec.shape === 'seleneira_beam') {
      const pulse = 1.0 + Math.sin(this.animTime * 11.0) * 0.06;
      const beamLen = Math.min(20, spec.length || 18.5);
      const beamWidthScale = clamp((spec.width || 1.15) / 0.36, 1.4, 5.2);

      // Luminous piercing beam corridor showing exact direction & beam width!
      this.previewGroup.visible = true;
      this.previewGroup.position.set(this.x, 0.1, this.z);
      this.previewGroup.rotation.y = -spec.angle;
      this.previewCone.visible = false;
      this.previewLine.visible = true;
      this.previewLine.scale.set(beamLen, 1, beamWidthScale * pulse);
      if (this.previewLine.material) {
        this.previewLine.material.color.setHex(col);
        this.previewLine.material.opacity = canceled ? 0.32 : 0.44;
      }

      // Focus charge ring around Seleneira while holding aim
      this.previewCircle.visible = true;
      this.previewCircle.position.set(this.x, 0.11, this.z);
      this.previewCircle.scale.setScalar(1.25 * pulse);
      if (this.previewCircle.userData.fill) {
        this.previewCircle.userData.fill.material.color.setHex(col);
        this.previewCircle.userData.fill.material.opacity = 0.16;
      }
      if (this.previewCircle.userData.ring) {
        this.previewCircle.userData.ring.material.color.setHex(canceled ? 0xff8a92 : spec.ringColor || 0xffe38f);
        this.previewCircle.userData.ring.material.opacity = 0.88;
      }
      if (this.previewCircle.userData.centerDot) {
        this.previewCircle.userData.centerDot.visible = false;
      }
      if (this.previewCircle2) this.previewCircle2.visible = false;
      return;
    }

    if (spec.shape === 'petalia_bloom') {
      const pulse = 1.0 + Math.sin(this.animTime * 9.0) * 0.04;
      const rad = (spec.radius || 3.4) * pulse;
      const lineCol = canceled ? 0xff4d5a : this.ascended ? 0xffe066 : 0xff70a6;
      const ringColB = canceled ? 0xff8a92 : spec.ringColor || 0xff9ec4;

      // Crisp floral arrow flight line from Petalia to the chosen landing spot!
      this.previewGroup.visible = true;
      this.previewGroup.position.set(this.x, 0.09, this.z);
      this.previewGroup.rotation.y = -spec.angle;
      this.previewCone.visible = false;
      this.previewLine.visible = true;
      this.previewLine.scale.set(Math.max(0.8, spec.dist || 6.0), 1, 1);
      if (this.previewLine.material) {
        this.previewLine.material.color.setHex(lineCol);
        this.previewLine.material.opacity = 0.65;
      }

      // Blooming rose-pink & golden Magic Flower Garden landing circle!
      this.previewCircle.visible = true;
      this.previewCircle.position.set(spec.targetX, 0.11, spec.targetZ);
      this.previewCircle.scale.setScalar(rad);
      if (this.previewCircle.userData.fill) {
        this.previewCircle.userData.fill.material.color.setHex(canceled ? 0xff4d5a : 0xff70a6);
        this.previewCircle.userData.fill.material.opacity = 0.28;
      }
      if (this.previewCircle.userData.ring) {
        this.previewCircle.userData.ring.material.color.setHex(ringColB);
        this.previewCircle.userData.ring.material.opacity = 0.88;
      }
      if (this.previewCircle.userData.centerDot) {
        this.previewCircle.userData.centerDot.visible = true;
        this.previewCircle.userData.centerDot.material.color.setHex(ringColB);
      }
      if (this.previewCircle2) this.previewCircle2.visible = false;
      return;
    }

    if (spec.shape === 'hefaestion_turret') {
      const pulse = 1.0 + Math.sin(this.animTime * 9.0) * 0.05;

      // Trajectory tether from Hefaestion to turret drop point
      this.previewGroup.visible = true;
      this.previewGroup.position.set(this.x, 0.08, this.z);
      this.previewGroup.rotation.y = -spec.angle;
      this.previewCone.visible = false;
      this.previewLine.visible = true;
      this.previewLine.scale.set(Math.max(0.4, spec.dist || 2.5), 1, 1);
      if (this.previewLine.material) {
        this.previewLine.material.color.setHex(canceled ? 0xff4d5a : col);
        this.previewLine.material.opacity = 0.24;
      }

      // Inner turret footprint placement ring + pinpoint center dot
      this.previewCircle.visible = true;
      this.previewCircle.position.set(spec.targetX, 0.12, spec.targetZ);
      this.previewCircle.scale.setScalar((spec.radius || 1.05) * pulse);
      if (this.previewCircle.userData.fill) {
        this.previewCircle.userData.fill.material.color.setHex(canceled ? 0xff4d5a : col);
        this.previewCircle.userData.fill.material.opacity = 0.36;
      }
      if (this.previewCircle.userData.ring) {
        this.previewCircle.userData.ring.material.color.setHex(canceled ? 0xff8a92 : spec.ringColor || 0xf4c44e);
        this.previewCircle.userData.ring.material.opacity = 0.92;
      }
      if (this.previewCircle.userData.centerDot) {
        this.previewCircle.userData.centerDot.visible = true;
        this.previewCircle.userData.centerDot.material.color.setHex(canceled ? 0xff8a92 : spec.ringColor || 0xf4c44e);
      }

      // Subtle outer turret firing-range indicator ring!
      if (this.previewCircle2) {
        this.previewCircle2.visible = true;
        this.previewCircle2.position.set(spec.targetX, 0.09, spec.targetZ);
        this.previewCircle2.scale.setScalar(Math.min(7.5, (spec.rangeRadius || 11.5) * 0.55));
        if (this.previewCircle2.userData.fill) {
          this.previewCircle2.userData.fill.material.color.setHex(canceled ? 0xff4d5a : col);
          this.previewCircle2.userData.fill.material.opacity = 0.06;
        }
        if (this.previewCircle2.userData.ring) {
          this.previewCircle2.userData.ring.material.color.setHex(canceled ? 0xff8a92 : col);
          this.previewCircle2.userData.ring.material.opacity = 0.34;
        }
        if (this.previewCircle2.userData.centerDot) {
          this.previewCircle2.userData.centerDot.visible = false;
        }
      }
      return;
    }

    if (spec.shape === 'alchemion_dual' && Array.isArray(spec.points) && spec.points.length > 0) {
      const pulse = 1.0 + Math.sin(this.animTime * 9.5) * 0.045;
      const rad = (spec.radius || 1.55) * pulse;

      // Subtle throw trajectory tether from Alchemion to aim center
      this.previewGroup.visible = true;
      this.previewGroup.position.set(this.x, 0.08, this.z);
      this.previewGroup.rotation.y = -spec.angle;
      this.previewCone.visible = false;
      this.previewLine.visible = true;
      this.previewLine.scale.set(Math.max(0.5, spec.dist || 4), 1, 1);
      if (this.previewLine.material) {
        this.previewLine.material.color.setHex(canceled ? 0xff4d5a : this.ascended ? 0xffe57f : col);
        this.previewLine.material.opacity = 0.22;
      }

      const applyCircle = (circleObj, pt) => {
        circleObj.visible = true;
        circleObj.position.set(pt.x, 0.11, pt.z);
        circleObj.scale.setScalar(rad);
        if (circleObj.userData.fill) {
          circleObj.userData.fill.material.color.setHex(canceled ? 0xff4d5a : pt.color);
          circleObj.userData.fill.material.opacity = 0.34;
        }
        if (circleObj.userData.ring) {
          circleObj.userData.ring.material.color.setHex(canceled ? 0xff8a92 : pt.ringColor);
          circleObj.userData.ring.material.opacity = 0.88;
        }
        if (circleObj.userData.centerDot) {
          circleObj.userData.centerDot.visible = true;
          circleObj.userData.centerDot.material.color.setHex(canceled ? 0xff8a92 : pt.ringColor);
        }
      };

      applyCircle(this.previewCircle, spec.points[0]);
      if (spec.points.length >= 2 && this.previewCircle2) {
        applyCircle(this.previewCircle2, spec.points[1]);
      } else if (this.previewCircle2) {
        this.previewCircle2.visible = false;
      }
      return;
    }

    if (this.previewCircle2) this.previewCircle2.visible = false;
    if (this.previewCircle.userData.centerDot) this.previewCircle.userData.centerDot.visible = false;
    if (this.previewCircle.userData.fill) this.previewCircle.userData.fill.material.opacity = 0.28;
    if (this.previewCircle.userData.ring) this.previewCircle.userData.ring.material.opacity = 0.65;
    if (this.previewLine.material) this.previewLine.material.opacity = 0.28;

    if (spec.shape === 'circle') {
      this.previewGroup.visible = false;
      this.previewCircle.visible = true;
      this.previewCircle.position.set(spec.targetX, 0.11, spec.targetZ);
      this.previewCircle.scale.setScalar(spec.radius || 2.8);
      if (this.previewCircle.userData.fill) {
        this.previewCircle.userData.fill.material.color.setHex(col);
      }
      if (this.previewCircle.userData.ring) {
        this.previewCircle.userData.ring.material.color.setHex(ringCol);
      }
    } else {
      this.previewCircle.visible = false;
      this.previewGroup.visible = true;
      this.previewGroup.position.set(this.x, 0.1, this.z);
      this.previewGroup.rotation.y = -spec.angle;
      this.previewCone.visible = false;
      this.previewLine.visible = true;
      this.previewLine.scale.set(Math.min(15, spec.length || 10), 1, 1);
      if (this.previewLine.material) {
        this.previewLine.material.color.setHex(col);
      }
    }
  }

  _findNearestVisibleTarget(dungeon, enemies, boss, ignoreWalls = false, maxRange = 22) {
    let best = null;
    const cap = ignoreWalls ? Math.min(22, maxRange) : 22;
    let bestDistSq = cap * cap;

    if (boss && boss.alive) {
      const d2 = (boss.x - this.x) ** 2 + (boss.z - this.z) ** 2;
      if (d2 < bestDistSq && (ignoreWalls || dungeon.hasLineOfSight(this.x, this.z, boss.x, boss.z))) {
        best = boss;
        bestDistSq = d2;
      }
    }

    for (const e of enemies) {
      if (!e.alive) continue;
      const d2 = (e.x - this.x) ** 2 + (e.z - this.z) ** 2;
      if (d2 < bestDistSq && (ignoreWalls || dungeon.hasLineOfSight(this.x, this.z, e.x, e.z))) {
        best = e;
        bestDistSq = d2;
      }
    }

    // Fallback auto-aim target: intact Mana Crystal Structure or Golden Statue in safe chambers
    if (!best && dungeon.destructibleStructure && dungeon.destructibleStructure.alive) {
      const st = dungeon.destructibleStructure;
      const d2 = (st.x - this.x) ** 2 + (st.z - this.z) ** 2;
      if (d2 < bestDistSq && (ignoreWalls || dungeon.hasLineOfSight(this.x, this.z, st.x, st.z))) {
        best = st;
      }
    }
    return best;
  }

  _updateGroundPreview(show, weapon, canceled = false) {
    if (this.previewCircle2) this.previewCircle2.visible = false;
    if (this.previewCircle.userData.centerDot) this.previewCircle.userData.centerDot.visible = false;
    if (this.previewCircle.userData.fill) this.previewCircle.userData.fill.material.opacity = 0.28;
    if (this.previewCircle.userData.ring) this.previewCircle.userData.ring.material.opacity = 0.65;
    if (this.previewLine.material) this.previewLine.material.opacity = 0.28;

    if (!show || !weapon) {
      this.previewGroup.visible = false;
      this.previewCircle.visible = false;
      return;
    }

    if (weapon.previewShape === 'circle') {
      this.previewGroup.visible = false;
      this.previewCircle.visible = true;
      this.previewCircle.position.set(this.aimTargetPos.x, 0.1, this.aimTargetPos.z);
      const r = weapon.blastRadius || 2.5;
      this.previewCircle.scale.setScalar(r);
      const isBolt = weapon.type === 'lightning_strike';
      if (this.previewCircle.userData.fill) {
        this.previewCircle.userData.fill.material.color.setHex(
          canceled ? 0xff4d5a : isBolt ? (this.ascended && weapon.isStarter ? 0xffe57f : 0x38c9ff) : 0x62efff
        );
      }
      if (this.previewCircle.userData.ring) {
        this.previewCircle.userData.ring.material.color.setHex(
          canceled ? 0xff8a92 : isBolt ? (this.ascended && weapon.isStarter ? 0xfff5b8 : 0x9cfcff) : 0xffffff
        );
      }
    } else if (weapon.previewShape === 'cone') {
      this.previewCircle.visible = false;
      this.previewGroup.visible = true;
      this.previewGroup.position.set(this.x, 0.09, this.z);
      this.previewGroup.rotation.y = -this.aimAngle;
      this.previewLine.visible = false;
      this.previewCone.visible = true;
      this.previewCone.scale.setScalar(weapon.range || 3.6);
      if (this.previewCone.material) {
        this.previewCone.material.color.setHex(canceled ? 0xff4d5a : 0x62efff);
      }
    } else {
      this.previewCircle.visible = false;
      this.previewGroup.visible = true;
      this.previewGroup.position.set(this.x, 0.09, this.z);
      this.previewGroup.rotation.y = -this.aimAngle;
      this.previewCone.visible = false;
      this.previewLine.visible = true;
      if (weapon.type === 'bow' && this.bowCharging) {
        const ch = this.bowCharge;
        const len = Math.min(16, (weapon.range || 16) * (0.45 + ch * 0.55));
        this.previewLine.scale.set(len, 1, ch >= 0.72 ? 1.55 : 0.9 + ch * 0.45);
        if (this.previewLine.material) {
          this.previewLine.material.color.setHex(
            canceled ? 0xff4d5a : ch >= 0.72 ? 0xf8c971 : 0xff70a6
          );
          this.previewLine.material.opacity = 0.28 + ch * 0.44;
        }
      } else {
        this.previewLine.scale.set(Math.min(14, weapon.range || 12), 1, 1);
        if (this.previewLine.material) {
          this.previewLine.material.color.setHex(canceled ? 0xff4d5a : 0x62efff);
        }
      }
    }
  }

  _tryCastAbility(input, dungeon, game) {
    const ab = this.godConfig.ability;
    if (this.rootTimer > 0 && (this.godId === 'kronar' || this.godId === 'zephyrion')) {
      game.spawnFloatingText(this.x, 2.1, this.z, '⚡ ¡ROOTEADO!', 'info');
      return;
    }
    if (this.abilityCooldown > 0) {
      game.spawnFloatingText(this.x, 2.0, this.z, `Recarga: ${this.abilityCooldown.toFixed(1)}s`, 'info');
      return;
    }
    if (this.mana < ab.manaCost) {
      game.spawnFloatingText(this.x, 2.0, this.z, '¡Sin Maná!', 'mana');
      return;
    }

    this.mana -= ab.manaCost;
    this.abilityCooldown = this.abilityMaxCooldown;
    this.abilityWasReady = false;
    this.abilityAnimTimer = 0.45;
    game.sound.playAbilityCast();
    game.triggerAbilityFlash();
    game.addZoomPunch(-2.2);
    if (game.state !== 'LOBBY') {
      game.save?.recordBattlePassProgress?.('abilitiesUsed', 1);
    }

    const st = this.godConfig.stats;
    const dmgMult = this.getDamageMult();
    const extraCrit = this.getCritBonus();
    const skinVfx = this.getSkinVfx();

    // Respect exact mobile ⚡ drag-to-aim override when present; otherwise use smart aimTargetPos / aimAngle!
    const ov = input.abilityAimOverride;
    const castAngle = ov ? ov.angle : this.aimAngle;
    const resolveTarget = () => {
      if (ov) return { x: ov.targetX, z: ov.targetZ };
      if (input.manualAimActive && !input.isTouchDevice && !input.gamepad?.active) {
        return { x: input.mouseWorld.x, z: input.mouseWorld.z };
      }
      return { x: this.aimTargetPos.x, z: this.aimTargetPos.z };
    };
    if (ov) {
      this.aimAngle = ov.angle;
      this.facingAngle = ov.angle;
    }

    if (this.godId === 'kronar') {
      // Leap to aim target (mouse when manual, nearest enemy when auto-aiming, or mobile ⚡ drag aim)
      const tPos = resolveTarget();
      const dx = tPos.x - this.x;
      const dz = tPos.z - this.z;
      const dist = clamp(Math.hypot(dx, dz), 1.5, 8.5);
      const ang = dist > 0.1 ? Math.atan2(dz, dx) : castAngle;
      if (this.ascended) {
        game.combat.spawnShockwave(this.x, this.z, 2.4, 0xffe27a, 0.28);
      }
      this.leapState = {
        startX: this.x,
        startZ: this.z,
        targetX: this.x + Math.cos(ang) * dist,
        targetZ: this.z + Math.sin(ang) * dist,
        t: 0,
        duration: 0.42,
      };
    } else if (this.godId === 'seleneira') {
      // Instant Piercing Astral Beam across the entire room (Tri-Layer Gilded Cannon when Ascended, Black-Moon Eclipse Beam with skin!)
      game.combat.fireAstralBeam(
        this.x,
        this.z,
        castAngle,
        24,
        st.abilityWidth,
        Math.round(st.abilityDmg * dmgMult),
        this.godConfig.abilityUpgraded,
        null,
        0.28 + st.critBonus + extraCrit,
        this.ascended,
        false,
        skinVfx
      );
      if (skinVfx?.beamStyle === 'black_moon') {
        game.sound.playBlackMoonBeam?.(this.ascended);
        this.umbralCastSurgeTimer = 2.15;
        this._umbralSparkAccum = 0;
        game.combat.spawnParticles(this.x, 1.25, this.z, 0xc084fc, 14, 6.2, 1.08);
        game.combat.spawnParticles(this.x, 1.35, this.z, 0xffe38f, 12, 5.8, 1.0);
      } else {
        game.sound.playBeam();
      }
      game.addShake(this.ascended ? 0.52 : 0.38);
    } else if (this.godId === 'vulkanox') {
      // Launch giant Megabomb toward aim target (Crowned Solar-Magma Meteor when Ascended, Black-Sun Solar Corona with skin!)
      const tPos = resolveTarget();
      const dx = tPos.x - this.x;
      const dz = tPos.z - this.z;
      const dist = clamp(Math.hypot(dx, dz), 1.5, 13.0);
      const ang = dist > 0.1 ? Math.atan2(dz, dx) : castAngle;
      const tx = this.x + Math.cos(ang) * dist;
      const tz = this.z + Math.sin(ang) * dist;
      const isSolarCorona = skinVfx?.bombStyle === 'solar_corona';
      const svPrimary = skinVfx ? skinVfx.primaryHex ?? skinVfx.primary : null;
      const svSecondary = skinVfx ? skinVfx.secondaryHex ?? skinVfx.secondary : null;
      game.combat.launchParabolicBomb({
        startX: this.x,
        startZ: this.z,
        targetX: tx,
        targetZ: tz,
        damage: Math.round(st.abilityDmg * dmgMult),
        radius: st.abilityRadius,
        knockback: this.ascended ? 5.2 : 4.0,
        flightTime: 0.52,
        color: svPrimary ?? (this.ascended ? 0xffa630 : 0xff3b00),
        telegraphColor: svSecondary ?? undefined,
        skinVfx,
        isMega: true,
        ascendedFx: this.ascended,
        leavesEmbers: true,
        emberDuration: this.ascended ? 6.5 : this.godConfig.abilityUpgraded ? 5.5 : 3.8,
        critChance: 0.25 + st.critBonus + extraCrit,
        critMult: 1.9,
      });
      if (isSolarCorona) {
        game.sound.playSolarCoronaMortarLaunch?.(true);
        this.umbralCastSurgeTimer = 2.65;
        this._umbralSparkAccum = 0;
        game.combat.spawnShockwave(this.x, this.z, 3.1, 0xa855f7, 0.36);
        game.combat.spawnShockwave(this.x, this.z, 2.05, 0xffe596, 0.30);
        game.combat.spawnParticles(this.x, 1.15, this.z, 0xff9224, 14, 5.6, 0.96);
        game.combat.spawnParticles(this.x, 1.30, this.z, 0xa855f7, 12, 5.0, 0.94);
        // Elevated Solar Eclipse Halo ignition burst right behind Vulkanox's greathelm!
        const backAng = this.facingAngle + Math.PI;
        game.combat.spawnParticles(
          this.x + Math.cos(backAng) * 0.46,
          2.05,
          this.z + Math.sin(backAng) * 0.46,
          0xfff2b2,
          12,
          5.8,
          1.0
        );
      } else {
        game.sound.playBombLaunch();
      }
    } else if (this.godId === 'zephyrion') {
      // Invulnerable Wind Dash slashing through enemies (Electric Storm-Gold Cyclone when Ascended!)
      if (this.ascended) {
        game.combat.spawnShockwave(this.x, this.z, 2.6, 0xffe57f, 0.28);
      }
      this.dashState = {
        vx: Math.cos(castAngle) * (st.abilityDist / 0.22),
        vz: Math.sin(castAngle) * (st.abilityDist / 0.22),
        remaining: 0.22,
        hitSet: new Set(),
        damage: Math.round(st.abilityDmg * dmgMult),
        refundRatio: st.refundRatio,
      };
      this.zephyrBoostTimer = 2.2;
      game.sound.playMelee(false);
    } else if (this.godId === 'sylvana') {
      // Summon Sacred Tree (Golden-Blossom Eternal World-Tree when Ascended!)
      game.combat.spawnSacredTree(
        this.x,
        this.z,
        st.treeRadius,
        st.treeDuration,
        st.treePulseInterval,
        this.godConfig.abilityUpgraded,
        this.ascended
      );
      game.sound.playHeal();
    } else if (this.godId === 'aetherion') {
      // Cadena del Trueno: high-voltage chain lightning jumping across multiple enemies (+ golden sky-bolts when Ascended!)
      const tPos = resolveTarget();
      game.combat.castChainLightning(this, { x: tPos.x, z: tPos.z }, castAngle, {
        damage: Math.round(st.abilityDmg * dmgMult),
        maxChains: st.abilityChains || 4,
        chainRadius: st.abilityChainRadius || 7.2,
        stunDuration: st.abilityStun || 0.7,
        critChance: 0.22 + st.critBonus + extraCrit,
        critMult: 1.95,
        ascendedFx: this.ascended,
      });
    } else if (this.godId === 'nyxario') {
      // Reflejo Umbrío: summons 1 (Lv.1-3, 50% dmg) or 2 (Lv.4+/Ascended, 1 per weapon, 75% dmg) autonomous Shadow Clones at 0 Mana!
      game.combat.spawnShadowClones(this, {
        count: st.cloneCount || 1,
        hp: st.cloneHp || 3,
        duration: st.cloneDuration || 11.0,
        dmgMult: st.cloneDmgMult || 0.5,
        ascended: this.ascended,
        skinId: this.skinId,
        visualAscended: this.visualAscended,
        weaponSkinResolver: this.weaponSkinResolver,
      });
      if (skinVfx?.cloneStyle === 'umbral_corona') {
        game.sound.playUmbralCloneSummon?.(this.ascended);
        this.umbralCastSurgeTimer = 2.6;
        this._umbralSparkAccum = 0;
        // Self-cast roaring wing-flame eruption on Nyxario himself (summoned clones stay clean & normal!)
        game.combat.spawnShockwave(this.x, this.z, 2.85, 0xec4899, 0.38);
        game.combat.spawnShockwave(this.x, this.z, 1.85, 0xffe596, 0.30);
        game.combat.spawnParticles(this.x, 1.15, this.z, 0xec4899, 14, 6.2, 1.05);
        game.combat.spawnParticles(this.x, 1.25, this.z, 0xffe596, 12, 5.4, 0.96);
      }
      this.hasActiveClones = true;
    } else if (this.godId === 'alchemion') {
      // Runa Forjada (Opción A — Parabolic Thrower Throw!):
      // Lobs 1 (Lv.1-3) or 2 (Lv.4+/Ascended) Forged Unstable Runes through the air over obstacles; they plant cleanly on landing!
      const tPos = resolveTarget();
      const dx = tPos.x - this.x;
      const dz = tPos.z - this.z;
      const dist = clamp(Math.hypot(dx, dz), 2.1, 9.8);
      const ang = dist > 0.1 ? Math.atan2(dz, dx) : castAngle;
      const centerX = this.x + Math.cos(ang) * dist;
      const centerZ = this.z + Math.sin(ang) * dist;
      const count = st.runeCount || 1;
      const elem1 = this.alchemionNextRune || ALCHEMION_ELEMENTS[0];
      const elem2 = this.alchemionNextRune2 || ALCHEMION_ELEMENTS[1];

      const perpX = -Math.sin(ang);
      const perpZ = Math.cos(ang);
      for (let i = 0; i < count; i++) {
        const offset = count === 1 ? 0 : (i === 0 ? -1.55 : 1.55);
        const startOffset = count === 1 ? 0 : (i === 0 ? -0.45 : 0.45);
        const elem = i === 0 ? elem1 : elem2;
        game.combat.launchAlchemionRune({
          element: elem,
          startX: this.x + perpX * startOffset,
          startZ: this.z + perpZ * startOffset,
          targetX: centerX + perpX * offset,
          targetZ: centerZ + perpZ * offset,
          flightTime: 0.44 + i * 0.05,
          arcHeight: 3.3 + clamp(dist * 0.14, 0, 1.3),
          life: st.runeLife || 5.5,
          dmgMult: (st.runeDmgMult || 1.0) * dmgMult,
          catalystBoost: st.catalystBoost || 1.0,
          overcharged: this.ascended,
          ascended: this.ascended,
          critChance: 0.14 + st.critBonus + extraCrit,
        });
      }
      game.sound.playBombLaunch();
      // Roll the NEXT independent random shoulder rune(s) immediately so Alchemion's shoulders & HUD show the next combo!
      this.rollNextAlchemionRune();
    } else if (this.godId === 'hefaestion') {
      // Torreta Celestial: deploys an autonomous copper-cyan (Lv.1-3), mini-rocket (Lv.4-5), or dual golden plasma (Ascended) turret!
      const tPos = ov
        ? { x: ov.targetX, z: ov.targetZ }
        : {
            x: this.x + Math.cos(castAngle) * 2.5,
            z: this.z + Math.sin(castAngle) * 2.5,
          };
      const spec = this.computeHefaestionAimSpec(tPos.x, tPos.z, castAngle, dungeon);
      game.combat.spawnCelestialTurret(this, {
        targetX: spec.targetX,
        targetZ: spec.targetZ,
        maxTurrets: st.turretCount || 1,
        hp: st.turretHp || 5,
        life: st.turretLife || 13.0,
        damage: st.turretDmg || 18,
        fireRate: st.turretFireRate || 2.3,
        range: st.turretRange || 11.5,
        hasRockets: Boolean(st.turretHasRockets),
        rocketDmg: st.turretRocketDmg || 42,
        rocketCd: st.turretRocketCd || 2.8,
        critChance: 0.14 + st.critBonus + extraCrit,
        upgraded: this.godConfig.abilityUpgraded,
        ascended: this.ascended,
      });
      this.hasActiveTurrets = true;
      game.sound.playUpgrade?.();
    } else if (this.godId === 'aurelius') {
      // Furia Dual: materializes a twin copy of the equipped weapon in Aurelius's opposite hand & doubles all attacks at 0 extra Mana!
      const dur = st.dualDuration || 4.5;
      this.dualWieldMaxDuration = dur;
      this.dualWieldTimer = dur;
      this.offhandPopTimer = 0.26;
      this._dualParticleAccum = 0;
      this._refreshOffhandWeaponVisual();
      const offX = this.x - Math.sin(this.facingAngle) * 0.56;
      const offZ = this.z + Math.cos(this.facingAngle) * 0.56;
      const burstMain = skinVfx ? skinVfx.primary : 0xffe066;
      const burstSub = skinVfx ? skinVfx.secondary : 0x62b4ff;
      const isTwilightA3 = this.skinId === 'aurelius_eclipse_solar';
      const isPorcelainP1 = this.skinId === 'aurelius_eclipse_astral';
      const isImperialP3 = this.skinId === 'aurelius_eclipse_imperial';
      const isPrestigeFury = isPorcelainP1 || isImperialP3;
      game.combat.spawnShockwave(this.x, this.z, this.ascended ? 3.8 : 2.9, burstMain, 0.40);
      game.combat.spawnShockwave(this.x, this.z, isPrestigeFury ? 2.85 : isTwilightA3 ? 2.6 : 2.0, burstSub, 0.32);
      if (isPorcelainP1) {
        game.combat.spawnShockwave(this.x, this.z, 1.95, 0xffe696, 0.28);
        game.combat.spawnShockwave(this.x, this.z, 4.85, 0xff2b55, 0.48);
        this.umbralCastSurgeTimer = Math.max(this.umbralCastSurgeTimer || 0, 2.35);
        game.combat._spawnAureliusFuryEruption?.(this, 'porcelain_p1', this.ascended);
      } else if (isImperialP3) {
        game.combat.spawnShockwave(this.x, this.z, 1.75, 0xffe8a3, 0.26);
        game.combat.spawnShockwave(this.x, this.z, 4.35, 0xb5243b, 0.44);
      } else if (isTwilightA3) {
        game.combat.spawnShockwave(this.x, this.z, 1.55, 0xffe37d, 0.26);
        game.combat.spawnShockwave(this.x, this.z, 4.10, 0xd946ef, 0.42);
        this.umbralCastSurgeTimer = Math.max(this.umbralCastSurgeTimer || 0, 1.85);
        game.combat._spawnAureliusFuryEruption?.(this, 'twilight_a3', this.ascended);
      }
      game.combat.spawnParticles(offX, 1.0, offZ, burstMain, isPrestigeFury ? 20 : isTwilightA3 ? 16 : 12, 5.6, 1.1);
      game.combat.spawnParticles(
        this.x,
        1.18,
        this.z,
        skinVfx ? burstSub : this.ascended ? 0xffe57f : 0x62b4ff,
        isPrestigeFury ? 26 : isTwilightA3 ? 22 : 18,
        6.8,
        1.18
      );
      if (isPorcelainP1) {
        game.combat.spawnParticles(this.x, 1.38, this.z, 0xffe8ee, 18, 7.6, 1.08);
      } else if (isImperialP3) {
        game.combat.spawnParticles(this.x, 1.35, this.z, 0xffe8a3, 14, 7.2, 1.0);
      }
      game.spawnFloatingText(
        this.x,
        2.35,
        this.z,
        isPorcelainP1
          ? this.ascended
            ? '⚔️💎 ¡FURIA DE LA CORONA CARMESÍ SUPREMA!'
            : '⚔️💎 ¡FURIA DE LA CORONA CARMESÍ!'
          : isImperialP3
          ? this.ascended
            ? '⚔️👑 ¡FURIA DEL TRONO IMPERIAL SUPREMA!'
            : '⚔️👑 ¡FURIA DEL TRONO IMPERIAL!'
          : isTwilightA3
          ? this.ascended
            ? '⚔️🌑 ¡FURIA DEL CREPÚSCULO SUPREMA!'
            : '⚔️🌑 ¡FURIA DEL CREPÚSCULO!'
          : this.ascended
          ? '⚔️👑 ¡FURIA DUAL SUPREMA!'
          : '⚔️ ¡FURIA DUAL!',
        'crit'
      );
      if (isPorcelainP1) {
        game.sound.playPorcelainRubyFury?.(this.ascended);
      } else if (isImperialP3) {
        game.sound.playImperialFury?.(this.ascended);
      } else if (isTwilightA3) {
        game.sound.playTwilightFury?.(this.ascended);
      } else {
        game.sound.playUpgrade?.();
      }
      game.addShake(isPorcelainP1 ? (this.ascended ? 0.44 : 0.32) : isTwilightA3 ? (this.ascended ? 0.38 : 0.26) : (this.ascended ? 0.34 : 0.22));
    } else if (this.godId === 'petalia') {
      // Flecha de Floración: hold-to-aim grand floral arrow -> slows, splits into 2–8 homing arrows & blooms a persistent magic flower garden!
      this.petaliaBreezeTimer = Math.max(this.petaliaBreezeTimer, 3.2);
      const isEclipsePetalia = skinVfx?.zoneStyle === 'eclipse_starlight' || this.skinId === 'petalia_eclipse';
      if (isEclipsePetalia) {
        // Ignites Petalia's Grand Lunar Crescent Back Halo into a Total Lunar Eclipse + swirling moons & stars vortex!
        this.umbralCastSurgeTimer = Math.max(this.umbralCastSurgeTimer || 0, 2.35);
      }
      const aimedDist =
        ov && Number.isFinite(ov.targetDist)
          ? ov.targetDist
          : ov && Number.isFinite(ov.targetX) && Number.isFinite(ov.targetZ)
          ? clamp(dist2D(this.x, this.z, ov.targetX, ov.targetZ), 2.0, 13.5)
          : null;
      game.combat.firePetaliaSuperArrow(this, castAngle, {
        damage: Math.round((st.abilityDmg || 65) * dmgMult),
        seekerCount: st.seekerCount || 2,
        seekerDmg: Math.round((st.seekerDmg || 26) * dmgMult),
        zoneRadius: st.zoneRadius || 3.4,
        zoneDuration: st.zoneDuration || 4.8,
        zoneTickDmg: Math.round((st.zoneTickDmg || 12) * dmgMult),
        critChance: 0.28 + st.critBonus + extraCrit,
        critMult: this.ascended ? 2.25 : 2.0,
        ascended: this.ascended,
        targetDist: aimedDist,
        skinVfx,
      });
      const petMain = skinVfx ? skinVfx.primaryHex ?? skinVfx.primary : 0xff70a6;
      const petSub = skinVfx ? skinVfx.secondaryHex ?? skinVfx.secondary : 0xffe066;
      game.combat.spawnShockwave(this.x, this.z, this.ascended ? 3.4 : 2.5, petMain, 0.34);
      if (isEclipsePetalia) {
        game.combat.spawnShockwave(this.x, this.z, this.ascended ? 2.3 : 1.7, petSub, 0.26);
      }
      game.combat.spawnParticles(this.x, 1.1, this.z, petMain, isEclipsePetalia ? 18 : 14, 5.6, 1.0);
      if (this.ascended || skinVfx) {
        game.combat.spawnParticles(this.x, 1.2, this.z, petSub, isEclipsePetalia ? 14 : 10, 5.2, 0.94);
      }
      game.spawnFloatingText(
        this.x,
        2.35,
        this.z,
        isEclipsePetalia
          ? this.ascended
            ? '🌙✨ ¡ECLIPSE ESTELAR SUPREMO!'
            : '🌙✨ ¡FLECHA DEL ECLIPSE!'
          : this.ascended
          ? '🌸👑 ¡FLORACIÓN SUPREMA!'
          : '🌸 ¡FLECHA DE FLORACIÓN!',
        'crit'
      );
      if (isEclipsePetalia) {
        game.sound.playEclipseStarBowRelease?.(true);
      } else {
        game.sound.playBowRelease?.(true);
      }
      game.addShake(this.ascended ? 0.36 : 0.24);
    }
  }

  _updateKronarLeap(dt, dungeon, game) {
    const ls = this.leapState;
    ls.t += dt / ls.duration;
    const p = Math.min(1, ls.t);
    this.x = ls.startX + (ls.targetX - ls.startX) * p;
    this.z = ls.startZ + (ls.targetZ - ls.startZ) * p;
    dungeon.resolveEntityCollision(this, this.radius);

    const arcY = Math.sin(p * Math.PI) * 3.4;
    this.model.bodyGroup.position.y = arcY;

    // Ascended Golden Meteor Comet Trail while airborne!
    if (this.ascended) {
      game.combat.spawnParticles(this.x, arcY + 0.9, this.z, 0xffe57f, 2, 2.2, 1.0);
    }

    if (p >= 1) {
      this.model.bodyGroup.position.y = 0;
      const st = this.godConfig.stats;
      game.combat.explodeArea({
        x: this.x,
        z: this.z,
        radius: st.abilityRadius,
        damage: Math.round(st.abilityDmg * this.getDamageMult()),
        stunDuration: st.abilityStun,
        knockback: this.ascended ? 4.4 : 3.4,
        color: this.ascended ? 0xffe27a : 0xffae2b,
        ascendedFx: this.ascended,
        destroyCrates: true,
        critChance: 0.2 + st.critBonus + this.getCritBonus(),
        critMult: 1.85,
      });
      if (this.ascended) {
        game.combat.spawnShockwave(this.x, this.z, st.abilityRadius * 0.62, 0xff9f1c, 0.30);
        game.combat.spawnParticles(this.x, 0.8, this.z, 0xfff5c2, 14, 9.0, 1.35);
      }
      game.sound.playExplosion(true);
      game.addShake(this.ascended ? 0.8 : 0.65);
      this.leapState = null;
    }
  }

  _updateZephyrDash(dt, dungeon, enemies, boss, game) {
    const ds = this.dashState;
    ds.remaining -= dt;
    this.x += ds.vx * dt;
    this.z += ds.vz * dt;
    dungeon.resolveEntityCollision(this, this.radius);

    // Wind trail particles (Electric Storm-Gold + Mint Cyclone when Ascended!)
    game.combat.spawnParticles(this.x, 0.9, this.z, this.ascended ? 0xffe57f : 0x42f59b, this.ascended ? 3 : 2, 3.0);
    if (this.ascended) {
      game.combat.spawnParticles(this.x, 0.7, this.z, 0x72ffd0, 2, 2.4, 0.9);
    }

    const targets = boss && boss.alive ? [...enemies, boss] : enemies;
    for (const t of targets) {
      if (!t.alive || ds.hitSet.has(t)) continue;
      const d = Math.hypot(t.x - this.x, t.z - this.z);
      if (d <= this.radius + t.radius + 0.85) {
        ds.hitSet.add(t);
        const killed = game.combat.damageTarget(t, ds.damage, 0.25 + this.godConfig.stats.critBonus + this.getCritBonus(), 1.9, null);
        game.combat.spawnParticles(t.x, 1.0, t.z, this.ascended ? 0xffe57f : 0x80ffdb, this.ascended ? 12 : 8, 6);
        if (this.ascended) {
          game.combat.spawnShockwave(t.x, t.z, 1.8, 0x72ffd0, 0.22);
        }
        if (killed) {
          this.abilityCooldown = Math.max(0, this.abilityCooldown * (1 - ds.refundRatio));
          if (this.godConfig.abilityUpgraded) {
            this.healShield(1);
            game.spawnFloatingText(this.x, 2.3, this.z, 'RECARGA + ESCUDO!', 'shield');
          } else {
            game.spawnFloatingText(this.x, 2.2, this.z, '¡RECARGA REDUCIDA!', 'info');
          }
        }
      }
    }

    if (ds.remaining <= 0) {
      if (this.ascended) {
        game.combat.spawnShockwave(this.x, this.z, 2.8, 0x72ffd0, 0.28);
      }
      this.dashState = null;
    }
  }

  _updateVisuals(dt) {
    if (!this.model) return;
    this.group.position.set(this.x, 0, this.z);

    // Rotate root so +Z aligns with facingAngle
    this.model.root.rotation.y = Math.PI / 2 - this.facingAngle;

    // Invulnerability blink
    if (this.invulnTimer > 0) {
      this.model.bodyGroup.visible = Math.floor(this.invulnTimer * 22) % 2 === 0;
    } else {
      this.model.bodyGroup.visible = true;
    }

    // Idle & Walk bounce procedural animation (frozen solid when freezeTimer > 0)
    if (!this.leapState) {
      this.model.bodyGroup.rotation.x = 0;
      if (this.freezeTimer > 0) {
        this.model.bodyGroup.position.y = 0;
        this.model.bodyGroup.rotation.z = 0;
        this.model.leftLeg.rotation.x = 0;
        this.model.rightLeg.rotation.x = 0;
      } else {
        const bounce = this.walkCycle > 0
          ? Math.abs(Math.sin(this.walkCycle)) * 0.18
          : Math.sin(this.animTime * 3.2) * 0.04;
        this.model.bodyGroup.position.y = bounce;
        this.model.bodyGroup.rotation.z = this.walkCycle > 0 ? Math.sin(this.walkCycle) * 0.08 : 0;
        this.model.leftLeg.rotation.x = this.walkCycle > 0 ? Math.sin(this.walkCycle) * 0.55 : 0;
        this.model.rightLeg.rotation.x = this.walkCycle > 0 ? -Math.sin(this.walkCycle) * 0.55 : 0;
      }
    }

    // Unified animation for Ascended Divine Halo (overhead straight orbitY crown, upright P3 sunburst halo, or classic vertical spin),
    // Ground Crown / Imperial Throne Mandala, Wings / 8 Floating Blades, and Weapon Skin floating accelerator rings (`railRing`)!
    const dualActiveNow = this.dualWieldTimer > 0;
    const excitedWingsNow =
      this.walkCycle > 0 ||
      this.petaliaBreezeTimer > 0 ||
      this.abilityAnimTimer > 0 ||
      this.bowCharging ||
      dualActiveNow;
    const attackBoostNow = this.attackAnimTimer > 0 ? this.attackAnimTimer / 0.18 : 0;
    const umbralSurgeNow = this.umbralCastSurgeTimer > 0 ? Math.min(1, this.umbralCastSurgeTimer / 0.55) : 0;
    animateGodHaloAndExtras(this.model, dt, this.animTime, {
      dualActive: this.godId === 'aurelius' && dualActiveNow,
      excitedWings: excitedWingsNow,
      attackBoost: attackBoostNow,
      isMoving: this.walkCycle > 0,
      walkCycle: this.walkCycle,
      umbralSurge: umbralSurgeNow,
    });

    // Alchemion live floating shoulder rune crystal(s) showing the currently loaded random element(s) (🔥/❄️/☠️/⚡)
    if (this.model.runeOrbGroup) {
      const ro = this.model.runeOrbGroup;
      const meta = ALCHEMION_ELEMENT_META[this.alchemionNextRune] || ALCHEMION_ELEMENT_META.fire;
      if (ro.userData.crystalMat) ro.userData.crystalMat.color.setHex(meta.core);
      if (ro.userData.ringMat) ro.userData.ringMat.color.setHex(meta.ring);
      ro.rotation.y += dt * 3.4;
      if (ro.userData.ring) ro.userData.ring.rotation.z += dt * 4.2;
      ro.position.y = (ro.userData.baseY ?? 1.48) + Math.sin(this.animTime * 4.5) * 0.08;
      const pulse = 1.0 + Math.sin(this.animTime * 7.0) * 0.08;
      ro.scale.setScalar(pulse);
    }
    if (this.model.runeOrbGroup2) {
      const hasSecondRune = (this.godConfig?.stats?.runeCount || 1) >= 2;
      const ro2 = this.model.runeOrbGroup2;
      ro2.visible = hasSecondRune;
      if (hasSecondRune) {
        const meta2 = ALCHEMION_ELEMENT_META[this.alchemionNextRune2] || ALCHEMION_ELEMENT_META.ice;
        if (ro2.userData.crystalMat) ro2.userData.crystalMat.color.setHex(meta2.core);
        if (ro2.userData.ringMat) ro2.userData.ringMat.color.setHex(meta2.ring);
        ro2.rotation.y -= dt * 3.4;
        if (ro2.userData.ring) ro2.userData.ring.rotation.z -= dt * 4.2;
        ro2.position.y = (ro2.userData.baseY ?? 1.48) + Math.sin(this.animTime * 4.5 + Math.PI * 0.85) * 0.08;
        const pulse2 = 1.0 + Math.sin(this.animTime * 7.0 + Math.PI * 0.5) * 0.08;
        ro2.scale.setScalar(pulse2);
      }
    }

    // Attack recoil / swing animation (primary hand) + wider outstretched dual-wield stance during Furia Dual!
    const activeW = this.getActiveWeapon();
    const dualStance = this.dualWieldTimer > 0;
    const baseHandX = dualStance ? 0.68 : 0.56;
    const baseHandZ = dualStance ? 0.34 : 0.15;
    this.model.weaponPivot.position.x = baseHandX;
    if (this.attackAnimTimer > 0) {
      const p = this.attackAnimTimer / 0.18;
      if (activeW && (activeW.type === 'melee_cone' || activeW.type === 'melee_fan')) {
        this.model.weaponPivot.rotation.y = (p - 0.5) * 2.2;
        this.model.weaponPivot.position.z = baseHandZ + 0.2;
      } else {
        this.model.weaponPivot.position.z = baseHandZ - p * 0.24;
        this.model.weaponPivot.rotation.y = 0;
      }
    } else {
      this.model.weaponPivot.position.z = baseHandZ;
      this.model.weaponPivot.rotation.y = 0;
    }

    // Weapon skin muzzle crystal & plasma beam discharge flare (preserves initial non-uniform baseScale on all skins!)
    if (this.weaponMesh?.userData?.muzzleCore) {
      const fireBoost = this.attackAnimTimer > 0 ? 1.0 + (this.attackAnimTimer / 0.18) * 0.85 : 1.0;
      const idlePulse = 1.0 + Math.sin(this.animTime * (dualActiveNow ? 14.0 : 5.5)) * (dualActiveNow ? 0.16 : 0.08);
      const mc = this.weaponMesh.userData.muzzleCore;
      if (!mc.userData.baseScale) mc.userData.baseScale = [mc.scale.x, mc.scale.y, mc.scale.z];
      const [mx, my, mz] = mc.userData.baseScale;
      const mMult = fireBoost * idlePulse;
      mc.scale.set(mx * mMult, my * mMult, mz * mMult);
      const pc = this.weaponMesh.userData.plasmaCore;
      if (pc) {
        if (!pc.userData.baseScale) pc.userData.baseScale = [pc.scale.x, pc.scale.y, pc.scale.z];
        const [px, py, pz] = pc.userData.baseScale;
        pc.scale.set(px * (fireBoost > 1.05 ? 1.32 : 1.0), py, pz);
      }
    }

    // Aurelius "Furia Dual" offhand weapon animation (pop-in scale, mirrored recoil/swing & luminous grip halo!)
    if (this.model.offhandWeaponPivot && this.model.offhandWeaponPivot.visible) {
      const op = this.model.offhandWeaponPivot;
      op.position.x = -baseHandX;
      if (this.offhandPopTimer > 0) {
        const t = 1 - this.offhandPopTimer / 0.26;
        const sc = 0.35 + 0.85 * Math.sin(Math.min(1, t) * Math.PI * 0.65) + 0.15 * t;
        op.scale.setScalar(Math.min(1.18, sc));
      } else {
        op.scale.setScalar(1.0);
      }

      if (this.offhandAttackAnimTimer > 0) {
        const p = this.offhandAttackAnimTimer / 0.18;
        if (activeW && (activeW.type === 'melee_cone' || activeW.type === 'melee_fan')) {
          op.rotation.y = -(p - 0.5) * 2.2;
          op.position.z = baseHandZ + 0.2;
        } else {
          op.position.z = baseHandZ - p * 0.24;
          op.rotation.y = 0;
        }
      } else {
        op.position.z = baseHandZ;
        op.rotation.y = 0;
      }

      if (op.userData.glowRing) {
        op.userData.glowRing.rotation.z += dt * 5.2;
        const gp = 0.94 + Math.sin(this.animTime * 9.0) * 0.12;
        op.userData.glowRing.scale.setScalar(gp);
      }
    }

    // Aurelius "Furia Dual" 3D radiant overdrive battle aura (especially blazing on Ascended Aurelius!)
    if (this.model.dualFuryAura) {
      const dfa = this.model.dualFuryAura;
      const showFury = this.godId === 'aurelius' && dualActiveNow;
      dfa.visible = showFury;
      if (showFury) {
        const ud = dfa.userData;
        const fade = this.dualWieldTimer < 0.75 ? Math.max(0.3, this.dualWieldTimer / 0.75) : 1.0;
        const pulse = (1.0 + Math.sin(this.animTime * 10.5) * 0.08) * (0.82 + 0.18 * fade);
        if (ud.ringGround) {
          ud.ringGround.rotation.z += dt * 4.2;
          ud.ringGround.scale.setScalar(pulse * 1.06);
        }
        if (ud.ringInner) {
          ud.ringInner.rotation.z -= dt * 6.0;
          ud.ringInner.scale.setScalar(pulse);
        }
        if (ud.auraShell) {
          ud.auraShell.rotation.y += dt * 3.4;
          ud.auraShell.scale.set(pulse, 0.94 + Math.sin(this.animTime * 13.0) * 0.09, pulse);
        }
        if (ud.auraShellInner) {
          ud.auraShellInner.rotation.y -= dt * 4.8;
          const ip = pulse * (0.96 + Math.cos(this.animTime * 11.5) * 0.06);
          ud.auraShellInner.scale.set(ip, 0.96 + Math.cos(this.animTime * 14.0) * 0.10, ip);
        }
        if (ud.orbitRingA) {
          ud.orbitRingA.rotation.z += dt * 5.2;
          ud.orbitRingA.rotation.y += dt * 2.8;
        }
        if (ud.orbitRingB) {
          ud.orbitRingB.rotation.z -= dt * 4.6;
          ud.orbitRingB.rotation.y -= dt * 3.2;
        }
        if (ud.orbitSwordsGroup) {
          ud.orbitSwordsGroup.rotation.y += dt * 2.65;
          ud.orbitSwordsGroup.position.y = 1.24 + Math.sin(this.animTime * 5.5) * 0.10;
          const swords = ud.orbitSwordsGroup.userData?.swords;
          if (swords) {
            for (let i = 0; i < swords.length; i++) {
              const sw = swords[i];
              const ph = sw.userData.phase || 0;
              sw.position.y = Math.sin(this.animTime * 7.2 + ph) * 0.16;
              sw.rotation.z = -0.34 + Math.sin(this.animTime * 6.0 + ph) * 0.09;
              sw.scale.setScalar(0.92 + 0.14 * fade);
            }
          }
        }
        if (ud.shardGroup) {
          ud.shardGroup.rotation.y += dt * 4.4;
          ud.shardGroup.position.y = 1.18 + Math.sin(this.animTime * 8.0) * 0.12;
        }
        if (ud.flares) {
          for (const fm of ud.flares) {
            const a = fm.userData.baseAngle + this.animTime * (ud.ascended ? 3.2 : 2.2);
            const r = fm.userData.baseRad * pulse;
            const wave = Math.sin(this.animTime * 11.0 + fm.userData.phase);
            fm.position.set(Math.cos(a) * r, 0.68 + (wave * 0.5 + 0.5) * 0.52, Math.sin(a) * r);
            fm.scale.set(0.9 + wave * 0.15, (0.85 + wave * 0.30) * fade, 0.9 + wave * 0.15);
          }
        }
      }
    }

    // (Articulated wings & P3 8 floating Imperial blades are animated above via animateGodHaloAndExtras.)

    // 3D Bow string pull-back, arrow draw & luminous charge tip glow!
    if (this.weaponMesh?.userData?.isBow) {
      const ud = this.weaponMesh.userData;
      const ch = this.bowCharging ? this.bowCharge : 0;
      const pullDist = ch * 0.28;
      if (ud.bowArrow) {
        ud.bowArrow.visible = this.slotCooldowns[this.activeSlot] <= 0.08 || this.bowCharging;
        ud.bowArrow.position.z = -pullDist;
      }
      if (ud.bowStringTop && ud.bowStringBot) {
        ud.bowStringTop.position.z = -0.02 - pullDist * 0.5;
        ud.bowStringBot.position.z = -0.02 - pullDist * 0.5;
        ud.bowStringTop.rotation.x = pullDist * 1.15;
        ud.bowStringBot.rotation.x = -pullDist * 1.15;
      }
      if (ud.bowTipGlow && ud.bowTipGlowMat) {
        ud.bowTipGlow.visible = ch > 0.05;
        if (ch > 0.05) {
          const full = ch >= 0.72;
          const gScale = full ? 1.35 + Math.sin(this.animTime * 18) * 0.24 : 0.55 + ch * 0.75;
          ud.bowTipGlow.scale.setScalar(gScale);
          ud.bowTipGlow.position.z = 0.62 - pullDist;
          ud.bowTipGlowMat.color.setHex(full ? (ud.bowFullChargeColor ?? 0xffe485) : (ud.bowChargeColor ?? 0xff70a6));
          ud.bowTipGlowMat.opacity = full ? 0.96 : 0.45 + ch * 0.4;
        }
      }
    }

    // Overhead electric paralysis emblem (⚡) when Rooted/Paralyzed by Celestial Bloom electric towers or shock!
    if (this.model.paralysisIcon) {
      const isParalyzed = this.rootTimer > 0;
      this.model.paralysisIcon.visible = isParalyzed;
      if (isParalyzed) {
        this.model.paralysisIcon.position.y = 3.06 + Math.sin(this.animTime * 13.0) * 0.12;
        this.model.paralysisIcon.rotation.y += dt * 4.2;
        const pSc = 1.15 + Math.sin(this.animTime * 16.0) * 0.14;
        this.model.paralysisIcon.scale.setScalar(pSc);
      }
    }

    // Ability-ready glowing aura at feet (also glows rapidly while Aurelius Furia Dual is active!)
    const ready = this.isAbilityReady();
    const dualActive = this.dualWieldTimer > 0;
    this.model.auraRing.visible = ready || dualActive;
    if (dualActive) {
      this.model.auraRing.rotation.z += dt * 4.4;
      const pulse = 1.15 + Math.sin(this.animTime * 11.0) * 0.14;
      this.model.auraRing.scale.setScalar(pulse);
    } else if (ready) {
      this.model.auraRing.rotation.z += dt * 1.8;
      const pulse = 0.95 + Math.sin(this.animTime * 5.0) * 0.1;
      this.model.auraRing.scale.setScalar(pulse);
    }

    // Unified 3D elemental status overlays
    updateStatusVfxRig(this.statusRig, this, dt, this.animTime);
  }
}
