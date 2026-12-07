// Bullet-Hell Boss Controller: 9 Unique Multi-Phase Mythic, Cosmic & Crucible Bosses/Minibosses

import * as THREE from 'three';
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

  clear() {
    if (this.boss) {
      if (this.boss.statusRig) {
        disposeStatusVfxRig(this.boss.statusRig);
        this.boss.statusRig = null;
      }
      this.scene.remove(this.boss.model.root);
      if (this.boss.dashTelegraph) {
        this.scene.remove(this.boss.dashTelegraph);
        this.boss.dashTelegraph.geometry.dispose();
        this.boss.dashTelegraph.material.dispose();
      }
      this.boss = null;
    }
  }

  spawnBoss(biomeIndex, dungeon, diffSettings, levelIndex = 2) {
    this.clear();
    const biome = getBiome(biomeIndex);
    const def = getBossDefinitionForBiome(biome?.id, biomeIndex, levelIndex);
    const model = createBossModel(def);
    const startX = 0;
    const startZ = 0;
    model.root.position.set(startX, 0, startZ);
    const statusRig = createStatusVfxRig(2.15);
    model.root.add(statusRig.root);
    this.scene.add(model.root);

    // Readable glowing floor trajectory lane before solar_dash / infernal_dash / thermo_dash!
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

    const maxHp = Math.round(def.hp * diffSettings.enemyHpMult);

    this.boss = {
      def,
      model,
      statusRig,
      dashTelegraph,
      isBoss: true,
      alive: true,
      x: startX,
      z: startZ,
      radius: def.radius,
      hp: maxHp,
      maxHp,
      phase: 1,
      patternIdx: 0,
      patternTimer: 1.4, // Brief grace period on room entry
      attackSubTimer: 0,
      subTicksLeft: 0,
      spiralAngle: 0,
      dashVec: null,
      dashWindup: 0,
      dashRemaining: 0,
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

      applyKnockback(dirX, dirZ, distance, dungeon) {
        // Bosses & Minibosses heavily resist knockback: only massive AoE blasts (>= 2.0m) budge them slightly (14%, max 0.65m)
        if (!this.alive || distance < 2.0 || this.dashRemaining > 0 || this.rootTimer > 0) return 0;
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
        // Bosses resist stuns partially so they never freeze permanently
        this.stunTimer = Math.max(this.stunTimer, duration * 0.35);
      },
      applySlow(duration) {
        this.slowTimer = Math.max(this.slowTimer, duration * 0.55);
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
        this.slowTimer = Math.max(this.slowTimer, slowDuration * 0.6);
        if (this.freezeTimer > 0) return false;
        const shouldFreeze = forceFreeze || (this.freezeImmuneTimer <= 0 && this.frostStacks + stacks >= 3);
        if (shouldFreeze && (forceFreeze || this.freezeImmuneTimer <= 0)) {
          this.frostStacks = 0;
          this.frostDecayTimer = 0;
          this.freezeTimer = Math.max(this.freezeTimer, Math.min(1.15, freezeDuration));
          this.freezeImmuneTimer = this.freezeTimer + 3.4;
          if (this.dashTelegraph) this.dashTelegraph.visible = false;
          this.dashWindup = 0;
          this.dashRemaining = 0;
          if (game) {
            game.sound.playFreeze();
            game.combat.spawnShockwave(this.x, this.z, 3.2, 0x7ef5ff, 0.34);
            game.combat.spawnParticles(this.x, 1.8, this.z, 0xb8f8ff, 14, 6.2, 1.15);
            game.spawnFloatingText(this.x, 3.3, this.z, '🧊 ¡CONGELADO!', 'shield');
          }
          return true;
        }
        this.frostStacks = Math.min(2, this.frostStacks + stacks);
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
        const shouldRoot = forceRoot || (this.rootImmuneTimer <= 0 && this.shockStacks + stacks >= 4);
        if (shouldRoot && (forceRoot || this.rootImmuneTimer <= 0)) {
          this.shockStacks = 0;
          this.shockDecayTimer = 0;
          this.rootTimer = Math.max(this.rootTimer, Math.min(1.0, rootDuration));
          this.rootImmuneTimer = this.rootTimer + 3.0;
          if (this.dashTelegraph) this.dashTelegraph.visible = false;
          this.dashWindup = 0;
          this.dashRemaining = 0;
          if (game) {
            game.sound.playRoot();
            game.combat.spawnShockwave(this.x, this.z, 3.2, 0x4ceeff, 0.34);
            game.combat.spawnParticles(this.x, 1.1, this.z, 0xffe57f, 14, 6.2, 1.1);
            game.spawnFloatingText(this.x, 3.3, this.z, '⚡ ¡ROOTEADO!', 'info');
          }
          return true;
        }
        this.shockStacks = Math.min(3, this.shockStacks + stacks);
        this.shockDecayTimer = 5.5;
        if (game) game.combat.spawnParticles(this.x, 1.6, this.z, 0x4ceeff, 5, 4.2, 0.85);
        return false;
      },
      applyShadowMark(duration) {
        this.shadowMarkTimer = Math.max(this.shadowMarkTimer, duration);
      },
      takeDamage: (amount, game) => this._damageBoss(amount, game),
    };

    return this.boss;
  }

  _damageBoss(amount, game) {
    const b = this.boss;
    if (!b || !b.alive) return false;
    b.hp = Math.max(0, b.hp - amount);
    b.hitFlashTimer = 0.08;
    b.hitPopTimer = 0.09;
    setHitFlash(b.model.body, true);

    // Phase transitions: Minibosses use 2 phases (<50%), Tier 4 Final Boss uses 3 phases (<65% / <30%), standard bosses <60% / <30%
    const hpRatio = b.hp / b.maxHp;
    const p2Thresh = b.def.isMiniboss ? 0.5 : b.def.isTier4FinalBoss ? 0.65 : 0.6;
    if (b.phase === 1 && hpRatio <= p2Thresh) {
      b.phase = 2;
      const p2Label = b.def.isMiniboss
        ? `${b.def.name} · ¡SOBRECARGA RÚNICA!`
        : b.def.isTier4FinalBoss
        ? `${b.def.name} · ¡FASE II: RESONANCIA PRISMÁTICA!`
        : `${b.def.name} · ¡FASE II!`;
      game.showAnnouncement(p2Label);
      game.addZoomPunch(-2.4);
      game.addShake(0.45);
      game.triggerHitStop(0.05);
      game.combat.spawnShockwave(b.x, b.z, 6.5, b.def.accentHex, 0.5);
    } else if (!b.def.isMiniboss && b.phase === 2 && hpRatio <= 0.3) {
      b.phase = 3;
      const p3Label = b.def.isTier4FinalBoss
        ? `${b.def.name} · ¡FASE III: CATACLISMO DEL CRISOL!`
        : `${b.def.name} · ¡FURIA FINAL!`;
      game.showAnnouncement(p3Label);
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
      return true;
    }
    return false;
  }

  update(dt, player, dungeon, diffSettings, game) {
    const b = this.boss;
    if (!b || !b.alive || !player.alive) return;
    b.animTime += dt;

    if (b.hitFlashTimer > 0) {
      b.hitFlashTimer -= dt;
      if (b.hitFlashTimer <= 0) setHitFlash(b.model.body, false);
    }
    if (b.shadowMarkTimer > 0) {
      b.shadowMarkTimer = Math.max(0, b.shadowMarkTimer - dt);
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

    // Burn DoT (10 dmg every 0.6s)
    if (b.burnTimer > 0) {
      b.burnTimer = Math.max(0, b.burnTimer - dt);
      b.burnTick -= dt;
      if (b.burnTick <= 0) {
        b.burnTick = 0.6;
        b.takeDamage(10, game);
        game.spawnFloatingText(b.x, 2.9, b.z, '🔥 10', 'dmg');
        if (!b.alive) return;
      }
    }

    // Poison DoT (9 dmg every 0.65s + boss shots gain hitsEnemies friendly fire against own minions!)
    if (b.poisonTimer > 0) {
      b.poisonTimer = Math.max(0, b.poisonTimer - dt);
      b.poisonTick -= dt;
      if (b.poisonTick <= 0) {
        b.poisonTick = 0.65;
        b.takeDamage(9, game);
        game.spawnFloatingText(b.x, 3.05, b.z, '☠️ 9', 'heal');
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

    // Orbiters & hover animation
    b.model.orbiters.rotation.y += dt * (1.2 + b.phase * 0.65);
    b.model.body.position.y = Math.sin(b.animTime * 2.8) * 0.14;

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

    // Contact damage if player or Shadow Clones touch boss directly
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

      // Leave bullet trail during dash (thermo_dash fires Fire on left flank & Ice on right flank!)
      b.attackSubTimer -= dt;
      if (b.attackSubTimer <= 0) {
        b.attackSubTimer = 0.13;
        const perp = Math.atan2(b.dashVec.z, b.dashVec.x) + Math.PI / 2;
        const isThermoDash = b.activePattern === 'thermo_dash';
        for (const s of [-1, 1]) {
          const isFireSide = isThermoDash && s === -1;
          const isIceSide = isThermoDash && s === 1;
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
            color: isFireSide ? 0xff5a20 : isIceSide ? 0x7ef5ff : b.def.bulletColor,
            trailColor: isFireSide ? 0xffd15c : isIceSide ? 0xd6fbff : b.def.accentHex,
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

    if (pat === 'solar_spiral' || pat === 'frost_spiral' || pat === 'double_spiral' || pat === 'nova_spiral') {
      b.subTicksLeft = 9 + b.phase * 3;
      b.attackSubTimer = 0.16;
      b.patternTimer = 2.0;
    } else if (pat === 'sunburst_ring' || pat === 'toxic_ring' || pat === 'blizzard_ring' || pat === 'spectral_ring') {
      b.subTicksLeft = 2 + b.phase;
      b.attackSubTimer = 0.42;
      b.patternTimer = 2.1;
    } else if (pat === 'sweeping_fan' || pat === 'petal_waves') {
      b.subTicksLeft = 4 + b.phase;
      b.attackSubTimer = 0.34;
      b.patternTimer = 1.9;
    } else if (pat === 'crossfire_curtain') {
      b.subTicksLeft = 10 + b.phase * 2;
      b.attackSubTimer = 0.18;
      b.patternTimer = 2.2;
    } else if (pat === 'meteor_barrage' || pat === 'plasma_barrage') {
      b.subTicksLeft = 4 + b.phase * 2;
      b.attackSubTimer = 0.32;
      b.patternTimer = 2.3;
    } else if (
      pat === 'solar_dash' ||
      pat === 'infernal_dash' ||
      pat === 'glacial_dash' ||
      pat === 'shadow_dash' ||
      pat === 'plasma_dash' ||
      pat === 'thermo_dash'
    ) {
      const ang = angleBetween(b.x, b.z, player.x, player.z);
      const spd = (pat === 'thermo_dash' ? 16.0 : 14.5) + b.phase * 1.5;
      b.dashVec = { x: Math.cos(ang) * spd, z: Math.sin(ang) * spd };
      b.dashWindup = 0.42;
      b.dashRemaining = 0;
      b.patternTimer = 1.85;
      game.sound.playTrapWarning();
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
    const frostStacks = elemOverride === 'ice' || pat === 'frost_spiral' || pat === 'blizzard_ring' ? 1 : 0;
    const poisonDuration = elemOverride === 'poison' || pat === 'toxic_ring' ? 4.8 : 0;
    const shockStacks = elemOverride === 'thunder' || pat === 'nova_spiral' || pat === 'crossfire_curtain' ? 1 : 0;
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
