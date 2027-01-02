// Mythic Companion Pet entity: follows the God in the Lobby & dungeon runs, performs slow balanced
// support attacks, uses Option B tactical HP (3-5 hits) -> unique resting form until next room,
// and triggers its Lv.5 Mystical Sacred Tree Awakening ability upon entering Rest Mode!

import * as THREE from 'three';
import { PETS_DATA, getPetStatsAtLevel } from '../data/pets.js';
import { getPetSkinById } from '../data/skins.js';
import { GAME_STATES } from '../core/constants.js';
import { createPetModel, setHitFlash } from './models.js';
import { animatePetSkinExtras } from './petSkinModels.js';
import { getPetEclipseFloorMandalaTexture } from '../core/textures.js';
import { dist2D, angleBetween, angleDiff } from '../core/math.js';
import { isSharedResource, PRIM } from '../core/geometry.js';

export class PetCompanion {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.scene.add(this.group);

    this.active = false;
    this.petId = null;
    this.petSkinId = null;
    this.petSkinDef = null;
    this.level = 1;
    this.treeAwakened = false;
    this.def = null;
    this.stats = null;
    this.model = null;
    this._activeVfxBursts = [];

    this.x = 0;
    this.z = 0;
    this.radius = 0.44;
    this.facingAngle = 0;
    this.animTime = 0;

    // Option B Tactical HP & Rest Mode
    this.maxHp = 3;
    this.hp = 3;
    this.resting = false;
    this.invulnTimer = 0;
    this.hitFlashTimer = 0;

