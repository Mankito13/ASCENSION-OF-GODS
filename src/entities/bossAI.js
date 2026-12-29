// Bullet-Hell Boss Controller: 13 Unique Multi-Phase Mythic, Cosmic, Imperial & Crucible Bosses/Minibosses

import * as THREE from 'three';
import { TILE_SIZE } from '../core/constants.js';
import { cachedGeometry, disposeObjectResources } from '../core/geometry.js';
import { getUmbralCoronaMandalaTexture } from '../core/textures.js';
import { getBossDefinitionForBiome } from '../data/enemies.js';
import { getBiome } from '../world/biomes.js';
import { createBossModel, setHitFlash } from './models.js';
import { createStatusVfxRig, updateStatusVfxRig, disposeStatusVfxRig } from './statusEffects.js';
import { dist2D, angleBetween, randRange } from '../core/math.js';

const BOSS_ELEM_COLORS = {
  fire: { main: 0xff5a20, trail: 0xffd15c },
  ice: { main: 0x7ef5ff, trail: 0xd6fbff },
  poison: { main: 0x56f07a, trail: 0xc77dff },
  thunder: { main: 0x4ceeff, trail: 0xffe57f },
};

export class BossController {
  constructor(scene) {
    this.scene = scene;
    this.boss = null;
  }

  _disposeLeapTelegraph(b) {
    if (!b || !b.leapTelegraph) return;
    this.scene.remove(b.leapTelegraph.grp);
    b.leapTelegraph.ring.geometry.dispose();
    b.leapTelegraph.ringMat.dispose();
    b.leapTelegraph.fill.geometry.dispose();
    b.leapTelegraph.fillMat.dispose();
    b.leapTelegraph = null;
  }

  clear() {
    if (this.boss) {
      if (this.boss.statusRig) {
        disposeStatusVfxRig(this.boss.statusRig);
        this.boss.statusRig = null;
      }
      if (this.boss.model?.root) {
        this.scene.remove(this.boss.model.root);
        disposeObjectResources(this.boss.model.root);
      }
      if (this.boss.dashTelegraph) {
        this.scene.remove(this.boss.dashTelegraph);
        this.boss.dashTelegraph.geometry.dispose();
        this.boss.dashTelegraph.material.dispose();
      }
      this._disposeLeapTelegraph(this.boss);
      this.boss = null;
    }
  }

  spawnBoss(biomeIndex, dungeon, diffSettings, levelIndex = 2, forcedBossId = null) {
    this.clear();
    const biome = getBiome(biomeIndex);
    const def = getBossDefinitionForBiome(biome?.id, biomeIndex, levelIndex, forcedBossId);
    const model = createBossModel(def);
    const startX = 0;
    const startZ = 0;
    model.root.position.set(startX, 0, startZ);
    const statusRig = createStatusVfxRig(2.15);
    model.root.add(statusRig.root);
    this.scene.add(model.root);

    // Readable glowing floor trajectory lane before boss charge dashes!
    const laneGeo = new THREE.PlaneGeometry(11.5, def.radius * 1.45);
    laneGeo.rotateX(-Math.PI / 2);
    laneGeo.translate(5.75, 0, 0);
    const laneMat = new THREE.MeshBasicMaterial({
      color: 0xff3b54,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const dashTelegraph = new THREE.Mesh(laneGeo, laneMat);
    dashTelegraph.position.set(startX, 0.11, startZ);
    dashTelegraph.visible = false;
    this.scene.add(dashTelegraph);

    // Readable glowing landing ring for parabolic boss slams (e.g., Komainu-Jade's jade_guardian_leap!)
    const leapGrp = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: def.accentHex || 0x7effc4,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const leapRing = new THREE.Mesh(new THREE.RingGeometry(3.15, 3.48, 32), ringMat);
    leapRing.rotation.x = -Math.PI / 2;
    const fillMat = new THREE.MeshBasicMaterial({
      color: def.primaryHex || 0x28b87a,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const leapFill = new THREE.Mesh(new THREE.CircleGeometry(3.38, 32), fillMat);
    leapFill.rotation.x = -Math.PI / 2;
    leapFill.position.y = -0.01;
    leapGrp.add(leapRing, leapFill);
    leapGrp.position.set(startX, 0.11, startZ);
    leapGrp.visible = false;
    this.scene.add(leapGrp);
    const leapTelegraph = { grp: leapGrp, ring: leapRing, ringMat, fill: leapFill, fillMat };

    const bossHpMult = diffSettings.bossHpMult || 1.0;
    const maxHp = Math.round(def.hp * diffSettings.enemyHpMult * bossHpMult);
    const baseResist = Math.max(0, Math.min(0.60, diffSettings.bossDamageResist ?? 0.12));
    const maxHitFraction = Math.max(0.05, Math.min(0.25, diffSettings.bossMaxHitFraction ?? 0.16));
    const phaseShieldDuration = Math.max(0.4, diffSettings.bossPhaseShieldDuration ?? 0.65);
    const phaseShieldMitigation = Math.max(0.5, Math.min(0.88, diffSettings.bossPhaseShieldMitigation ?? 0.65));
    const ccResist = Math.max(0, Math.min(0.65, diffSettings.bossCcResist ?? 0));
    const tormentLv = diffSettings.tormentLevel || 0;

    this.boss = {
      def,
      model,
      statusRig,
      dashTelegraph,
      leapTelegraph,
      isBoss: true,
      alive: true,
      x: startX,
      z: startZ,
      radius: def.radius,
      hp: maxHp,
      maxHp,
      baseResist,
      maxHitFraction,
      phaseShieldDuration,
      phaseShieldMitigation,
      phaseArmorTimer: 0,
      ccResist,
      tormentLv,
      lastDamageTaken: 0,
      phase: 1,
      patternIdx: 0,
      patternTimer: 1.4, // Brief grace period on room entry
      attackSubTimer: 0,
      subTicksLeft: 0,
      spiralAngle: 0,
      dashVec: null,
      dashWindup: 0,
      dashRemaining: 0,
      leapState: null,
      hitFlashTimer: 0,
      hitPopTimer: 0,
      stunTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnTick: 0,
      frostStacks: 0,
      frostDecayTimer: 0,
      freezeTimer: 0,
      freezeImmuneTimer: 0,
      poisonTimer: 0,
      poisonTick: 0,
      shockStacks: 0,
      shockDecayTimer: 0,
      rootTimer: 0,
      rootImmuneTimer: 0,
      shadowMarkTimer: 0,
      animTime: 0,
      activePattern: null,
      kbVx: 0,
      kbVz: 0,

      getEffectiveDamageResist() {
        const phaseBonus = this.phase >= 3 ? 0.08 : this.phase === 2 ? 0.04 : 0;
        const permanent = Math.min(0.65, (this.baseResist || 0) + phaseBonus);
        if (this.phaseArmorTimer > 0) {
          return Math.max(permanent, this.phaseShieldMitigation || 0.7);
        }
        return permanent;
      },

      applyKnockback(dirX, dirZ, distance, dungeon) {
        // Bosses & Minibosses heavily resist knockback: only massive AoE blasts (>= 2.0m) budge them slightly (14%, max 0.65m)
        if (!this.alive || distance < 2.0 || this.dashRemaining > 0 || this.leapState || this.rootTimer > 0) return 0;
        const len = Math.hypot(dirX, dirZ);
        if (len < 0.0001) return 0;
        const nx = dirX / len;
        const nz = dirZ / len;
        const effDist = Math.min(0.65, distance * 0.14);
        const instantDist = effDist * 0.4;
        this.x += nx * instantDist;
        this.z += nz * instantDist;
        if (dungeon) dungeon.resolveEntityCollision(this, this.radius);
        this.model.root.position.set(this.x, 0, this.z);
        const KB_DECAY = 14.0;
        this.kbVx += nx * (effDist - instantDist) * KB_DECAY;
        this.kbVz += nz * (effDist - instantDist) * KB_DECAY;
        const spd = Math.hypot(this.kbVx, this.kbVz);
        if (spd > 12) {
          this.kbVx = (this.kbVx / spd) * 12;
          this.kbVz = (this.kbVz / spd) * 12;
        }
        return effDist;
      },

      applyStun(duration) {
        // Bosses resist stuns progressively with Difficulty & Torment so they can never be stun-locked
        const ccFactor = Math.max(0.35, 1 - (this.ccResist || 0));
        this.stunTimer = Math.max(this.stunTimer, duration * 0.32 * ccFactor);
      },
      applySlow(duration) {
        const ccFactor = Math.max(0.45, 1 - (this.ccResist || 0) * 0.65);
        this.slowTimer = Math.max(this.slowTimer, duration * 0.52 * ccFactor);
      },
      applyBurn(duration = 3.5, game = null) {
        if (!this.alive) return;
        const wasBurning = this.burnTimer > 0;
        this.burnTimer = Math.max(this.burnTimer, duration);
        if (!wasBurning) {
          this.burnTick = 0.6;
          if (game) game.combat.spawnParticles(this.x, 1.8, this.z, 0xff6b2b, 7, 4.5, 1.0);
        }
      },
      applyFrost(stacks = 1, { forceFreeze = false, slowDuration = 2.4, freezeDuration = 0.95 } = {}, game = null) {
        if (!this.alive) return false;
        const ccFactor = Math.max(0.4, 1 - (this.ccResist || 0));
        this.slowTimer = Math.max(this.slowTimer, slowDuration * 0.55 * ccFactor);
        if (this.freezeTimer > 0) return false;
        const neededStacks = this.tormentLv >= 3 ? 4 : 3;
        const shouldFreeze = forceFreeze || (this.freezeImmuneTimer <= 0 && this.frostStacks + stacks >= neededStacks);
        if (shouldFreeze && (forceFreeze || this.freezeImmuneTimer <= 0)) {
          this.frostStacks = 0;
          this.frostDecayTimer = 0;
          this.freezeTimer = Math.max(this.freezeTimer, Math.min(1.05, freezeDuration * ccFactor));
          this.freezeImmuneTimer = this.freezeTimer + 3.6 + (this.ccResist || 0) * 4.0;
          if (this.dashTelegraph) this.dashTelegraph.visible = false;
          if (this.leapTelegraph) this.leapTelegraph.grp.visible = false;
          this.dashWindup = 0;
          this.dashRemaining = 0;
          this.leapState = null;
          if (game) {
            game.sound.playFreeze();
            game.combat.spawnShockwave(this.x, this.z, 3.2, 0x7ef5ff, 0.34);
            game.combat.spawnParticles(this.x, 1.8, this.z, 0xb8f8ff, 14, 6.2, 1.15);
            game.spawnFloatingText(this.x, 3.3, this.z, '🧊 ¡CONGELADO!', 'shield');
          }
          return true;
        }
        this.frostStacks = Math.min(neededStacks - 1, this.frostStacks + stacks);
        this.frostDecayTimer = 5.0;
        if (game) game.combat.spawnParticles(this.x, 1.6, this.z, 0x7ef5ff, 5, 3.8, 0.9);
        return false;
      },
      applyPoison(duration = 6.0, game = null) {
        if (!this.alive) return;
        const wasPoisoned = this.poisonTimer > 0;
        this.poisonTimer = Math.max(this.poisonTimer, duration);
        if (!wasPoisoned) {
          this.poisonTick = 0.65;
          if (game) {
            game.sound.playPoison();
            game.combat.spawnParticles(this.x, 1.9, this.z, 0x56f07a, 10, 4.8, 1.0);
            game.spawnFloatingText(this.x, 3.3, this.z, '☠️ ¡ENVENENADO!', 'heal');
          }
        }
      },
      applyShock(stacks = 1, { forceRoot = false, rootDuration = 0.85 } = {}, game = null) {
        if (!this.alive) return false;
        if (this.rootTimer > 0) return false;
        const ccFactor = Math.max(0.4, 1 - (this.ccResist || 0));
        const neededStacks = this.tormentLv >= 3 ? 5 : 4;
        const shouldRoot = forceRoot || (this.rootImmuneTimer <= 0 && this.shockStacks + stacks >= neededStacks);
        if (shouldRoot && (forceRoot || this.rootImmuneTimer <= 0)) {
          this.shockStacks = 0;
          this.shockDecayTimer = 0;
          this.rootTimer = Math.max(this.rootTimer, Math.min(0.95, rootDuration * ccFactor));
          this.rootImmuneTimer = this.rootTimer + 3.2 + (this.ccResist || 0) * 3.8;
          if (this.dashTelegraph) this.dashTelegraph.visible = false;
          if (this.leapTelegraph) this.leapTelegraph.grp.visible = false;
          this.dashWindup = 0;
          this.dashRemaining = 0;
          this.leapState = null;
          if (game) {
            game.sound.playRoot();
            game.combat.spawnShockwave(this.x, this.z, 3.2, 0x4ceeff, 0.34);
            game.combat.spawnParticles(this.x, 1.1, this.z, 0xffe57f, 14, 6.2, 1.1);
            game.spawnFloatingText(this.x, 3.3, this.z, '⚡ ¡ROOTEADO!', 'info');
          }
          return true;
        }
        this.shockStacks = Math.min(neededStacks - 1, this.shockStacks + stacks);
        this.shockDecayTimer = 5.5;
        if (game) game.combat.spawnParticles(this.x, 1.6, this.z, 0x4ceeff, 5, 4.2, 0.85);
        return false;
      },
      applyShadowMark(duration, style = null, game = null) {
        const fresh = this.shadowMarkTimer <= 0 || this.shadowMarkStyle !== style;
        this.shadowMarkTimer = Math.max(this.shadowMarkTimer, duration);
        this.shadowMarkStyle = style || null;
        if (fresh && style === 'umbral_corona' && game?.combat) {
          game.combat.spawnShockwave(this.x, this.z, Math.max(2.2, (this.radius || 1.5) * 1.45), 0xec4899, 0.28);
          game.combat.spawnParticles(this.x, 1.2, this.z, 0xec4899, 8, 4.2, 0.86);
          game.combat.spawnParticles(this.x, 1.3, this.z, 0xffe596, 5, 3.6, 0.80);
        }
      },
      takeDamage: (amount, game) => this._damageBoss(amount, game),
    };

    return this.boss;
  }

  _damageBoss(amount, game) {
    const b = this.boss;
    if (!b || !b.alive) return false;

    const raw = Math.max(0, Number(amount) || 0);
    if (raw <= 0) return false;

    // 1) Apply Boss Divine Armor + Phase bonus + temporary Phase Transition Shield
    const resist = b.getEffectiveDamageResist ? b.getEffectiveDamageResist() : 0;
    let effectiveDmg = Math.max(1, Math.round(raw * (1 - resist)));

    // 2) Anti-melt single-hit cap (prevents extreme crit/shotgun point-blank one-shots)
    const maxSingleHit = Math.max(18, Math.round(b.maxHp * (b.maxHitFraction || 0.16)));
    effectiveDmg = Math.min(effectiveDmg, maxSingleHit);

    // 3) Phase-gate protection: a single burst cannot skip directly past Phase II or Phase III
    const p2Thresh = b.def.isMiniboss ? 0.5 : b.def.isTier4FinalBoss ? 0.65 : 0.6;
    const p2Hp = Math.floor(b.maxHp * p2Thresh);
    const p3Hp = Math.floor(b.maxHp * 0.3);

    const prevHp = b.hp;
    let nextHp = Math.max(0, b.hp - effectiveDmg);
    if (b.phase === 1 && prevHp > p2Hp && nextHp < p2Hp) {
      nextHp = p2Hp;
    } else if (!b.def.isMiniboss && b.phase === 2 && prevHp > p3Hp && nextHp < p3Hp) {
      nextHp = p3Hp;
    }

    b.hp = nextHp;
    b.lastDamageTaken = Math.max(1, prevHp - nextHp);
    b.hitFlashTimer = 0.08;
    b.hitPopTimer = 0.09;
    setHitFlash(b.model.body, true);

    // Phase transitions: Minibosses use 2 phases (<50%), Tier 4 Final Boss uses 3 phases (<65% / <30%), standard bosses <60% / <30%
    const hpRatio = b.hp / b.maxHp;
    if (b.phase === 1 && hpRatio <= p2Thresh) {
      b.phase = 2;
      b.phaseArmorTimer = b.phaseShieldDuration || 0.65;
      game.sound?.setBossPhase(2);
      const p2Label = b.def.isMiniboss
        ? `${b.def.name} · ¡SOBRECARGA RÚNICA!`
        : b.def.isTier4FinalBoss
        ? `${b.def.name} · ¡FASE II: RESONANCIA PRISMÁTICA!`
        : `${b.def.name} · ¡FASE II!`;
      game.showAnnouncement(p2Label);
      game.spawnFloatingText(b.x, 3.4, b.z, '🛡️ ¡ESCUDO DE FASE!', 'shield');
      game.addZoomPunch(-2.4);
      game.addShake(0.45);
      game.triggerHitStop(0.05);
      game.combat.spawnShockwave(b.x, b.z, 6.5, b.def.accentHex, 0.5);
    } else if (!b.def.isMiniboss && b.phase === 2 && hpRatio <= 0.3) {
      b.phase = 3;
      b.phaseArmorTimer = (b.phaseShieldDuration || 0.65) + 0.15;
      game.sound?.setBossPhase(3);
      const p3Label = b.def.isTier4FinalBoss
        ? `${b.def.name} · ¡FASE III: CATACLISMO DEL CRISOL!`
        : `${b.def.name} · ¡FURIA FINAL!`;
      game.showAnnouncement(p3Label);
      game.spawnFloatingText(b.x, 3.4, b.z, '🛡️ ¡ARMADURA DE FURIA!', 'shield');
      game.addZoomPunch(-3.0);
      game.addShake(0.6);
      game.triggerHitStop(0.055);
      game.combat.spawnShockwave(b.x, b.z, 8.0, 0xff3b5c, 0.55);
      if (b.def.isTier4FinalBoss && game.dungeon?.trapManager) {
        const runes = ['unstable_fire_rune', 'unstable_ice_rune', 'unstable_poison_rune', 'unstable_thunder_rune'];
        for (let i = 0; i < 2; i++) {
          const a = Math.random() * Math.PI * 2;
          game.dungeon?.trapManager.spawnLiveTrap(
            runes[(i * 2) % 4],
            b.x + Math.cos(a) * 4.5,
            b.z + Math.sin(a) * 4.5,
            game.dungeon,
            b.def.biomeIndex,
            game
          );
        }
      }
    }

    if (b.hp <= 0) {
      b.alive = false;
      if (b.dashTelegraph) b.dashTelegraph.visible = false;
      if (b.leapTelegraph) b.leapTelegraph.grp.visible = false;
      b.leapState = null;
      game.onBossDefeated(b);
      if (b.statusRig) {
        disposeStatusVfxRig(b.statusRig);
        b.statusRig = null;
      }
      this.scene.remove(b.model.root);
      if (b.dashTelegraph) {
        this.scene.remove(b.dashTelegraph);
        b.dashTelegraph.geometry.dispose();
        b.dashTelegraph.material.dispose();
        b.dashTelegraph = null;
      }
      this._disposeLeapTelegraph(b);
      return true;
    }
    return false;
  }

  update(dt, player, dungeon, diffSettings, game) {
    const b = this.boss;
    if (!b || !b.alive || !player.alive) return;
    b.animTime += dt;

    if (b.phaseArmorTimer > 0) {
      b.phaseArmorTimer = Math.max(0, b.phaseArmorTimer - dt);
    }

    if (b.hitFlashTimer > 0) {
      b.hitFlashTimer -= dt;
      if (b.hitFlashTimer <= 0) setHitFlash(b.model.body, false);
    }
    if (b.shadowMarkTimer > 0) {
      b.shadowMarkTimer = Math.max(0, b.shadowMarkTimer - dt);
      const isEclipseMark = b.shadowMarkStyle === 'umbral_corona';
      if (!b.model.shadowMarkSeal) {
        const sealSize = Math.max(3.4, (b.radius || 1.6) * 2.45);
        const seal = new THREE.Mesh(
          cachedGeometry(`boss_mark_seal_${sealSize.toFixed(1)}`, () => new THREE.PlaneGeometry(sealSize, sealSize)),
          new THREE.MeshBasicMaterial({
            map: getUmbralCoronaMandalaTexture(true),
            color: 0xffffff,
            transparent: true,
            opacity: 0.90,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        seal.rotation.x = -Math.PI / 2;
        seal.position.y = 0.11;
        seal.userData.noFlash = true;
        b.model.root.add(seal);
        b.model.shadowMarkSeal = seal;
      }
      const seal = b.model.shadowMarkSeal;
      seal.visible = true;
      seal.material.color.setHex(isEclipseMark ? 0xffffff : 0x2ce8c2);
      seal.rotation.z -= dt * (isEclipseMark ? 4.4 : 3.4);
      const bPulse = 0.96 + 0.08 * Math.sin(b.animTime * 8.5);
      seal.scale.set(bPulse, bPulse, 1);
    } else if (b.model.shadowMarkSeal) {
      b.model.shadowMarkSeal.visible = false;
      b.shadowMarkStyle = null;
    }
    if (b.hitPopTimer > 0) {
      b.hitPopTimer = Math.max(0, b.hitPopTimer - dt);
      const p = b.hitPopTimer / 0.09;
      b.model.body.scale.set(1 + p * 0.08, 1 - p * 0.07, 1 + p * 0.08);
    } else {
      b.model.body.scale.setScalar(1);
    }

    // Status decay & immunity timers
    if (b.freezeImmuneTimer > 0) b.freezeImmuneTimer = Math.max(0, b.freezeImmuneTimer - dt);
    if (b.rootImmuneTimer > 0) b.rootImmuneTimer = Math.max(0, b.rootImmuneTimer - dt);
    if (b.frostDecayTimer > 0) {
      b.frostDecayTimer -= dt;
      if (b.frostDecayTimer <= 0) b.frostStacks = 0;
    }
    if (b.shockDecayTimer > 0) {
      b.shockDecayTimer -= dt;
      if (b.shockDecayTimer <= 0) b.shockStacks = 0;
    }

    // Burn DoT (scaled slightly vs boss armor)
    if (b.burnTimer > 0) {
      b.burnTimer = Math.max(0, b.burnTimer - dt);
      b.burnTick -= dt;
      if (b.burnTick <= 0) {
        b.burnTick = 0.6;
        b.takeDamage(14, game);
        game.spawnFloatingText(b.x, 2.9, b.z, `🔥 ${b.lastDamageTaken || 10}`, 'dmg');
        if (!b.alive) return;
      }
    }

    // Poison DoT (+ boss shots gain hitsEnemies friendly fire against own minions!)
    if (b.poisonTimer > 0) {
      b.poisonTimer = Math.max(0, b.poisonTimer - dt);
      b.poisonTick -= dt;
      if (b.poisonTick <= 0) {
        b.poisonTick = 0.65;
        b.takeDamage(12, game);
        game.spawnFloatingText(b.x, 3.05, b.z, `☠️ ${b.lastDamageTaken || 9}`, 'heal');
        if (!b.alive) return;
      }
    }

    // Animate 3D status overlays
    updateStatusVfxRig(b.statusRig, b, dt, b.animTime);

    // Subtle heavy-blast knockback slide decay
    const kbSpd = Math.hypot(b.kbVx || 0, b.kbVz || 0);
    if (kbSpd > 0.25) {
      b.x += b.kbVx * dt;
      b.z += b.kbVz * dt;
      dungeon.resolveEntityCollision(b, b.radius);
      const damp = Math.exp(-14.0 * dt);
      b.kbVx *= damp;
      b.kbVz *= damp;
      b.model.root.position.set(b.x, 0, b.z);
    } else if (b.kbVx || b.kbVz) {
      b.kbVx = 0;
      b.kbVz = 0;
    }

    // FROZEN: completely immobilized & cannot fire, but STILL takes full damage!
    if (b.freezeTimer > 0) {
      b.freezeTimer = Math.max(0, b.freezeTimer - dt);
      b.model.root.position.set(b.x, 0, b.z);
      return;
    }

    // Orbiters, Dragon Serpentine Undulation & hover animation
    b.model.orbiters.rotation.y += dt * (1.2 + b.phase * 0.65);
    b.model.body.position.y = Math.sin(b.animTime * 2.8) * 0.14;
    if (b.model.dragonSegments) {
      for (const seg of b.model.dragonSegments) {
        const s = seg.userData.index || 0;
        seg.position.x = Math.sin(b.animTime * 4.2 - s * 0.78) * (0.48 + s * 0.14);
        seg.position.y = seg.userData.baseY + Math.cos(b.animTime * 3.4 - s * 0.65) * 0.22;
        seg.rotation.y = Math.cos(b.animTime * 4.2 - s * 0.78) * 0.24;
      }
    }
    if (b.model.dragonPearl) {
      b.model.dragonPearl.rotation.y += dt * 3.2;
      b.model.dragonPearl.rotation.x += dt * 1.8;
      b.model.dragonPearl.position.x = Math.sin(b.animTime * 2.2) * 0.78;
      b.model.dragonPearl.position.y = 2.35 + Math.sin(b.animTime * 3.5) * 0.24;
    }

    if (b.stunTimer > 0) {
      b.stunTimer -= dt;
      return;
    }

    const isRooted = b.rootTimer > 0;
    if (isRooted) b.rootTimer = Math.max(0, b.rootTimer - dt);

    const slowMult = b.slowTimer > 0 || b.frostStacks > 0 ? (b.frostStacks >= 2 ? 0.56 : 0.68) : 1.0;
    if (b.slowTimer > 0) b.slowTimer -= dt;

    const phaseSpeed = 1 + (b.phase - 1) * 0.22;
    const angleToPlayer = angleBetween(b.x, b.z, player.x, player.z);
    b.model.body.rotation.y = Math.PI / 2 - angleToPlayer;

    // Parabolic Boss Leap (Komainu-Jade's jade_guardian_leap: windup crouch -> high jump arc -> seismic jade slam!)
    if (b.leapState) {
      const ls = b.leapState;
      const halfW = ((dungeon.cols - 3) * TILE_SIZE) * 0.5;
      const halfH = ((dungeon.rows - 3) * TILE_SIZE) * 0.5;
      if (ls.phase === 'windup') {
        if (isRooted) {
          b.leapState = null;
          if (b.leapTelegraph) b.leapTelegraph.grp.visible = false;
          b.model.body.scale.setScalar(1);
        } else {
          ls.timer -= dt;
          if (ls.timer > 0.28) {
            const land = {
              x: Math.max(-halfW, Math.min(halfW, player.x)),
              z: Math.max(-halfH, Math.min(halfH, player.z)),
            };
            dungeon.resolveEntityCollision(land, b.radius);
            ls.endX = land.x;
            ls.endZ = land.z;
          }
          const prog = 1 - Math.max(0, ls.timer / ls.windupMax);
          b.model.body.scale.set(1 + prog * 0.14, 1 - prog * 0.18, 1 + prog * 0.14);
          if (b.leapTelegraph) {
            b.leapTelegraph.grp.visible = true;
            b.leapTelegraph.grp.position.set(ls.endX, 0.11, ls.endZ);
            b.leapTelegraph.ringMat.opacity = 0.55 + Math.abs(Math.sin(b.animTime * 26)) * 0.42;
            b.leapTelegraph.fill.scale.setScalar(0.22 + prog * 0.42);
            b.leapTelegraph.fillMat.opacity = 0.2 + prog * 0.25;
          }
          if (ls.timer <= 0) {
            ls.phase = 'air';
            ls.startX = b.x;
            ls.startZ = b.z;
            ls.progress = 0;
            b.model.body.scale.setScalar(1);
            game.sound.playMelee(true);
            game.combat.spawnShockwave(b.x, b.z, 2.8, 0x7effc4, 0.28);
            game.combat.spawnParticles(b.x, 0.6, b.z, 0xf2c14e, 12, 5.5, 1.0);
          }
          b.model.root.position.set(b.x, 0, b.z);
          return;
        }
      } else if (ls.phase === 'air') {
        ls.progress = Math.min(1, ls.progress + dt / ls.airDur);
        const p = ls.progress;
        b.x = ls.startX + (ls.endX - ls.startX) * p;
        b.z = ls.startZ + (ls.endZ - ls.startZ) * p;
        const arcY = Math.sin(p * Math.PI) * 4.6;
        b.model.root.position.set(b.x, 0, b.z);
        b.model.body.position.y = arcY;
        if (b.leapTelegraph) {
          b.leapTelegraph.grp.visible = true;
          b.leapTelegraph.grp.position.set(ls.endX, 0.11, ls.endZ);
          b.leapTelegraph.fill.scale.setScalar(0.64 + p * 0.36);
          b.leapTelegraph.fillMat.opacity = 0.32 + p * 0.38;
        }
        if (p >= 1) {
          b.x = ls.endX;
          b.z = ls.endZ;
          dungeon.resolveEntityCollision(b, b.radius);
          b.model.body.position.y = 0;
          b.model.root.position.set(b.x, 0, b.z);
          if (b.leapTelegraph) b.leapTelegraph.grp.visible = false;
          b.leapState = null;

          // Massive Jade Seismic Slam on Landing!
          const slamR = 3.45;
          game.sound.playExplosion(true);
          game.addShake(0.48);
          game.combat.spawnShockwave(b.x, b.z, slamR + 0.55, 0x28b87a, 0.44);
          game.combat.spawnShockwave(b.x, b.z, slamR * 0.72, 0xf2c14e, 0.32);
          game.combat.spawnParticles(b.x, 0.9, b.z, 0x7effc4, 22, 8.2, 1.25);
          game.spawnFloatingText(b.x, 3.6, b.z, '🦁 ¡SALTO SÍSMICO DE JADE!', 'dmg');

          if (player.alive && !player.leapState && dist2D(b.x, b.z, player.x, player.z) <= slamR + player.radius * 0.5) {
            player.takeHit(game);
            const pushAng = angleBetween(b.x, b.z, player.x, player.z) || 0;
            player.x += Math.cos(pushAng) * 2.1;
            player.z += Math.sin(pushAng) * 2.1;
            dungeon.resolveEntityCollision(player, player.radius);
          }
          if (game.combat && game.combat.clones.length > 0) {
            for (const c of game.combat.getLivingClones()) {
              if (dist2D(b.x, b.z, c.x, c.z) <= slamR + c.radius * 0.6) {
                game.combat.damageClone(c, 2);
              }
            }
          }
          if (game.combat && game.combat.turrets && game.combat.turrets.length > 0) {
            for (const tr of game.combat.getLivingTurrets()) {
              if (dist2D(b.x, b.z, tr.x, tr.z) <= slamR + tr.radius * 0.65) {
                game.combat.damageTurret(tr, 2);
              }
            }
          }
          const shardCount = 12 + b.phase * 2;
          const bSpd = diffSettings.bulletSpeedMult || 1;
          const colA = b.leapState?.colorA ?? 0x52f2a8;
          const colB = b.leapState?.colorB ?? 0xf2c14e;
          for (let i = 0; i < shardCount; i++) {
            const a = b.spiralAngle + (i / shardCount) * Math.PI * 2;
            const col = i % 2 === 0 ? colA : colB;
            this._spawnBossBullet(b, a, (9.4 + b.phase * 0.6) * bSpd, game, col);
          }
          if (b.activePattern === 'withered_seismic_slam') {
            game.combat.spawnShockwave(b.x, b.z, 5.2, 0xe83f55, 0.44);
            game.combat.spawnShockwave(b.x, b.z, 3.6, 0xf5c85b, 0.34);
          }
        }
        return;
      }
    }

    // Contact damage if player, Shadow Clones, or Celestial Turrets touch boss directly
    if (player.alive && dist2D(b.x, b.z, player.x, player.z) <= b.radius + player.radius * 0.7) {
      player.takeHit(game);
    }
    if (game.combat && game.combat.clones.length > 0) {
      for (const c of game.combat.getLivingClones()) {
        if (dist2D(b.x, b.z, c.x, c.z) <= b.radius + c.radius * 0.75) {
          game.combat.damageClone(c, 1);
        }
      }
    }
    if (game.combat && game.combat.turrets && game.combat.turrets.length > 0) {
      for (const tr of game.combat.getLivingTurrets()) {
        if (dist2D(b.x, b.z, tr.x, tr.z) <= b.radius + tr.radius * 0.8) {
          game.combat.damageTurret(tr, 1);
        }
      }
    }

    // Readable Dash Windup Telegraph (blocked while Rooted!)
    if (!isRooted && b.dashWindup > 0 && b.dashVec) {
      b.dashWindup -= dt;
      if (b.dashTelegraph) {
        b.dashTelegraph.visible = true;
        b.dashTelegraph.position.set(b.x, 0.11, b.z);
        const dashAng = Math.atan2(b.dashVec.z, b.dashVec.x);
        b.dashTelegraph.rotation.y = -dashAng;
        const flash = 0.34 + Math.abs(Math.sin(b.animTime * 24)) * 0.36;
        b.dashTelegraph.material.opacity = flash;
      }
      if (b.dashWindup <= 0) {
        if (b.dashTelegraph) b.dashTelegraph.visible = false;
        b.dashRemaining = 0.52;
        b.attackSubTimer = 0.08;
        game.sound.playMelee(true);
        game.combat.spawnShockwave(b.x, b.z, 2.6, 0xff5a5f, 0.22);
      }
      b.model.root.position.set(b.x, 0, b.z);
      return;
    }

    // Active Dash Movement (cancelled if Rooted!)
    if (!isRooted && b.dashRemaining > 0 && b.dashVec) {
      b.dashRemaining -= dt;
      b.x += b.dashVec.x * dt * slowMult;
      b.z += b.dashVec.z * dt * slowMult;
      dungeon.resolveEntityCollision(b, b.radius);

      // Leave elemental bullet trail during dash!
      b.attackSubTimer -= dt;
      if (b.attackSubTimer <= 0) {
        b.attackSubTimer = 0.13;
        const perp = Math.atan2(b.dashVec.z, b.dashVec.x) + Math.PI / 2;
        const isThermoDash = b.activePattern === 'thermo_dash';
        const isDragonDash = b.activePattern === 'dragon_sweep_dash';
        const isKrakenDash = b.activePattern === 'kraken_dash';
        const isJackalDash = b.activePattern === 'jackal_dash';
        for (const s of [-1, 1]) {
          const isFireSide = (isThermoDash && s === -1) || (isDragonDash && s === -1) || (isJackalDash && b.phase >= 2);
          const isIceSide = (isThermoDash && s === 1) || isKrakenDash;
          const isShockSide = isDragonDash && s === 1;
          game.combat.spawnProjectile({
            x: b.x,
            z: b.z,
            vx: Math.cos(perp) * 5.4 * s * diffSettings.bulletSpeedMult,
            vz: Math.sin(perp) * 5.4 * s * diffSettings.bulletSpeedMult,
            radius: 0.26,
            life: 2.0,
            fromPlayer: false,
            hitsEnemies: b.poisonTimer > 0,
            shooterRef: b,
            leavesEmbers: isFireSide,
            frostStacks: isIceSide ? 1 : 0,
            shockStacks: isShockSide ? 1 : 0,
            color: isFireSide
              ? 0xff5a20
              : isIceSide
              ? 0x63f5d0
              : isShockSide
              ? 0x4ceeff
              : b.def.bulletColor,
            trailColor: isFireSide
              ? 0xffd15c
              : isIceSide
              ? 0xd6fbff
              : isShockSide
              ? 0xffe57f
              : b.def.accentHex,
          });
        }
      }
      b.model.root.position.set(b.x, 0, b.z);
      return;
    }

    // Standard boss drift toward comfortable arena distance (blocked while Rooted, but boss still fires!)
    const dist = dist2D(b.x, b.z, player.x, player.z);
    if (!isRooted && dist > 6.5) {
      const spd = b.def.speed * slowMult * phaseSpeed * 0.72;
      b.x += Math.cos(angleToPlayer) * spd * dt;
      b.z += Math.sin(angleToPlayer) * spd * dt;
      dungeon.resolveEntityCollision(b, b.radius);
    }

    // Pattern Execution & Scheduling (still fires while Rooted!)
    if (b.subTicksLeft > 0) {
      b.attackSubTimer -= dt;
      if (b.attackSubTimer <= 0) {
        this._executePatternTick(b, player, diffSettings, game);
      }
    } else {
      b.patternTimer -= dt * phaseSpeed * diffSettings.enemyFireRateMult;
      if (b.patternTimer <= 0) {
        this._startNextPattern(b, player, diffSettings, game);
      }
    }

    b.model.root.position.set(b.x, 0, b.z);
  }

  _startNextPattern(b, player, diffSettings, game) {
    const patterns = b.def.patterns;
    const pat = patterns[b.patternIdx % patterns.length];
    b.patternIdx += 1;
    b.activePattern = pat;
    b.spiralAngle = angleBetween(b.x, b.z, player.x, player.z);

    // Visual windup shockwave telegraph before each boss pattern
    game.combat.spawnShockwave(b.x, b.z, 2.8, b.def.accentHex, 0.28);

    if (
      pat === 'solar_spiral' ||
      pat === 'frost_spiral' ||
      pat === 'double_spiral' ||
      pat === 'nova_spiral' ||
      pat === 'sandstorm_spiral' ||
      pat === 'tidal_spiral' ||
      pat === 'jade_spiral' ||
      pat === 'typhoon_helix'
    ) {
      b.subTicksLeft = 9 + b.phase * 3;
      b.attackSubTimer = 0.16;
      b.patternTimer = 2.0;
    } else if (
      pat === 'sunburst_ring' ||
      pat === 'toxic_ring' ||
      pat === 'blizzard_ring' ||
      pat === 'spectral_ring' ||
      pat === 'pyramid_ring' ||
      pat === 'maelstrom_ring'
    ) {
      b.subTicksLeft = 2 + b.phase;
      b.attackSubTimer = 0.42;
      b.patternTimer = 2.1;
    } else if (
      pat === 'sweeping_fan' ||
      pat === 'petal_waves' ||
      pat === 'imperial_roar' ||
      pat === 'dragon_pearl_breath'
    ) {
      b.subTicksLeft = 4 + b.phase;
      b.attackSubTimer = pat === 'dragon_pearl_breath' ? 0.28 : 0.34;
      b.patternTimer = 1.95;
      if (pat === 'imperial_roar') {
        game.sound.playExplosion(false);
        game.addShake(0.32);
        game.combat.spawnShockwave(b.x, b.z, 3.6, 0xf2c14e, 0.36);
        game.spawnFloatingText(b.x, 3.5, b.z, '🦁 ¡RUGIDO IMPERIAL!', 'dmg');
        if (player.alive && dist2D(b.x, b.z, player.x, player.z) <= 3.35) {
          const pushAng = angleBetween(b.x, b.z, player.x, player.z) || 0;
          player.x += Math.cos(pushAng) * 1.85;
          player.z += Math.sin(pushAng) * 1.85;
          game.dungeon?.resolveEntityCollision(player, player.radius);
        }
      } else if (pat === 'dragon_pearl_breath') {
        game.sound.playZap();
        game.spawnFloatingText(b.x, 3.6, b.z, '🐉 ¡ALIENTO DE LA PERLA!', 'dmg');
      }
    } else if (pat === 'crossfire_curtain') {
      b.subTicksLeft = 10 + b.phase * 2;
      b.attackSubTimer = 0.18;
      b.patternTimer = 2.2;
    } else if (pat === 'meteor_barrage' || pat === 'plasma_barrage' || pat === 'abyssal_barrage') {
      b.subTicksLeft = 4 + b.phase * 2;
      b.attackSubTimer = 0.32;
      b.patternTimer = 2.3;
    } else if (pat === 'jade_guardian_leap') {
      // KOMAINU-JADE: Signature high parabolic leap toward player landing in a massive seismic jade slam!
      b.leapState = {
        phase: 'windup',
        timer: 0.62,
        windupMax: 0.62,
        airDur: 0.54,
        progress: 0,
        startX: b.x,
        startZ: b.z,
        endX: player.x,
        endZ: player.z,
      };
      b.patternTimer = 2.05;
      game.sound.playTrapWarning();
    } else if (pat === 'cloud_lightning_judgment') {
      // RYŪJIN-KAZE: Calls down sky-lightning storm fields around the arena + Dragon Pearl radial bursts!
      const stormCount = b.phase >= 2 ? 2 : 1;
      for (let i = 0; i < stormCount; i++) {
        const sx = player.x + (i === 0 ? randRange(-1.2, 1.2) : randRange(-3.8, 3.8));
        const sz = player.z + (i === 0 ? randRange(-1.2, 1.2) : randRange(-3.8, 3.8));
        game.combat.spawnHazardZone('thunder', sx, sz, 4.3, 3.8, {
          enemyDmg: 22,
          boltInterval: 0.62,
        });
      }
      game.sound.playZap();
      game.addShake(0.32);
      game.combat.spawnShockwave(b.x, b.z, 4.4, 0x63f5d0, 0.42);
      game.spawnFloatingText(b.x, 3.6, b.z, '🐉⚡ ¡JUICIO DEL RELÁMPAGO!', 'info');
      b.subTicksLeft = 2 + b.phase;
      b.attackSubTimer = 0.42;
      b.patternTimer = 2.35;
    } else if (
      pat === 'solar_dash' ||
      pat === 'infernal_dash' ||
      pat === 'glacial_dash' ||
      pat === 'shadow_dash' ||
      pat === 'plasma_dash' ||
      pat === 'thermo_dash' ||
      pat === 'jackal_dash' ||
      pat === 'kraken_dash' ||
      pat === 'sanctuary_dash' ||
      pat === 'dragon_sweep_dash' ||
      pat === 'petal_charge' ||
      pat === 'withered_blade_dash'
    ) {
      const ang = angleBetween(b.x, b.z, player.x, player.z);
      const spd = (pat === 'thermo_dash' || pat === 'dragon_sweep_dash' || pat === 'withered_blade_dash' ? 16.4 : 14.8) + b.phase * 1.5;
      b.dashVec = { x: Math.cos(ang) * spd, z: Math.sin(ang) * spd };
      b.dashWindup = 0.42;
      b.dashRemaining = 0;
      b.patternTimer = 1.85;
      game.sound.playTrapWarning();
      if (pat === 'withered_blade_dash') {
        game.spawnFloatingText(b.x, 3.6, b.z, '⚔️🥀 ¡TAJO MARCHITO!', 'dmg');
      }
    } else if (pat === 'petal_colossus_slam' || pat === 'withered_seismic_slam') {
      const isWithered = pat === 'withered_seismic_slam';
      b.leapState = {
        phase: 'windup',
        timer: isWithered ? 0.56 : 0.62,
        windupMax: isWithered ? 0.56 : 0.62,
        airDur: 0.50,
        progress: 0,
        startX: b.x,
        startZ: b.z,
        endX: player.x,
        endZ: player.z,
        colorA: isWithered ? 0xe83f55 : 0xe83f8c,
        colorB: 0xf5c85b,
      };
      b.patternTimer = 2.0;
      game.sound.playTrapWarning();
      game.spawnFloatingText(b.x, 3.6, b.z, isWithered ? '🥀💥 ¡ONDA SÍSMICA!' : '🪨🌸 ¡GOLPE COLOSAL!', 'dmg');
    } else if (pat === 'thorn_volley_fan' || pat === 'withered_thorn_rain') {
      b.subTicksLeft = (pat === 'withered_thorn_rain' ? 5 : 4) + b.phase;
      b.attackSubTimer = pat === 'withered_thorn_rain' ? 0.28 : 0.34;
      b.patternTimer = 2.1;
      if (pat === 'withered_thorn_rain') {
        game.spawnFloatingText(b.x, 3.6, b.z, '🥀🌧️ ¡LLUVIA DE ESPINAS!', 'dmg');
      }
    } else if (pat === 'bloom_spiral' || pat === 'spore_barrage_spiral') {
      b.subTicksLeft = 9 + b.phase * 3;
      b.attackSubTimer = 0.14;
      b.patternTimer = 2.0;
    } else if (pat === 'toxic_petal_ring') {
      b.subTicksLeft = 2 + b.phase;
      b.attackSubTimer = 0.42;
      b.patternTimer = 2.1;
    } else if (pat === 'mycelium_spore_rain') {
      b.subTicksLeft = 4 + b.phase * 2;
      b.attackSubTimer = 0.32;
      b.patternTimer = 2.25;
      game.spawnFloatingText(b.x, 3.5, b.z, '🍄☠️ ¡LLUVIA DE ESPORAS!', 'heal');
    } else if (pat === 'exploding_bloom_flowers') {
      const count = b.def.isBloomFinalBoss ? (b.phase >= 2 ? 4 : 3) : (b.phase >= 2 ? 3 : 2);
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + randRange(-0.35, 0.35);
        const rad = randRange(2.4, 4.6);
        const fx = player.x + Math.cos(ang) * rad;
        const fz = player.z + Math.sin(ang) * rad;
        const pos = { x: fx, z: fz };
        game.dungeon?.resolveEntityCollision?.(pos, 0.9);
        game.combat.spawnExplodingBloomFlower(pos.x, pos.z, {
          fuse: 1.3 + i * 0.14,
          radius: 2.55,
          petalSpikes: 6 + (b.phase >= 3 ? 2 : 0),
          bulletSpeed: 9.2 * diffSettings.bulletSpeedMult,
        });
      }
      game.sound.playTrapWarning();
      game.spawnFloatingText(b.x, 3.6, b.z, '🌺☠️ ¡FLORES EXPLOSIVAS!', 'heal');
      b.subTicksLeft = 2 + b.phase;
      b.attackSubTimer = 0.42;
      b.patternTimer = 2.35;
    } else if (pat === 'withered_root_eruption') {
      // CABALLERO DE LA FLOR MARCHITA: Emerging rectangular thorny roots along the player's path!
      game.sound.playTrapWarning();
      game.combat.spawnShockwave(b.x, b.z, 3.4, 0x762b55, 0.36);
      game.spawnFloatingText(b.x, 3.6, b.z, '🥀🌿 ¡RAÍCES EMERGENTES!', 'dmg');
      b.subTicksLeft = 3 + b.phase;
      b.attackSubTimer = 0.36;
      b.patternTimer = 2.35;
    } else if (pat === 'summon_sprouts' || pat === 'summon_minions') {
      // Boss summons 2 agile biome minions + fires a protective ring
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        game.enemyManager.spawnMinion(
          b.def.minionType || 'spore_melee',
          b.x + Math.cos(a) * 2.6,
          b.z + Math.sin(a) * 2.6,
          diffSettings,
          b.def.biomeIndex
        );
      }
      this._fireRing(b, 12, 8.8 * diffSettings.bulletSpeedMult, 0, game);
      b.patternTimer = 2.4;
    } else if (pat === 'thermo_rune_toss') {
      // 4-1 IGNIS-GLACIES: Plants live Fire + Ice Unstable Runes around the arena & fires alternating fans!
      if (game.dungeon?.trapManager) {
        const count = b.phase >= 2 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const a = b.spiralAngle + ((i - (count - 1) / 2) * 1.15) + randRange(-0.25, 0.25);
          const dist = randRange(3.6, 6.2);
          const rType = i % 2 === 0 ? 'unstable_fire_rune' : 'unstable_ice_rune';
          game.dungeon?.trapManager.spawnLiveTrap(
            rType,
            b.x + Math.cos(a) * dist,
            b.z + Math.sin(a) * dist,
            game.dungeon,
            b.def.biomeIndex,
            game
          );
        }
        game.spawnFloatingText(b.x, 3.4, b.z, '🔥❄️ ¡RUNAS TERMO-RÚNICAS!', 'info');
      }
      b.subTicksLeft = 3 + b.phase;
      b.attackSubTimer = 0.34;
      b.patternTimer = 2.05;
    } else if (pat === 'cryo_nova_ring') {
      // 4-1 IGNIS-GLACIES: Expanding Frost Shard star rings + close cryo shockwave
      game.combat.spawnShockwave(b.x, b.z, 3.6, 0x7ef5ff, 0.38);
      b.subTicksLeft = 2 + b.phase;
      b.attackSubTimer = 0.42;
      b.patternTimer = 2.0;
    } else if (pat === 'magma_hail_barrage') {
      // 4-1 IGNIS-GLACIES: Alternating Magma & Glacial Hail parabolic bombs
      b.subTicksLeft = 4 + b.phase * 2;
      b.attackSubTimer = 0.3;
      b.patternTimer = 2.15;
    } else if (pat === 'toxic_storm_field') {
      // 4-2 VENO-VOLT: Spawns a live Poison Cloud + Thunder Storm Field in the arena + cross volley!
      const px = player.x + randRange(-1.4, 1.4);
      const pz = player.z + randRange(-1.4, 1.4);
      const ang = angleBetween(b.x, b.z, player.x, player.z) + Math.PI / 2;
      game.combat.spawnHazardZone('poison', px, pz, 3.4, 5.2, { enemyDmg: 14 });
      game.combat.spawnHazardZone('thunder', px + Math.cos(ang) * 3.2, pz + Math.sin(ang) * 3.2, 4.2, 3.8, {
        enemyDmg: 22,
        boltInterval: 0.72,
      });
      game.spawnFloatingText(b.x, 3.4, b.z, '☠️⚡ ¡TORMENTA VENENOSA!', 'heal');
      game.sound.playZap();
      b.subTicksLeft = 3 + b.phase;
      b.attackSubTimer = 0.36;
      b.patternTimer = 2.25;
    } else if (pat === 'venom_volt_spiral') {
      // 4-2 VENO-VOLT: Counter-rotating double spiral (Poison orbs vs Volt bolts)
      b.subTicksLeft = 10 + b.phase * 3;
      b.attackSubTimer = 0.14;
      b.patternTimer = 2.05;
    } else if (pat === 'rune_cage_toss') {
      // 4-2 VENO-VOLT: Plants live Poison + Thunder Unstable Runes around the player + aimed bursts!
      if (game.dungeon?.trapManager) {
        const count = b.phase >= 2 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const a = b.spiralAngle + (i / count) * Math.PI * 2;
          const rType = i % 2 === 0 ? 'unstable_poison_rune' : 'unstable_thunder_rune';
          game.dungeon?.trapManager.spawnLiveTrap(
            rType,
            player.x + Math.cos(a) * 3.4,
            player.z + Math.sin(a) * 3.4,
            game.dungeon,
            b.def.biomeIndex,
            game,
            2.1
          );
        }
        game.spawnFloatingText(b.x, 3.4, b.z, '☠️⚡ ¡JAULA DE RUNAS!', 'info');
      }
      b.subTicksLeft = 3 + b.phase;
      b.attackSubTimer = 0.32;
      b.patternTimer = 2.1;
    } else if (pat === 'summon_prismatic') {
      // 4-2 VENO-VOLT: Summons 2 Prismatic Leapers + 12-bolt Thunder Shock Ring
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        game.enemyManager.spawnMinion(
          'crucible_leaper',
          b.x + Math.cos(a) * 3.0,
          b.z + Math.sin(a) * 3.0,
          diffSettings,
          b.def.biomeIndex
        );
      }
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        this._spawnBossBullet(b, a, 9.6 * diffSettings.bulletSpeedMult, game, 0x4ceeff, 'thunder');
      }
      game.sound.playZap();
      b.patternTimer = 2.35;
    } else if (pat === 'crucible_rune_ring') {
      // 4-3 PRISMA-ALCHEMOS: Plants 3-4 live Unstable Runes (all 4 elements!) + rotating chain crossfire!
      if (game.dungeon?.trapManager) {
        const allRunes = ['unstable_fire_rune', 'unstable_ice_rune', 'unstable_poison_rune', 'unstable_thunder_rune'];
        const count = b.phase >= 2 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const a = b.spiralAngle + (i / count) * Math.PI * 2;
          game.dungeon?.trapManager.spawnLiveTrap(
            allRunes[i % 4],
            b.x + Math.cos(a) * 4.8,
            b.z + Math.sin(a) * 4.8,
            game.dungeon,
            b.def.biomeIndex,
            game,
            1.8
          );
        }
        game.spawnFloatingText(b.x, 3.6, b.z, '⚗️ ¡ANILLO DEL CRISOL!', 'info');
      }
      b.subTicksLeft = 8 + b.phase * 2;
      b.attackSubTimer = 0.18;
      b.patternTimer = 2.2;
    } else if (pat === 'dual_transmutation') {
      // 4-3 PRISMA-ALCHEMOS: Alternating Fire/Ice double spiral & Poison/Thunder aimed elemental fans
      b.subTicksLeft = 8 + b.phase * 3;
      b.attackSubTimer = 0.17;
      b.patternTimer = 2.0;
    } else if (pat === 'philosopher_barrage') {
      // 4-3 PRISMA-ALCHEMOS: 5-7 parabolic bombs cycling Fire -> Ice -> Poison -> Thunder!
      b.subTicksLeft = 4 + b.phase * 2;
      b.attackSubTimer = 0.28;
      b.patternTimer = 2.15;
    } else if (pat === 'prism_cataclysm') {
      // 4-3 PRISMA-ALCHEMOS: Multi-stage 4-element cataclysm!
      game.spawnFloatingText(b.x, 3.6, b.z, '👑 ¡CATACLISMO PRISMÁTICO!', 'dmg');
      b.subTicksLeft = 3;
      b.attackSubTimer = 0.45;
      b.patternTimer = 2.45;
    } else if (pat === 'summon_crucible_guard') {
      // 4-3 PRISMA-ALCHEMOS: Summons Crucible vanguard + 16-orb gilded 4-element ring
      const types = b.phase >= 3 ? ['crucible_leaper', 'crucible_thrower'] : ['crucible_leaper', 'crucible_melee'];
      for (let i = 0; i < types.length; i++) {
        const a = b.spiralAngle + (i === 0 ? -1.1 : 1.1);
        game.enemyManager.spawnMinion(
          types[i],
          b.x + Math.cos(a) * 3.1,
          b.z + Math.sin(a) * 3.1,
          diffSettings,
          b.def.biomeIndex
        );
      }
      const elems = ['fire', 'ice', 'poison', 'thunder'];
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const el = elems[k % 4];
        this._spawnBossBullet(b, a, 9.8 * diffSettings.bulletSpeedMult, game, BOSS_ELEM_COLORS[el].main, el);
      }
      game.sound.playExplosion(false);
      b.patternTimer = 2.45;
    }
  }

  _executePatternTick(b, player, diffSettings, game) {
    b.subTicksLeft -= 1;
    const pat = b.activePattern;
    const bSpd = diffSettings.bulletSpeedMult;

    if (pat === 'solar_spiral' || pat === 'frost_spiral') {
      b.attackSubTimer = 0.13;
      const arms = b.phase >= 2 ? 4 : 3;
      b.spiralAngle += pat === 'frost_spiral' ? -0.34 : 0.32;
      for (let i = 0; i < arms; i++) {
        const a = b.spiralAngle + (i / arms) * Math.PI * 2;
        const col = pat === 'frost_spiral' && i % 2 === 1 ? b.def.accentHex : null;
        this._spawnBossBullet(b, a, 9.6 * bSpd, game, col);
      }
    } else if (pat === 'double_spiral') {
      b.attackSubTimer = 0.14;
      b.spiralAngle += 0.28;
      for (let i = 0; i < 3; i++) {
        const a1 = b.spiralAngle + (i / 3) * Math.PI * 2;
        const a2 = -b.spiralAngle + (i / 3) * Math.PI * 2;
        this._spawnBossBullet(b, a1, 9.0 * bSpd, game);
        if (b.phase >= 2) this._spawnBossBullet(b, a2, 7.6 * bSpd, game, b.def.accentHex || 0xc77dff);
      }
    } else if (pat === 'nova_spiral') {
      b.attackSubTimer = 0.12;
      b.spiralAngle += 0.36;
      const arms = 4 + (b.phase >= 3 ? 2 : 0);
      for (let i = 0; i < arms; i++) {
        const a = b.spiralAngle + (i / arms) * Math.PI * 2;
        const col = i % 2 === 0 ? b.def.bulletColor : b.def.accentHex;
        this._spawnBossBullet(b, a, 10.4 * bSpd, game, col);
      }
    } else if (
      pat === 'sunburst_ring' ||
      pat === 'toxic_ring' ||
      pat === 'blizzard_ring' ||
      pat === 'spectral_ring'
    ) {
      b.attackSubTimer = 0.44;
      const count = 12 + b.phase * 3;
      const offset = b.subTicksLeft * 0.21;
      this._fireRing(b, count, (8.6 + b.phase * 0.7) * bSpd, offset, game);
      game.sound.playBow();
    } else if (pat === 'sweeping_fan' || pat === 'petal_waves') {
      b.attackSubTimer = 0.34;
      const aimed = angleBetween(b.x, b.z, player.x, player.z);
      const count = b.subTicksLeft % 2 === 0 ? 5 + b.phase : 4 + b.phase;
      const spread = 1.15;
      for (let i = 0; i < count; i++) {
        const off = (i / (count - 1) - 0.5) * spread;
        this._spawnBossBullet(b, aimed + off, 10.8 * bSpd, game);
      }
      game.sound.playBow();
    } else if (pat === 'crossfire_curtain') {
      b.attackSubTimer = 0.17;
      b.spiralAngle += 0.16;
      for (let i = 0; i < 4; i++) {
        const a = b.spiralAngle + (i * Math.PI) / 2;
        const col = i % 2 === 0 ? b.def.bulletColor : b.def.accentHex;
        this._spawnBossBullet(b, a, 11.2 * bSpd, game, col);
      }
    } else if (pat === 'meteor_barrage' || pat === 'plasma_barrage') {
      b.attackSubTimer = 0.3;
      const tx = player.x + randRange(-3.2, 3.2);
      const tz = player.z + randRange(-3.2, 3.2);
      game.combat.launchParabolicBomb({
        startX: b.x,
        startZ: b.z,
        targetX: tx,
        targetZ: tz,
        damage: 1,
        radius: 2.35,
        flightTime: 0.78,
        color: pat === 'plasma_barrage' ? 0xff4fd8 : 0xff3b00,
        isEnemy: true,
        leavesEmbers: pat === 'meteor_barrage',
        shockStacks: pat === 'plasma_barrage' ? 1 : 0,
      });
      game.sound.playBombLaunch();
    } else if (pat === 'thermo_rune_toss') {
      b.attackSubTimer = 0.34;
      const aimed = angleBetween(b.x, b.z, player.x, player.z);
      const el = b.subTicksLeft % 2 === 0 ? 'fire' : 'ice';
      const count = 4 + b.phase;
      for (let i = 0; i < count; i++) {
        const off = (i / (count - 1) - 0.5) * 1.1;
        this._spawnBossBullet(b, aimed + off, 10.6 * bSpd, game, BOSS_ELEM_COLORS[el].main, el);
      }
      game.sound.playBow();
    } else if (pat === 'cryo_nova_ring') {
      b.attackSubTimer = 0.42;
      const count = 10 + b.phase * 4;
      const offset = b.subTicksLeft * 0.24;
      for (let i = 0; i < count; i++) {
        const a = offset + (i / count) * Math.PI * 2;
        this._spawnBossBullet(b, a, (9.4 + b.phase * 0.8) * bSpd, game, 0x7ef5ff, 'ice');
      }
      game.sound.playBow();
    } else if (pat === 'magma_hail_barrage') {
      b.attackSubTimer = 0.3;
      const isFire = b.subTicksLeft % 2 === 0;
      const tx = player.x + randRange(-3.0, 3.0);
      const tz = player.z + randRange(-3.0, 3.0);
      game.combat.launchParabolicBomb({
        startX: b.x,
        startZ: b.z,
        targetX: tx,
        targetZ: tz,
        damage: 1,
        radius: 2.3,
        flightTime: 0.76,
        color: isFire ? 0xff5a20 : 0x7ef5ff,
        telegraphColor: isFire ? 0xffb740 : 0x7ef5ff,
        isEnemy: true,
        leavesEmbers: isFire,
        applyBurnDuration: isFire ? 3.4 : 0,
        applyFrostStacks: isFire ? 0 : 2,
      });
      game.sound.playBombLaunch();
    } else if (pat === 'toxic_storm_field') {
      b.attackSubTimer = 0.36;
      const aimed = angleBetween(b.x, b.z, player.x, player.z);
      for (let i = 0; i < 6; i++) {
        const a = aimed + (i / 6) * Math.PI * 2;
        const el = i % 2 === 0 ? 'poison' : 'thunder';
        this._spawnBossBullet(b, a, 10.2 * bSpd, game, BOSS_ELEM_COLORS[el].main, el);
      }
      game.sound.playBow();
    } else if (pat === 'venom_volt_spiral') {
      b.attackSubTimer = 0.14;
      b.spiralAngle += 0.3;
      const arms = 2 + b.phase;
      for (let i = 0; i < arms; i++) {
        const a1 = b.spiralAngle + (i / arms) * Math.PI * 2;
        const a2 = -b.spiralAngle + (i / arms) * Math.PI * 2;
        this._spawnBossBullet(b, a1, 9.6 * bSpd, game, 0x56f07a, 'poison');
        this._spawnBossBullet(b, a2, 10.8 * bSpd, game, 0x4ceeff, 'thunder');
      }
    } else if (pat === 'rune_cage_toss') {
      b.attackSubTimer = 0.32;
      const aimed = angleBetween(b.x, b.z, player.x, player.z);
      const el = b.subTicksLeft % 2 === 0 ? 'poison' : 'thunder';
      for (let i = -1; i <= 1; i++) {
        this._spawnBossBullet(b, aimed + i * 0.22, 11.2 * bSpd, game, BOSS_ELEM_COLORS[el].main, el);
      }
      game.sound.playBow();
    } else if (pat === 'crucible_rune_ring') {
      b.attackSubTimer = 0.17;
      b.spiralAngle += 0.22;
      const elems = ['fire', 'ice', 'poison', 'thunder'];
      for (let i = 0; i < 4; i++) {
        const a = b.spiralAngle + (i * Math.PI) / 2;
        const el = elems[i];
        this._spawnBossBullet(b, a, 11.2 * bSpd, game, BOSS_ELEM_COLORS[el].main, el);
      }
    } else if (pat === 'dual_transmutation') {
      b.attackSubTimer = 0.17;
      b.spiralAngle += 0.32;
      if (b.subTicksLeft % 2 === 0) {
        // Opposing Fire + Ice spiral arms
        for (let i = 0; i < 3; i++) {
          const a1 = b.spiralAngle + (i / 3) * Math.PI * 2;
          const a2 = -b.spiralAngle + (i / 3) * Math.PI * 2;
          this._spawnBossBullet(b, a1, 9.8 * bSpd, game, 0xff5a20, 'fire');
          this._spawnBossBullet(b, a2, 9.4 * bSpd, game, 0x7ef5ff, 'ice');
        }
      } else {
        // Aimed Poison + Thunder fan
        const aimed = angleBetween(b.x, b.z, player.x, player.z);
        const count = 4 + b.phase;
        for (let i = 0; i < count; i++) {
          const off = (i / (count - 1) - 0.5) * 1.08;
          const el = i % 2 === 0 ? 'poison' : 'thunder';
          this._spawnBossBullet(b, aimed + off, 11.0 * bSpd, game, BOSS_ELEM_COLORS[el].main, el);
        }
      }
    } else if (pat === 'philosopher_barrage') {
      b.attackSubTimer = 0.28;
      const elems = ['fire', 'ice', 'poison', 'thunder'];
      const el = elems[Math.abs(b.subTicksLeft) % 4];
      const tx = player.x + randRange(-3.1, 3.1);
      const tz = player.z + randRange(-3.1, 3.1);
      game.combat.launchParabolicBomb({
        startX: b.x,
        startZ: b.z,
        targetX: tx,
        targetZ: tz,
        damage: 1,
        radius: 2.35,
        flightTime: 0.74,
        color: BOSS_ELEM_COLORS[el].main,
        telegraphColor: BOSS_ELEM_COLORS[el].trail,
        isEnemy: true,
        leavesEmbers: el === 'fire',
        applyBurnDuration: el === 'fire' ? 3.5 : 0,
        applyFrostStacks: el === 'ice' ? 2 : 0,
        applyPoisonDuration: el === 'poison' ? 5.5 : 0,
        applyShockStacks: el === 'thunder' ? 2 : 0,
      });
      game.sound.playBombLaunch();
    } else if (pat === 'prism_cataclysm') {
      b.attackSubTimer = 0.5;
      if (b.subTicksLeft === 2) {
        // Wave 1: 12-way Ice Shard star
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          this._spawnBossBullet(b, a, 10.4 * bSpd, game, 0x7ef5ff, 'ice');
        }
        game.combat.spawnShockwave(b.x, b.z, 4.2, 0x7ef5ff, 0.4);
        game.sound.playFreeze();
      } else if (b.subTicksLeft === 1) {
        // Wave 2: Live Fire Pool + Poison Cloud bracketing the player!
        const ang = angleBetween(b.x, b.z, player.x, player.z);
        game.combat.spawnHazardZone(
          'fire',
          player.x + Math.cos(ang + 0.6) * 2.1,
          player.z + Math.sin(ang + 0.6) * 2.1,
          3.0,
          4.8,
          { enemyDmg: 15 }
        );
        game.combat.spawnHazardZone(
          'poison',
          player.x + Math.cos(ang - 0.6) * 2.4,
          player.z + Math.sin(ang - 0.6) * 2.4,
          3.2,
          4.8,
          { enemyDmg: 14 }
        );
        game.sound.playExplosion(false);
      } else {
        // Wave 3: Thunder Storm Field + 14-orb gilded prismatic ring
        game.combat.spawnHazardZone('thunder', player.x, player.z, 4.5, 4.0, { enemyDmg: 24, boltInterval: 0.68 });
        const elems = ['fire', 'ice', 'poison', 'thunder'];
        for (let i = 0; i < 14; i++) {
          const a = b.spiralAngle + (i / 14) * Math.PI * 2;
          const el = elems[i % 4];
          this._spawnBossBullet(b, a, 10.6 * bSpd, game, BOSS_ELEM_COLORS[el].main, el);
        }
        game.sound.playZap();
      }
    } else if (pat === 'sandstorm_spiral') {
      // ANUBIS-KHEP: 3–4 arm golden-amber sandstorm spiral with alternating Burn embers!
      b.attackSubTimer = 0.13;
      const arms = b.phase >= 2 ? 4 : 3;
      b.spiralAngle += 0.34;
      for (let i = 0; i < arms; i++) {
        const a = b.spiralAngle + (i / arms) * Math.PI * 2;
        const isFire = i % 2 === 0 && b.phase >= 2;
        this._spawnBossBullet(
          b,
          a,
          (9.8 + b.phase * 0.5) * bSpd,
          game,
          i % 2 === 0 ? 0xffc83b : 0x38c9ff,
          isFire ? 'fire' : null
        );
      }
    } else if (pat === 'pyramid_ring') {
      // ANUBIS-KHEP: Geometric staggered golden & lapis-turquoise rings!
      b.attackSubTimer = 0.44;
      const count = 12 + b.phase * 3;
      const offset = b.subTicksLeft * 0.22;
      for (let i = 0; i < count; i++) {
        const a = offset + (i / count) * Math.PI * 2;
        const isCorner = i % 3 === 0;
        this._spawnBossBullet(
          b,
          a,
          (isCorner ? 10.2 : 8.4) * bSpd,
          game,
          isCorner ? 0x38c9ff : 0xffc83b
        );
      }
      game.sound.playBow();
    } else if (pat === 'tidal_spiral') {
      // THALASSOS-KRAKEN: Counter-rotating aquamarine & golden Frost double spiral!
      b.attackSubTimer = 0.14;
      b.spiralAngle += 0.3;
      const arms = b.phase >= 2 ? 3 : 2;
      for (let i = 0; i < arms; i++) {
        const a1 = b.spiralAngle + (i / arms) * Math.PI * 2;
        const a2 = -b.spiralAngle + (i / arms) * Math.PI * 2;
        this._spawnBossBullet(b, a1, 9.6 * bSpd, game, 0x63f5d0, 'ice');
        this._spawnBossBullet(b, a2, 8.4 * bSpd, game, 0xf2c14e);
      }
    } else if (pat === 'maelstrom_ring') {
      // THALASSOS-KRAKEN: Expanding bioluminescent Frost tidal rings!
      b.attackSubTimer = 0.42;
      const count = 12 + b.phase * 3;
      const offset = b.subTicksLeft * 0.24;
      for (let i = 0; i < count; i++) {
        const a = offset + (i / count) * Math.PI * 2;
        this._spawnBossBullet(
          b,
          a,
          (9.0 + b.phase * 0.7) * bSpd,
          game,
          i % 2 === 0 ? 0x63f5d0 : 0x8ef7ff,
          'ice'
        );
      }
      game.sound.playBow();
    } else if (pat === 'abyssal_barrage') {
      // THALASSOS-KRAKEN: Parabolic bio-jellyfish & tidal bombs alternating Frost + Shock!
      b.attackSubTimer = 0.30;
      const isShock = b.subTicksLeft % 2 === 0;
      const tx = player.x + randRange(-3.1, 3.1);
      const tz = player.z + randRange(-3.1, 3.1);
      game.combat.launchParabolicBomb({
        startX: b.x,
        startZ: b.z,
        targetX: tx,
        targetZ: tz,
        damage: 1,
        radius: 2.35,
        flightTime: 0.78,
        color: isShock ? 0xff75a0 : 0x63f5d0,
        telegraphColor: isShock ? 0x4ceeff : 0x8ef7ff,
        isEnemy: true,
        applyFrostStacks: isShock ? 0 : 2,
        applyShockStacks: isShock ? 1 : 0,
      });
      game.sound.playBombLaunch();
    } else if (pat === 'imperial_roar') {
      // KOMAINU-JADE: Wide golden-jade sonic cone roar fan!
      b.attackSubTimer = 0.32;
      const aimed = angleBetween(b.x, b.z, player.x, player.z);
      const count = 6 + b.phase;
      const spread = 1.28;
      for (let i = 0; i < count; i++) {
        const off = (i / (count - 1) - 0.5) * spread;
        this._spawnBossBullet(
          b,
          aimed + off,
          (11.0 + b.phase * 0.5) * bSpd,
          game,
          i % 2 === 0 ? 0x52f2a8 : 0xf2c14e
        );
      }
      game.sound.playBow();
    } else if (pat === 'jade_spiral') {
      // KOMAINU-JADE: Fierce 4–6 arm emerald & imperial-gold spirit spiral!
      b.attackSubTimer = 0.12;
      b.spiralAngle += 0.35;
      const arms = 4 + (b.phase >= 3 ? 2 : 0);
      for (let i = 0; i < arms; i++) {
        const a = b.spiralAngle + (i / arms) * Math.PI * 2;
        this._spawnBossBullet(
          b,
          a,
          10.4 * bSpd,
          game,
          i % 2 === 0 ? 0x52f2a8 : 0xf2c14e
        );
      }
    } else if (pat === 'dragon_pearl_breath') {
      // RYŪJIN-KAZE: Wide sweeping twin-element Celestial Fire + Lightning dragon breath!
      b.attackSubTimer = 0.28;
      const aimed = angleBetween(b.x, b.z, player.x, player.z);
      const sweepOff = Math.sin(b.subTicksLeft * 0.85) * 0.24;
      const count = 6 + b.phase;
      const spread = 1.22;
      for (let i = 0; i < count; i++) {
        const off = (i / (count - 1) - 0.5) * spread + sweepOff;
        const el = i % 2 === 0 ? 'fire' : 'thunder';
        this._spawnBossBullet(
          b,
          aimed + off,
          (11.2 + b.phase * 0.5) * bSpd,
          game,
          el === 'fire' ? 0xff5a36 : 0x63f5d0,
          el
        );
      }
      game.sound.playBow();
    } else if (pat === 'typhoon_helix') {
      // RYŪJIN-KAZE: Counter-rotating crimson-fire & turquoise-thunder double helix!
      b.attackSubTimer = 0.13;
      b.spiralAngle += 0.32;
      const arms = 2 + b.phase;
      for (let i = 0; i < arms; i++) {
        const a1 = b.spiralAngle + (i / arms) * Math.PI * 2;
        const a2 = -b.spiralAngle + (i / arms) * Math.PI * 2;
        this._spawnBossBullet(b, a1, 10.2 * bSpd, game, 0xff5a36, 'fire');
        this._spawnBossBullet(b, a2, 10.8 * bSpd, game, 0x63f5d0, 'thunder');
      }
    } else if (pat === 'cloud_lightning_judgment') {
      // RYŪJIN-KAZE: Dragon Pearl radiant turquoise & gold radial bursts during sky-lightning storm!
      b.attackSubTimer = 0.42;
      const count = 12 + b.phase * 2;
      const offset = b.subTicksLeft * 0.26;
      for (let i = 0; i < count; i++) {
        const a = offset + (i / count) * Math.PI * 2;
        const isVolt = i % 2 === 0;
        this._spawnBossBullet(
          b,
          a,
          (9.8 + b.phase * 0.6) * bSpd,
          game,
          isVolt ? 0x63f5d0 : 0xffe57f,
          isVolt ? 'thunder' : null
        );
      }
      game.sound.playZap();
    } else if (pat === 'thorn_volley_fan') {
      // COLOSO DE PÉTALOS: Wide rose-gold thorn fan!
      b.attackSubTimer = 0.34;
      const aimed = angleBetween(b.x, b.z, player.x, player.z);
      const count = 6 + b.phase;
      const spread = 1.25;
      for (let i = 0; i < count; i++) {
        const off = (i / (count - 1) - 0.5) * spread;
        this._spawnBossBullet(b, aimed + off, (10.6 + b.phase * 0.5) * bSpd, game, i % 2 === 0 ? 0xe83f8c : 0xf5c85b);
      }
      game.sound.playBow();
    } else if (pat === 'bloom_spiral') {
      // COLOSO DE PÉTALOS: 4–5 arm rose-gold floral spiral!
      b.attackSubTimer = 0.13;
      b.spiralAngle += 0.34;
      const arms = 4 + (b.phase >= 3 ? 1 : 0);
      for (let i = 0; i < arms; i++) {
        const a = b.spiralAngle + (i / arms) * Math.PI * 2;
        this._spawnBossBullet(b, a, 10.2 * bSpd, game, i % 2 === 0 ? 0xe83f8c : 0xf5c85b);
      }
    } else if (pat === 'mycelium_spore_rain') {
      // SOBERANO MICELIO: Parabolic toxic spore bombs that leave lingering poison pools!
      b.attackSubTimer = 0.32;
      const tx = player.x + randRange(-3.2, 3.2);
      const tz = player.z + randRange(-3.2, 3.2);
      game.combat.launchParabolicBomb({
        startX: b.x,
        startZ: b.z,
        targetX: tx,
        targetZ: tz,
        damage: 1,
        radius: 2.25,
        flightTime: 0.78,
        color: 0x5ef07a,
        telegraphColor: 0xc83e83,
        isEnemy: true,
        leavesPoisonPool: true,
        poisonPoolRadius: 2.1,
        poisonPoolDuration: 3.6,
        applyPoisonDuration: 5.0,
      });
      game.sound.playBombLaunch();
    } else if (pat === 'toxic_petal_ring') {
      // SOBERANO MICELIO: Alternating venom green & fuchsia rings!
      b.attackSubTimer = 0.42;
      const count = 12 + b.phase * 3;
      const offset = b.subTicksLeft * 0.22;
      for (let i = 0; i < count; i++) {
        const a = offset + (i / count) * Math.PI * 2;
        const isPoison = i % 2 === 0;
        this._spawnBossBullet(b, a, (9.2 + b.phase * 0.6) * bSpd, game, isPoison ? 0x5ef07a : 0xc83e83, isPoison ? 'poison' : null);
      }
      game.sound.playBow();
    } else if (pat === 'spore_barrage_spiral') {
      // SOBERANO MICELIO: Counter-rotating toxic-green & fuchsia double spiral!
      b.attackSubTimer = 0.14;
      b.spiralAngle += 0.3;
      const arms = 2 + b.phase;
      for (let i = 0; i < arms; i++) {
        const a1 = b.spiralAngle + (i / arms) * Math.PI * 2;
        const a2 = -b.spiralAngle + (i / arms) * Math.PI * 2;
        this._spawnBossBullet(b, a1, 9.6 * bSpd, game, 0x5ef07a, 'poison');
        this._spawnBossBullet(b, a2, 8.8 * bSpd, game, 0xc83e83);
      }
    } else if (pat === 'exploding_bloom_flowers') {
      // Accompanying aimed crimson-toxic thorn bursts while planted flowers swell!
      b.attackSubTimer = 0.42;
      const aimed = angleBetween(b.x, b.z, player.x, player.z);
      for (let i = -2; i <= 2; i++) {
        this._spawnBossBullet(b, aimed + i * 0.18, 10.4 * bSpd, game, i % 2 === 0 ? 0xe83f55 : 0x5ef07a, i % 2 === 0 ? null : 'poison');
      }
      game.sound.playBow();
    } else if (pat === 'withered_thorn_rain') {
      // CABALLERO DE LA FLOR MARCHITA: High-density geometric thorn rain + golden radial thorns!
      b.attackSubTimer = 0.28;
      const aimed = angleBetween(b.x, b.z, player.x, player.z);
      const count = 6 + b.phase;
      for (let i = 0; i < count; i++) {
        const off = (i / (count - 1) - 0.5) * 1.18 + Math.sin(b.subTicksLeft * 1.2) * 0.14;
        this._spawnBossBullet(b, aimed + off, (11.2 + b.phase * 0.5) * bSpd, game, i % 2 === 0 ? 0xe83f55 : 0xf5c85b);
      }
      if (b.subTicksLeft % 2 === 0) {
        const ringN = 8 + b.phase * 2;
        for (let k = 0; k < ringN; k++) {
          const a = b.spiralAngle + (k / ringN) * Math.PI * 2;
          this._spawnBossBullet(b, a, 8.8 * bSpd, game, 0x8876b4);
        }
      }
      game.sound.playBow();
    } else if (pat === 'withered_root_eruption') {
      // CABALLERO DE LA FLOR MARCHITA: Chains emerging rectangular thorny roots right along the player's position!
      b.attackSubTimer = 0.36;
      const rx = player.x + randRange(-1.1, 1.1);
      const rz = player.z + randRange(-1.1, 1.1);
      const pos = { x: rx, z: rz };
      game.dungeon?.resolveEntityCollision?.(pos, 0.9);
      game.combat.spawnRootEruption(pos.x, pos.z, {
        delay: 0.62,
        radius: 1.72,
        holdTime: 0.72,
      });
      // Also fire 4 burgundy-gold warning thorns from the knight!
      const aimed = angleBetween(b.x, b.z, player.x, player.z);
      for (let s = -1; s <= 1; s++) {
        this._spawnBossBullet(b, aimed + s * 0.25, 10.6 * bSpd, game, s === 0 ? 0xf5c85b : 0xe83f55);
      }
      game.sound.playTrapWarning();
    }
  }

  _fireRing(b, count, speed, offset, game) {
    for (let i = 0; i < count; i++) {
      const a = offset + (i / count) * Math.PI * 2;
      this._spawnBossBullet(b, a, speed, game);
    }
  }

  _spawnBossBullet(b, angle, speed, game, overrideColor = null, elemOverride = null) {
    const pat = b.activePattern;
    const leavesEmbers = elemOverride === 'fire';
    const frostStacks =
      elemOverride === 'ice' ||
      pat === 'frost_spiral' ||
      pat === 'blizzard_ring' ||
      pat === 'tidal_spiral' ||
      pat === 'maelstrom_ring'
        ? 1
        : 0;
    const poisonDuration = elemOverride === 'poison' || pat === 'toxic_ring' ? 4.8 : 0;
    const shockStacks =
      elemOverride === 'thunder' ||
      pat === 'nova_spiral' ||
      pat === 'crossfire_curtain' ||
      pat === 'cloud_lightning_judgment'
        ? 1
        : 0;
    const elemPal = elemOverride ? BOSS_ELEM_COLORS[elemOverride] : null;
    game.combat.spawnProjectile({
      x: b.x + Math.cos(angle) * 1.1,
      z: b.z + Math.sin(angle) * 1.1,
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed,
      radius: 0.28,
      life: 3.0,
      fromPlayer: false,
      hitsEnemies: b.poisonTimer > 0,
      shooterRef: b,
      leavesEmbers,
      frostStacks,
      poisonDuration,
      shockStacks,
      color: overrideColor || elemPal?.main || b.def.bulletColor,
      trailColor: elemPal?.trail || b.def.accentHex,
    });
  }
}