    // Slow tactical attack & passive cooldowns
    this.attackCooldown = 1.6;
    this.blockCooldown = 0;
    this.shieldAuraCooldown = 2.4;
    this.shieldAuraVisualTimer = 0;
    this.lungeState = null; // For Cerberito's melee lunge
    this.attackAnimTimer = 0;
    this.inspectAnimTimer = 0;
    this.inspectAnimDuration = 0.85;
  }

  triggerInspectAnimation(duration = 0.85) {
    this.inspectAnimDuration = duration;
    this.inspectAnimTimer = duration;
  }

  updateIdleInspect(dt) {
    if (!this.active || !this.model || this.resting) return;
    this.animTime += dt;
    const t = this.animTime;
    let hopY = 0;
    let spinY = 0;
    let excited = false;
    if (this.inspectAnimTimer > 0) {
      this.inspectAnimTimer = Math.max(0, this.inspectAnimTimer - dt);
      const u = 1 - this.inspectAnimTimer / Math.max(0.01, this.inspectAnimDuration);
      hopY = Math.sin(u * Math.PI) * 0.56;
      spinY = Math.sin(u * Math.PI * 2) * 0.65;
      excited = true;
    }
    const baseBob = this.stats?.flying ? 0.28 + Math.sin(t * 4.2) * 0.11 : Math.sin(t * 3.0) * 0.04;
    this.model.bodyGroup.position.set(0, baseBob + hopY, 0);
    // Face slightly toward the camera (south-front) during close-up showcase!
    this.model.activeGroup.rotation.y = 0.18 + spinY;
    if (this.model.wingL && this.model.wingR) {
      const flap = Math.sin(t * (excited ? 20 : this.petId === 'pyrophoenix' ? 12.5 : 8.5)) * (excited ? 0.72 : 0.52);
      this.model.wingL.rotation.z = flap;
      this.model.wingR.rotation.z = -flap;
    }
    if (this.model.tailPivot) {
      this.model.tailPivot.rotation.y = Math.sin(t * (excited ? 22 : 7.0)) * (excited ? 0.85 : 0.55);
    }
    if (this.model.antennaL && this.model.antennaR) {
      const aFreq = excited ? 18 : 5.2;
      this.model.antennaL.rotation.x = Math.sin(t * aFreq) * (excited ? 0.34 : 0.16);
      this.model.antennaL.rotation.z = Math.cos(t * (aFreq * 0.78)) * 0.14;
      this.model.antennaR.rotation.x = Math.cos(t * (aFreq * 0.92) + 0.8) * (excited ? 0.34 : 0.16);
      this.model.antennaR.rotation.z = -Math.sin(t * (aFreq * 0.72) + 0.5) * 0.14;
    }
    if (this.model.legSetA && this.model.legSetB) {
      const lWave = excited ? Math.sin(t * 24) * 0.36 : Math.sin(t * 4.4) * 0.10;
      this.model.legSetA.rotation.x = lWave * 0.55;
      this.model.legSetA.position.y = Math.max(0, lWave) * 0.14;
      this.model.legSetB.rotation.x = -lWave * 0.55;
      this.model.legSetB.position.y = Math.max(0, -lWave) * 0.14;
    }
    animatePetSkinExtras(this.model, dt, t, { excited, resting: false });
  }

  isActive() {
    return this.active && Boolean(this.petId);
  }

  isTargetable() {
    return this.active && !this.resting && this.hp > 0;
  }

  _clearVfxBursts() {
    for (const b of this._activeVfxBursts) {
      this.scene.remove(b.group);
      b.group.traverse((obj) => {
        if (obj.isMesh) {
          if (obj.geometry && !isSharedResource(obj.geometry)) obj.geometry.dispose?.();
          if (obj.material && !isSharedResource(obj.material)) obj.material.dispose?.();
        }
      });
    }
    this._activeVfxBursts.length = 0;
  }

  _spawnSkinMandalaBurst(x, z, radius, style, duration = 0.95, { spikeHex = 0xc084fc, domeHex = 0, spikeCount = 8 } = {}) {
    const g = new THREE.Group();
    g.position.set(x, 0.08, z);

    const floorMat = new THREE.MeshBasicMaterial({
      map: getPetEclipseFloorMandalaTexture(style),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.15, radius * 2.15), floorMat);
    floor.rotation.x = -Math.PI / 2;
    g.add(floor);

    let dome = null;
    let domeMat = null;
    if (domeHex) {
      domeMat = new THREE.MeshBasicMaterial({
        color: domeHex,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      dome = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.48, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), domeMat);
      g.add(dome);
    }

    const spikes = [];
    const spikeMat = new THREE.MeshBasicMaterial({
      color: spikeHex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    for (let i = 0; i < spikeCount; i++) {
      const a = (i / spikeCount) * Math.PI * 2;
      const dist = radius * (i % 2 === 0 ? 0.62 : 0.44);
      const sp = new THREE.Mesh(PRIM.octa(), spikeMat);
      sp.position.set(Math.cos(a) * dist, 0.32, Math.sin(a) * dist);
      sp.rotation.set((i % 2 === 0 ? 0.25 : -0.18), a, (i % 2 === 0 ? 0.2 : -0.2));
      sp.scale.set(0.18, 0.52, 0.18);
      g.add(sp);
      spikes.push(sp);
    }

    this.scene.add(g);
    this._activeVfxBursts.push({ group: g, floor, floorMat, dome, domeMat, spikes, spikeMat, age: 0, duration });
  }

  _updateVfxBursts(dt) {
    for (let i = this._activeVfxBursts.length - 1; i >= 0; i--) {
      const b = this._activeVfxBursts[i];
      b.age += dt;
      const u = Math.min(1, b.age / Math.max(0.05, b.duration));
      const fade = u < 0.22 ? u / 0.22 : Math.max(0, 1 - (u - 0.22) / 0.78);
      const sc = 0.68 + Math.sin(Math.min(1, u * 1.45) * Math.PI * 0.5) * 0.42;
      b.floor.scale.setScalar(sc);
      b.floor.rotation.z += dt * 1.65;
      b.floorMat.opacity = 0.92 * fade;
      if (b.dome && b.domeMat) {
        b.dome.scale.setScalar(0.72 + u * 0.65);
        b.dome.rotation.y += dt * 2.0;
        b.domeMat.opacity = 0.36 * fade;
      }
      b.spikeMat.opacity = 0.92 * fade;
      for (let j = 0; j < b.spikes.length; j++) {
        const sp = b.spikes[j];
        sp.position.y = 0.28 + Math.sin(u * Math.PI) * 0.38;
        sp.rotation.y += dt * 3.0;
      }
      if (u >= 1) {
        this.scene.remove(b.group);
        b.group.traverse((obj) => {
          if (obj.isMesh) {
            if (obj.geometry && !isSharedResource(obj.geometry)) obj.geometry.dispose?.();
            if (obj.material && !isSharedResource(obj.material)) obj.material.dispose?.();
          }
        });
        this._activeVfxBursts.splice(i, 1);
      }
    }
  }

  clear() {
    this.active = false;
    this.petId = null;
    this.petSkinId = null;
    this.petSkinDef = null;
    this.def = null;
    this.stats = null;
    this.resting = false;
    this.lungeState = null;
    this.group.visible = false;
    this._clearVfxBursts();
    this._disposeModel();
  }

  _disposeModel() {
    if (!this.model) return;
    const root = this.model.root;
    this.group.remove(root);
    root.traverse((obj) => {
      if (obj.isMesh && !obj.userData?.isOutline) {
        if (obj.geometry && !isSharedResource(obj.geometry)) obj.geometry.dispose?.();
        if (obj.material && !Array.isArray(obj.material) && !isSharedResource(obj.material)) {
          obj.material.dispose?.();
        }
      }
    });
    this.model = null;
  }

  initForCompanion(petId, level = 1, treeAwakened = false, startX = 0, startZ = 0, petSkinId = null) {
    if (!petId || !PETS_DATA[petId]) {
      this.clear();
      return;
    }

    this._disposeModel();
    this._clearVfxBursts();
    this.active = true;
    this.petId = petId;
    this.petSkinId = petSkinId || null;
    this.petSkinDef = petSkinId ? getPetSkinById(petSkinId) : null;
    this.level = level;
    this.treeAwakened = Boolean(treeAwakened);
    this.def = PETS_DATA[petId];
    this.stats = getPetStatsAtLevel(petId, level, this.treeAwakened);

    this.maxHp = this.stats.hp;
    this.hp = this.maxHp;
    this.resting = false;
    this.invulnTimer = 0;
    this.hitFlashTimer = 0;
    this.attackCooldown = Math.min(2.0, this.stats.cooldown * 0.45);
    this.blockCooldown = 0;
    this.shieldAuraCooldown = 2.4;
    this.shieldAuraVisualTimer = 0;
    this.lungeState = null;
    this.attackAnimTimer = 0;
    this.animTime = 0;

    this.x = startX - 1.35;
    this.z = startZ + 0.85;
    this.facingAngle = 0;

    this.model = createPetModel(petId, level, this.treeAwakened, this.petSkinId);
    this.group.add(this.model.root);
    this.group.position.set(this.x, 0, this.z);
    this.group.visible = true;
    this._syncHpBar();
  }

  /**
   * Called on entering any new dungeon room, floor, or returning to Lobby:
   * wakes up a resting pet at full HP beside the God!
   */
  onRoomEnter(playerX, playerZ, arena = null, game = null) {
    if (!this.active || !this.model) return;
    const wasResting = this.resting;
    this.resting = false;
    this.hp = this.maxHp;
    this.invulnTimer = 0.5;
    this.lungeState = null;
    this.attackCooldown = Math.min(this.stats.cooldown * 0.5, 2.2);

    this.model.activeGroup.visible = true;
    this.model.restGroup.visible = false;
    this._syncHpBar();

    this.x = playerX - 1.35;
    this.z = playerZ + 0.85;
    if (arena && arena.resolveEntityCollision) {
      arena.resolveEntityCollision(this, this.radius);
    }
    this.group.position.set(this.x, 0, this.z);
    this.group.visible = true;

    if (wasResting && game) {
      game.combat.spawnShockwave(this.x, this.z, 2.0, this.stats.hex, 0.34);
      game.combat.spawnParticles(this.x, 0.8, this.z, this.stats.hex, 12, 4.6, 0.9);
      game.spawnFloatingText(this.x, 1.9, this.z, `${this.def.icon} ¡DESPIERTO!`, 'heal');
    }
  }

  _syncHpBar() {
    if (!this.model?.hpFill) return;
    const ratio = Math.max(0.001, this.hp / Math.max(1, this.maxHp));
    this.model.hpFill.scale.x = ratio;
    this.model.hpFill.position.x = -(1 - ratio) * 0.39;
    this.model.hpFill.material.color.setHex(
      ratio > 0.55 ? 0x52f29b : ratio > 0.25 ? 0xffd15c : 0xff5a5f
    );
  }

  /**
   * Option B Tactical Damage: takes 1 discrete hit (invulnerable in Lobby!).
   * Dropping to 0 HP transforms the pet into its unique Resting Form until the next room,
   * and triggers its Lv.5 Mystical Sacred Tree Awakening ability if unlocked!
   */
  takeHit(game, hits = 1) {
    if (!this.isTargetable() || this.invulnTimer > 0) return false;
    if (game && game.state === GAME_STATES.LOBBY) return false; // Safe inside Pantheon Lobby

    this.hp = Math.max(0, this.hp - hits);
    this.invulnTimer = 0.72;
    this.hitFlashTimer = 0.14;
    if (this.model?.bodyGroup) setHitFlash(this.model.bodyGroup, true);
    this._syncHpBar();

    if (game) {
      game.sound.playHit();
      game.combat.spawnParticles(this.x, 0.7, this.z, this.stats.hex, 8, 4.2, 0.8);
    }

    if (this.hp <= 0) {
      this._enterRestMode(game);
    }
    return true;
  }

  _enterRestMode(game) {
    this.resting = true;
    this.lungeState = null;
    if (this.model) {
      this.model.activeGroup.visible = false;
      this.model.restGroup.visible = true;
      this.model.hpBg.visible = false;
      setHitFlash(this.model.bodyGroup, false);
    }

    if (game) {
      const skinFx = this.petSkinDef?.vfx;
      const fxPrimary = skinFx?.primaryHex || this.stats.hex;
      const restLabel = this.petSkinDef?.restFormName || this.def.restFormName;
      game.combat.spawnShockwave(this.x, this.z, 2.2, fxPrimary, 0.36);
      game.combat.spawnParticles(this.x, 0.6, this.z, skinFx?.secondaryHex || fxPrimary, 14, 5.2, 0.95);
      game.spawnFloatingText(
        this.x,
        1.95,
        this.z,
        `${this.def.restIcon} ${restLabel.toUpperCase()}`,
        'info'
      );
      if (this.treeAwakened) {
        this._triggerTreeRestAbility(game);
      }
    }
  }

  /**
   * Lv.5 Mystical Sacred Tree Awakening — triggers an impactful signature ability the instant the pet rests!
   */
  _triggerTreeRestAbility(game) {
    const player = game.player;
    const arena = game.getActiveArena ? game.getActiveArena() : game.dungeon;
    const targets = game.combat._getAllLivingTargets();

    if (this.petId === 'pyrophoenix') {
      // 🔥 Eclosión Fénix: giant fiery explosion around the Phoenix Egg!
      game.sound.playExplosion(true);
      game.addShake(0.42);
      game.combat.explodeArea({
        x: this.x,
        z: this.z,
        radius: 4.2,
        damage: 58,
        stunDuration: 0.45,
        knockback: 3.5,
        color: 0xff7b29,
        destroyCrates: true,
        ascendedFx: true,
        applyBurnDuration: 3.5,
        critChance: 0.25,
        critMult: 1.75,
      });
      game.spawnFloatingText(this.x, 2.55, this.z, '🥚🔥 ¡ECLOSIÓN FÉNIX!', 'crit');
    } else if (this.petId === 'aureowl') {
      // 🦉 Lluvia de Sabiduría: +35 Mana, +2 Shock pulse, vacuum ALL Gold & Mana pickups in the room!
      game.sound.playDivineForgeBolt(false);
      game.combat.spawnShockwave(this.x, this.z, 4.8, 0x4cc9f0, 0.48);
      game.combat.spawnParticles(this.x, 1.0, this.z, 0x63e6be, 24, 6.8, 1.15);
      if (player && player.alive) {
        player.addMana(35);
      }
      for (const t of targets) {
        if (!t.alive) continue;
        if (dist2D(this.x, this.z, t.x, t.z) <= 4.8 + t.radius) {
          game.combat.damageTarget(t, 26, 0.15, 1.6, null, 1.0, false);
          if (t.alive && t.applyShock) t.applyShock(2, {}, game);
        }
      }
      // Pull every Gold & Mana pickup in the room straight to the God!
      const pickups = game.combat.pickupPool.active;
      for (let i = 0; i < pickups.length; i++) {
        const pk = pickups[i];
        if (pk.kind === 'gold' || pk.kind === 'mana') {
          pk.x = player.x + (Math.random() - 0.5) * 0.4;
          pk.z = player.z + (Math.random() - 0.5) * 0.4;
        }
      }
      game.spawnFloatingText(this.x, 2.55, this.z, '🦉✨ ¡LLUVIA DE SABIDURÍA! +35✦', 'mana');
    } else if (this.petId === 'chelonio') {
      // 🐢 Égida Glacial (or Q1 Égida del Eclipse!): nova + strong knockback + +2 Frost + restores +1 Shield!
      const isQ1 = this.petSkinId === 'pet_chelonio_eclipse_solar';
      if (isQ1) {
        game.sound.playPetEclipseAegis?.(true);
        game.addShake(0.38);
        game.combat.spawnShockwave(this.x, this.z, 4.7, 0xc084fc, 0.52);
        game.combat.spawnShockwave(this.x, this.z, 3.6, 0xf5c451, 0.42);
        game.combat.spawnParticles(this.x, 0.9, this.z, 0xc084fc, 22, 6.8, 1.18);
        game.combat.spawnParticles(this.x, 0.95, this.z, 0xffd166, 18, 6.2, 1.1);
        this._spawnSkinMandalaBurst(this.x, this.z, 4.5, 'chelonio_eclipse_solar', 1.15, {
          spikeHex: 0xc084fc,
          domeHex: 0xa855f7,
          spikeCount: 10,
        });
      } else {
        game.sound.playFreeze();
        game.addShake(0.32);
        game.combat.spawnShockwave(this.x, this.z, 4.5, 0x7ef5ff, 0.46);
        game.combat.spawnParticles(this.x, 0.9, this.z, 0xb8f8ff, 24, 6.6, 1.15);
      }
      if (player && player.alive) {
        player.healShield(1);
      }
      for (const t of targets) {
        if (!t.alive) continue;
        const d = dist2D(this.x, this.z, t.x, t.z);
        if (d <= 4.5 + t.radius) {
          game.combat.damageTarget(t, 36, 0.15, 1.6, null, 1.0, false);
          if (t.alive && t.applyFrost) t.applyFrost(2, {}, game);
          if (t.alive && !t.isBoss && t.applyKnockback) {
            t.applyKnockback(t.x - this.x, t.z - this.z, 4.2, arena, game);
          }
        }
      }
      game.spawnFloatingText(
        this.x,
        2.55,
        this.z,
        isQ1 ? '🌑🛡️ ¡ÉGIDA DEL ECLIPSE! +1 ESCUDO' : '🛡️❄️ ¡ÉGIDA GLACIAL! +1 ESCUDO',
        'shield'
      );
    } else if (this.petId === 'bichito') {
      // 🪲 Floración Iridiscente: prismatic pollen explosion (slow + poison) & restores +1 HP and +2 Shield to the God + Pink Shield Aura!
      this.shieldAuraVisualTimer = Math.max(this.shieldAuraVisualTimer, 3.0);
      game.sound.playHeal();
      game.addShake(0.34);
      game.combat.spawnShockwave(this.x, this.z, 4.6, 0xff70a6, 0.48);
      game.combat.spawnShockwave(this.x, this.z, 3.2, 0xf5c85b, 0.36);
      game.combat.spawnParticles(this.x, 0.85, this.z, 0xc83e83, 18, 6.2, 1.05);
      game.combat.spawnParticles(this.x, 0.95, this.z, 0xf8e27a, 14, 5.6, 0.95);
      if (player && player.alive) {
        player.healHp(1);
        player.healShield(2);
        game.combat.spawnShockwave(player.x, player.z, 2.2, 0xff6eb8, 0.36);
      }
      for (const t of targets) {
        if (!t.alive) continue;
        if (dist2D(this.x, this.z, t.x, t.z) <= 4.6 + t.radius) {
          game.combat.damageTarget(t, 44, 0.2, 1.75, null, 1.0, false);
          if (t.alive) {
            if (t.applySlow) t.applySlow(2.6);
            if (t.applyPoison) t.applyPoison(4.2, game);
          }
        }
      }
      game.spawnFloatingText(this.x, 2.55, this.z, '🪲🌸 ¡FLORACIÓN IRIDISCENTE! +1♥ +2🛡️', 'heal');
    } else {
      // 🐺 Aullido del Inframundo (or C1 Aullido Crepuscular / C2 Aullido de Rubí Imperial!): AoE stun + knockback + haste!
      const isC1 = this.petSkinId === 'pet_cerberito_eclipse_twilight';
      const isC2 = this.petSkinId === 'pet_cerberito_porcelain_ruby';
      if (isC2) {
        game.sound.playPetRubyHowl?.(true);
        game.addShake(0.42);
        game.combat.spawnShockwave(this.x, this.z, 4.7, 0xff3b62, 0.52);
        game.combat.spawnShockwave(this.x, this.z, 3.5, 0xefb842, 0.42);
        game.combat.spawnParticles(this.x, 0.95, this.z, 0xff4d6d, 24, 7.2, 1.2);
        game.combat.spawnParticles(this.x, 0.95, this.z, 0xffe899, 18, 6.4, 1.1);
        this._spawnSkinMandalaBurst(this.x, this.z, 4.5, 'cerberito_porcelain_ruby', 1.15, {
          spikeHex: 0xff3b62,
          domeHex: 0,
          spikeCount: 10,
        });
      } else if (isC1) {
        game.sound.playPetTwilightHowl?.(true);
        game.addShake(0.40);
        game.combat.spawnShockwave(this.x, this.z, 4.6, 0xc084fc, 0.50);
        game.combat.spawnShockwave(this.x, this.z, 3.4, 0xf5c451, 0.40);
        game.combat.spawnParticles(this.x, 0.95, this.z, 0xe879f9, 22, 7.0, 1.18);
        game.combat.spawnParticles(this.x, 0.95, this.z, 0xffd166, 16, 6.2, 1.05);
        this._spawnSkinMandalaBurst(this.x, this.z, 4.5, 'cerberito_eclipse_twilight', 1.15, {
          spikeHex: 0xe879f9,
          domeHex: 0,
          spikeCount: 8,
        });
      } else {
        game.sound.playAbilityCast();
        game.addShake(0.38);
        game.combat.spawnShockwave(this.x, this.z, 4.5, 0xc77dff, 0.46);
        game.combat.spawnParticles(this.x, 0.9, this.z, 0xff5a7a, 24, 7.0, 1.15);
      }
      if (player && player.alive) {
        player.petHasteTimer = Math.max(player.petHasteTimer || 0, 3.5);
      }
      for (const t of targets) {
        if (!t.alive) continue;
        const d = dist2D(this.x, this.z, t.x, t.z);
        if (d <= 4.5 + t.radius) {
          game.combat.damageTarget(t, 46, 0.2, 1.7, null, 1.0, false);
          if (t.alive) {
            t.stunTimer = Math.max(t.stunTimer || 0, 1.5);
            if (!t.isBoss && t.applyKnockback) {
              t.applyKnockback(t.x - this.x, t.z - this.z, 3.8, arena, game);
            }
          }
        }
      }
      game.spawnFloatingText(
        this.x,
        2.55,
        this.z,
        isC2
          ? '👑💎 ¡AULLIDO DE RUBÍ IMPERIAL!'
          : isC1
          ? '🌑🐺 ¡AULLIDO CREPUSCULAR!'
          : '🐺⚡ ¡AULLIDO DEL INFRAMUNDO!',
        'crit'
      );
    }
  }

  _updateBichitoShieldAura(dt, t) {
    const aura = this.model?.shieldAura;
    if (!aura) return;
    if (this.shieldAuraVisualTimer > 0) {
      this.shieldAuraVisualTimer = Math.max(0, this.shieldAuraVisualTimer - dt);
      aura.visible = true;
      const fade = Math.min(1, this.shieldAuraVisualTimer / 0.45);
      const pulse = 1.0 + Math.sin(t * 7.5) * 0.06;
      const ud = aura.userData || {};
      if (ud.dome) {
        ud.dome.rotation.y += dt * 1.4;
        ud.dome.scale.setScalar(pulse);
      }
      if (ud.domeMat) ud.domeMat.opacity = 0.28 * fade;
      if (ud.domeWire) {
        ud.domeWire.rotation.y -= dt * 2.1;
        ud.domeWire.rotation.x += dt * 0.8;
        ud.domeWire.scale.setScalar(pulse * 1.02);
      }
      if (ud.wireMat) ud.wireMat.opacity = 0.58 * fade;
      if (ud.floorRing) {
        ud.floorRing.rotation.z += dt * 2.2;
        ud.floorRing.scale.setScalar(0.96 + Math.sin(t * 6.0) * 0.07);
      }
      if (ud.ringMat) ud.ringMat.opacity = 0.88 * fade;
      if (ud.petalRing) ud.petalRing.rotation.y += dt * 3.4;
      if (ud.petalMat) ud.petalMat.opacity = 0.90 * fade;
    } else {
      aura.visible = false;
    }
  }

  update(dt, player, arena, targets, game) {
    if (!this.active || !this.model || !player) return;

    this.animTime += dt;
    const t = this.animTime;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.blockCooldown > 0) this.blockCooldown = Math.max(0, this.blockCooldown - dt);
    if (this.shieldAuraCooldown > 0) this.shieldAuraCooldown = Math.max(0, this.shieldAuraCooldown - dt);
    if (this.attackAnimTimer > 0) this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      if (this.hitFlashTimer <= 0 && this.model.bodyGroup) {
        setHitFlash(this.model.bodyGroup, false);
      }
    }

    // Update Bichito's glowing pink shield aura & any active Season I Pet Skin mandala bursts
    this._updateBichitoShieldAura(dt, t);
    this._updateVfxBursts(dt);

    // Resting state: stays safely in its unique Resting Form until next room!
    if (this.resting) {
      this.model.activeGroup.visible = false;
      this.model.restGroup.visible = true;
      this.model.hpBg.visible = false;
      const pulse = 1.0 + Math.sin(t * 3.4) * 0.055;
      this.model.restGroup.scale.set(pulse, 1.0 + Math.cos(t * 3.4) * 0.04, pulse);
      if (this.model.restGroup.userData.restRing) {
        this.model.restGroup.userData.restRing.rotation.z = t * 0.7;
      }
      animatePetSkinExtras(this.model, dt, t, { excited: false, resting: true });
      this.group.position.set(this.x, 0, this.z);
      return;
    }

    const inLobby = game.state === GAME_STATES.LOBBY;

    // Show compact HP bar only during dungeon runs (and billboard it to camera)
    this.model.hpBg.visible = !inLobby && player.alive;
    if (this.model.hpBg.visible && game.camera) {
      this.model.hpBg.lookAt(game.camera.position);
    }

    // Passive 1: Aureobúho auto-collects nearby Gold & Mana pickups!
    if (this.petId === 'aureowl' && !inLobby && player.alive && this.stats.pickupRadius > 0) {
      const pickups = game.combat.pickupPool.active;
      const pullR = this.stats.pickupRadius;
      for (let i = 0; i < pickups.length; i++) {
        const pk = pickups[i];
        if (pk.kind !== 'gold' && pk.kind !== 'mana') continue;
        const dPet = dist2D(this.x, this.z, pk.x, pk.z);
        const dPlayer = dist2D(player.x, player.z, pk.x, pk.z);
        if (dPet <= pullR || dPlayer <= pullR) {
          const ang = angleBetween(pk.x, pk.z, player.x, player.z);
          pk.x += Math.cos(ang) * 14.5 * dt;
          pk.z += Math.sin(ang) * 14.5 * dt;
        }
      }
    }

    // Passive 2: Quelonio periodically intercepts & destroys 1 incoming enemy projectile!
    if (this.petId === 'chelonio' && !inLobby && this.blockCooldown <= 0) {
      const projs = game.combat.projectilePool.active;
      for (let i = projs.length - 1; i >= 0; i--) {
        const pr = projs[i];
        if (pr.fromPlayer) continue;
        if (dist2D(this.x, this.z, pr.x, pr.z) <= 1.55 + (pr.radius || 0.2)) {
          this.blockCooldown = this.stats.blockCooldown;
          const isQ1 = this.petSkinId === 'pet_chelonio_eclipse_solar';
          if (isQ1) game.sound.playPetEclipseAegis?.(false);
          else game.sound.playShieldRegen();
          game.combat.spawnShockwave(this.x, this.z, 1.75, isQ1 ? 0xc084fc : 0x7ef5ff, 0.28);
          game.combat.spawnParticles(pr.x, 0.7, pr.z, isQ1 ? 0xf5c451 : 0xb8f8ff, 10, 4.8, 0.85);
          game.spawnFloatingText(this.x, 1.85, this.z, isQ1 ? '🌑🛡️ ¡ÉGIDA!' : '🛡️ ¡BLOQUEO!', 'shield');
          game.combat.projectilePool.releaseAt(i);
          break;
        }
      }
    }

    // Passive 3: Bichito periodically activates his Glowing Pink Shield Aura (+1 Shield & +Mana to the God)!
    if (
      this.petId === 'bichito' &&
      !inLobby &&
      player.alive &&
      this.shieldAuraCooldown <= 0 &&
      this.stats.shieldCooldown > 0
    ) {
      const needsShield = player.shield < player.maxShield;
      const needsMana = player.mana < player.maxMana;
      const inCombat = Boolean(targets && targets.some((e) => e && e.alive && !e.isTrainingDummy));
      if (needsShield || needsMana || inCombat) {
        this.shieldAuraCooldown = this.stats.shieldCooldown;
        this.shieldAuraVisualTimer = 2.6;
        const manaAmt = this.stats.shieldMana || 6;
        if (needsShield) player.healShield(1);
        player.addMana(manaAmt);
        game.sound.playShieldRegen?.();
        game.combat.spawnShockwave(this.x, this.z, 2.4, 0xff6eb8, 0.38);
        game.combat.spawnParticles(this.x, 0.65, this.z, 0xff8cc8, 12, 4.4, 0.9);
        game.combat.spawnShockwave(player.x, player.z, 1.9, 0xff6eb8, 0.32);
        game.combat.spawnParticles(player.x, 1.0, player.z, 0xff8cc8, 8, 3.8, 0.8);
        game.spawnFloatingText(
          this.x,
          1.95,
          this.z,
          needsShield ? `🪲🛡️ +1 ESCUDO · +${manaAmt}✦` : `🪲🌸 +${manaAmt}✦`,
          needsShield ? 'shield' : 'mana'
        );
      }
    }

    // Check enemy contact hit in dungeon (so melee enemies can challenge Option B HP cleanly)
    if (!inLobby && this.invulnTimer <= 0 && targets && targets.length > 0) {
      for (const e of targets) {
        if (!e.alive || e.isTrainingDummy) continue;
        if (dist2D(this.x, this.z, e.x, e.z) <= this.radius + (e.radius || 0.55) * 0.85) {
          if (this.takeHit(game, 1)) break;
        }
      }
      if (this.resting) return;
    }

    // Pick valid nearest target (strictly respecting Lobby Training Dummy proximity!)
    let bestTarget = null;
    let bestDist = this.stats.range;
    if (targets && targets.length > 0) {
      for (const trg of targets) {
        if (!trg || !trg.alive) continue;
        if (trg.isTrainingDummy) {
          const eng = trg.engageRadius || 5.6;
          if (dist2D(player.x, player.z, trg.x, trg.z) > eng) continue;
        }
        const d = dist2D(this.x, this.z, trg.x, trg.z);
        if (d <= bestDist) {
          bestDist = d;
          bestTarget = trg;
        }
      }
    }

    // Movement: either executing Cerberito's quick lunge OR smoothly following beside the God!
    let moved = false;
    if (this.lungeState) {
      const ls = this.lungeState;
      ls.timer += dt;
      const dx = ls.tx - this.x;
      const dz = ls.tz - this.z;
      const d = Math.hypot(dx, dz);
      const lungeSpd = 15.5;
      if (d > 0.75 && ls.timer < 0.45) {
        this.x += (dx / d) * lungeSpd * dt;
        this.z += (dz / d) * lungeSpd * dt;
        this.facingAngle = Math.atan2(dz, dx);
        moved = true;
      } else {
        // Strike target on arrival!
        const trg = ls.target;
        if (trg && trg.alive && dist2D(this.x, this.z, trg.x, trg.z) <= 1.85 + (trg.radius || 0.5)) {
          const isC1 = this.petSkinId === 'pet_cerberito_eclipse_twilight';
          const isC2 = this.petSkinId === 'pet_cerberito_porcelain_ruby';
          if (isC2) game.sound.playPetRubyHowl?.(false);
          else if (isC1) game.sound.playPetTwilightHowl?.(false);
          else game.sound.playMelee();
          game.combat.damageTarget(trg, this.stats.damage, 0.14, 1.65, null, 1.0, false);
          const hitCol = isC2 ? 0xff3b62 : isC1 ? 0xc084fc : this.stats.hex;
          const sparkCol = isC2 ? 0xefb842 : isC1 ? 0xf5c451 : this.stats.hex;
          game.combat.spawnShockwave(trg.x, trg.z, isC1 || isC2 ? 1.85 : 1.5, hitCol, 0.28);
          game.combat.spawnParticles(trg.x, 0.8, trg.z, sparkCol, isC1 || isC2 ? 12 : 8, 5.0, 0.9);
          if (isC2) {
            this._spawnSkinMandalaBurst(trg.x, trg.z, 1.45, 'cerberito_porcelain_ruby', 0.52, {
              spikeHex: 0xff4d6d,
              spikeCount: 5,
            });
          } else if (isC1) {
            this._spawnSkinMandalaBurst(trg.x, trg.z, 1.45, 'cerberito_eclipse_twilight', 0.52, {
              spikeHex: 0xe879f9,
              spikeCount: 5,
            });
          }
          if (trg.alive) {
            if (!trg.isBoss && trg.applyKnockback) {
              trg.applyKnockback(trg.x - this.x, trg.z - this.z, this.stats.knockback, arena, game);
            }
            if (this.stats.appliesElement) {
              trg.stunTimer = Math.max(trg.stunTimer || 0, 0.65);
              if (trg.applyPoison) trg.applyPoison(3.0, game);
            }
          }
        }
        this.lungeState = null;
        this.attackAnimTimer = 0.24;
      }
    } else {
      // Smooth companion orbit offset behind/beside the God
      const sideAng = (player.facingAngle || 0) + Math.PI * 0.76;
      const desiredX = player.x + Math.cos(sideAng) * 1.68;
      const desiredZ = player.z + Math.sin(sideAng) * 1.68;
      const dFollow = dist2D(this.x, this.z, desiredX, desiredZ);

      if (dFollow > 0.35) {
        const followSpd = Math.min(13.5, Math.max(5.2, dFollow * 4.4));
        const ang = angleBetween(this.x, this.z, desiredX, desiredZ);
        this.x += Math.cos(ang) * Math.min(dFollow, followSpd * dt);
        this.z += Math.sin(ang) * Math.min(dFollow, followSpd * dt);
        const diff = angleDiff(this.facingAngle, bestTarget ? angleBetween(this.x, this.z, bestTarget.x, bestTarget.z) : ang);
        this.facingAngle += diff * Math.min(1, dt * 10);
        moved = true;
      } else if (bestTarget) {
        const ang = angleBetween(this.x, this.z, bestTarget.x, bestTarget.z);
        this.facingAngle += angleDiff(this.facingAngle, ang) * Math.min(1, dt * 10);
      }

      // Snap closer if somehow separated across a teleport/bridge
      if (dist2D(this.x, this.z, player.x, player.z) > 10.5) {
        this.x = desiredX;
        this.z = desiredZ;
      }
    }

    if (arena && arena.resolveEntityCollision) {
      arena.resolveEntityCollision(this, this.radius);
    }

    // Slow Balanced Support Attack trigger!
    if (this.attackCooldown <= 0 && bestTarget && !this.lungeState) {
      this._performAttack(bestTarget, player, arena, game);
    }

    // Procedural Animations (bobbing, wing flaps, tail wag, Bichito 6-leg tripod walk + independent antennae + hops, Tree Halo spin)
    this.group.position.set(this.x, 0, this.z);
    this.model.activeGroup.rotation.y = Math.atan2(Math.cos(this.facingAngle), Math.sin(this.facingAngle));

    const isBichito = this.petId === 'bichito';
    const attackHop = isBichito && this.attackAnimTimer > 0
      ? Math.sin((this.attackAnimTimer / 0.34) * Math.PI) * 0.56
      : 0;
    // Bichito does cute periodic little ground hops while scurrying on its 6 legs (never flying!)
    const bichitoRunHop = isBichito && moved
      ? Math.pow(Math.max(0, Math.sin(t * 7.5)), 2) * 0.24
      : 0;
    const bob = this.stats.flying
      ? 0.28 + Math.sin(t * 4.2) * 0.11
      : isBichito
      ? bichitoRunHop + attackHop
      : moved
      ? Math.abs(Math.sin(t * 11.5)) * 0.14
      : Math.sin(t * 2.8) * 0.03;
    const attackKick = !isBichito && this.attackAnimTimer > 0 ? Math.sin((this.attackAnimTimer / 0.24) * Math.PI) * 0.22 : 0;
    this.model.bodyGroup.position.set(0, bob, attackKick);

    if (this.model.wingL && this.model.wingR) {
      const flap = Math.sin(t * (this.petId === 'pyrophoenix' ? 12.5 : 8.5)) * 0.52;
      this.model.wingL.rotation.z = flap;
      this.model.wingR.rotation.z = -flap;
    }
    if (this.model.tailPivot) {
      this.model.tailPivot.rotation.y = Math.sin(t * (moved ? 14 : 6.5)) * 0.55;
    }
    if (this.model.antennaL && this.model.antennaR) {
      const aFreq = moved ? 11.5 : 4.8;
      this.model.antennaL.rotation.x = Math.sin(t * aFreq) * (moved ? 0.28 : 0.15);
      this.model.antennaL.rotation.z = Math.cos(t * (aFreq * 0.78)) * 0.12;
      this.model.antennaR.rotation.x = Math.cos(t * (aFreq * 0.92) + 0.8) * (moved ? 0.28 : 0.15);
      this.model.antennaR.rotation.z = -Math.sin(t * (aFreq * 0.72) + 0.5) * 0.12;
    }
    if (this.model.legSetA && this.model.legSetB) {
      const scurry = moved ? Math.sin(t * 22.0) * 0.42 : Math.sin(t * 3.4) * 0.08;
      this.model.legSetA.rotation.x = scurry * 0.55;
      this.model.legSetA.position.y = Math.max(0, scurry) * 0.14;
      this.model.legSetB.rotation.x = -scurry * 0.55;
      this.model.legSetB.position.y = Math.max(0, -scurry) * 0.14;
    }
    animatePetSkinExtras(this.model, dt, t, { excited: this.attackAnimTimer > 0, resting: false });
  }

  _performAttack(target, player, arena, game) {
    this.attackCooldown = this.stats.cooldown;
    this.attackAnimTimer = this.petId === 'bichito' ? 0.34 : 0.24;
    const ang = angleBetween(this.x, this.z, target.x, target.z);
    this.facingAngle = ang;

    if (this.petId === 'bichito') {
      // 🪲 Bichito ("Salto de Polen"): cute hop + prismatic pollen AoE burst damaging & slowing foes (+ Poison & Mana at Lv.4+)!
      game.sound.playHeal();
      const rad = this.stats.pollenRadius || 3.4;
      game.combat.spawnShockwave(this.x, this.z, rad, 0xff70a6, 0.34);
      game.combat.spawnShockwave(this.x, this.z, rad * 0.62, 0xf8e27a, 0.24);
      game.combat.spawnParticles(this.x, 0.65, this.z, 0xc83e83, 10, 4.8, 0.88);
      game.combat.spawnParticles(this.x, 0.72, this.z, 0xf8e27a, 8, 4.2, 0.82);
      const living = game.combat._getAllLivingTargets();
      let hitAny = false;
      for (const t of living) {
        if (!t.alive) continue;
        if (dist2D(this.x, this.z, t.x, t.z) <= rad + t.radius) {
          hitAny = true;
          game.combat.damageTarget(t, this.stats.damage, 0.16, 1.75, null, 1.0, false);
          if (t.alive) {
            if (t.applySlow) t.applySlow(2.2);
            if (this.stats.appliesElement && t.applyPoison) {
              t.applyPoison(3.4, game);
            }
          }
        }
      }
      if (this.stats.appliesElement && hitAny && player && player.alive && game.state !== GAME_STATES.LOBBY) {
        player.addMana(10);
        game.spawnFloatingText(this.x, 1.7, this.z, '🪲 +10 ✦', 'mana');
      }
    } else if (this.petId === 'pyrophoenix') {
      // 🔥 Pirofénix: glowing ember fireball that explodes in a small area (+ Burn 2.0s at Lv.4+)
      game.sound.playBombLaunch();
      const spd = 15.5;
      game.combat.spawnProjectile({
        x: this.x + Math.cos(ang) * 0.45,
        z: this.z + Math.sin(ang) * 0.45,
        vx: Math.cos(ang) * spd,
        vz: Math.sin(ang) * spd,
        radius: 0.26,
        life: this.stats.range / spd,
        fromPlayer: true,
        damage: this.stats.damage,
        critChance: 0.12,
        critMult: 1.65,
        explosiveRadius: this.stats.blastRadius,
        blastKnockback: 0.9,
        leavesEmbers: false,
        burnDuration: this.stats.appliesElement ? 2.0 : 0,
        color: 0xff7b29,
        trailColor: 0xffe066,
        ascendedFx: this.level >= 5,
      });
    } else if (this.petId === 'aureowl') {
      // 🦉 Aureobúho: swift runic feather (+ Mana to player on cast/hit + Shock at Lv.4+)
      game.sound.playBow();
      const spd = 21.0;
      game.combat.spawnProjectile({
        x: this.x + Math.cos(ang) * 0.45,
        z: this.z + Math.sin(ang) * 0.45,
        vx: Math.cos(ang) * spd,
        vz: Math.sin(ang) * spd,
        radius: 0.22,
        life: this.stats.range / spd,
        fromPlayer: true,
        damage: this.stats.damage,
        critChance: 0.16,
        critMult: 1.75,
        shockStacks: this.stats.appliesElement ? 1 : 0,
        color: 0x4cc9f0,
        trailColor: 0xf2c14e,
        ascendedFx: this.level >= 5,
      });
      if (player && player.alive && game.state !== GAME_STATES.LOBBY) {
        player.addMana(this.stats.manaOnHit);
        game.spawnFloatingText(this.x, 1.65, this.z, `+${this.stats.manaOnHit} ✦`, 'mana');
      }
    } else if (this.petId === 'chelonio') {
      // 🐢 Quelonio: short defensive glacial shockwave (or Q1 Eclipse Aegis pulse!) pushing nearby foes
      const isQ1 = this.petSkinId === 'pet_chelonio_eclipse_solar';
      const rad = this.stats.range;
      if (isQ1) {
        game.sound.playPetEclipseAegis?.(false);
        game.combat.spawnShockwave(this.x, this.z, rad, 0xc084fc, 0.36);
        game.combat.spawnShockwave(this.x, this.z, rad * 0.72, 0xf5c451, 0.28);
        game.combat.spawnParticles(this.x, 0.55, this.z, 0xc084fc, 12, 5.0, 0.9);
        game.combat.spawnParticles(this.x, 0.65, this.z, 0xffd166, 8, 4.6, 0.85);
        this._spawnSkinMandalaBurst(this.x, this.z, rad * 0.82, 'chelonio_eclipse_solar', 0.68, {
          spikeHex: 0xc084fc,
          domeHex: 0xa855f7,
          spikeCount: 6,
        });
      } else {
        game.sound.playFreeze();
        game.combat.spawnShockwave(this.x, this.z, rad, 0x63e6be, 0.34);
        game.combat.spawnParticles(this.x, 0.55, this.z, 0x7ef5ff, 12, 4.8, 0.85);
      }
      const living = game.combat._getAllLivingTargets();
      for (const t of living) {
        if (!t.alive) continue;
        if (dist2D(this.x, this.z, t.x, t.z) <= rad + t.radius) {
          game.combat.damageTarget(t, this.stats.damage, 0.12, 1.6, null, 1.0, false);
          if (t.alive) {
            if (!t.isBoss && t.applyKnockback) {
              t.applyKnockback(t.x - this.x, t.z - this.z, this.stats.knockback, arena, game);
            }
            if (this.stats.appliesElement && t.applyFrost) {
              t.applyFrost(1, {}, game);
            }
          }
        }
      }
    } else {
      // 🐺 Cerberito: swift melee lunge toward nearest foe!
      this.lungeState = {
        target,
        tx: target.x,
        tz: target.z,
        timer: 0,
      };
    }
  }
}
