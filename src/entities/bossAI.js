// Bullet-Hell Boss Controller: 6 Unique Multi-Phase Mythic & Cosmic Bosses (1 per Biome)

import * as THREE from 'three';
import { getBossDefinitionForBiome } from '../data/enemies.js';
import { getBiome } from '../world/biomes.js';
import { createBossModel, setHitFlash } from './models.js';
import { dist2D, angleBetween, randRange } from '../core/math.js';

export class BossController {
  constructor(scene) {
    this.scene = scene;
    this.boss = null;
  }

  clear() {
    if (this.boss) {
      this.scene.remove(this.boss.model.root);
      if (this.boss.dashTelegraph) {
        this.scene.remove(this.boss.dashTelegraph);
        this.boss.dashTelegraph.geometry.dispose();
        this.boss.dashTelegraph.material.dispose();
      }
      this.boss = null;
    }
  }

  spawnBoss(biomeIndex, dungeon, diffSettings) {
    this.clear();
    const biome = getBiome(biomeIndex);
    const def = getBossDefinitionForBiome(biome?.id, biomeIndex);
    const model = createBossModel(def);
    const startX = 0;
    const startZ = 0;
    model.root.position.set(startX, 0, startZ);
    this.scene.add(model.root);

    // Readable glowing floor trajectory lane before solar_dash / infernal_dash!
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
      shadowMarkTimer: 0,
      animTime: 0,
      activePattern: null,

      applyStun(duration) {
        // Bosses resist stuns partially so they never freeze permanently
        this.stunTimer = Math.max(this.stunTimer, duration * 0.35);
      },
      applySlow(duration) {
        this.slowTimer = Math.max(this.slowTimer, duration * 0.5);
      },
      applyBurn(duration) {
        this.burnTimer = Math.max(this.burnTimer, duration);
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

    // Phase transitions at 60% and 30% HP!
    const hpRatio = b.hp / b.maxHp;
    if (b.phase === 1 && hpRatio <= 0.6) {
      b.phase = 2;
      game.showAnnouncement(`${b.def.name} · ¡FASE II!`);
      game.addZoomPunch(-2.4);
      game.addShake(0.45);
      game.triggerHitStop(0.05);
      game.combat.spawnShockwave(b.x, b.z, 6.5, b.def.accentHex, 0.5);
    } else if (b.phase === 2 && hpRatio <= 0.3) {
      b.phase = 3;
      game.showAnnouncement(`${b.def.name} · ¡FURIA FINAL!`);
      game.addZoomPunch(-3.0);
      game.addShake(0.6);
      game.triggerHitStop(0.055);
      game.combat.spawnShockwave(b.x, b.z, 8.0, 0xff3b5c, 0.55);
    }

    if (b.hp <= 0) {
      b.alive = false;
      if (b.dashTelegraph) b.dashTelegraph.visible = false;
      game.onBossDefeated(b);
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

    if (b.burnTimer > 0) {
      b.burnTimer -= dt;
      b.burnTick -= dt;
      if (b.burnTick <= 0) {
        b.burnTick = 0.6;
        b.takeDamage(8, game);
        game.spawnFloatingText(b.x, 2.8, b.z, '8', 'dmg');
        if (!b.alive) return;
      }
    }

    // Orbiters & hover animation
    b.model.orbiters.rotation.y += dt * (1.2 + b.phase * 0.65);
    b.model.body.position.y = Math.sin(b.animTime * 2.8) * 0.14;

    if (b.stunTimer > 0) {
      b.stunTimer -= dt;
      return;
    }

    const slowMult = b.slowTimer > 0 ? 0.68 : 1.0;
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

    // Readable Dash Windup Telegraph (0.42s red-gold floor lane before rocket dash!)
    if (b.dashWindup > 0 && b.dashVec) {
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

    // Active Dash Movement
    if (b.dashRemaining > 0 && b.dashVec) {
      b.dashRemaining -= dt;
      b.x += b.dashVec.x * dt * slowMult;
      b.z += b.dashVec.z * dt * slowMult;
      dungeon.resolveEntityCollision(b, b.radius);

      // Leave bullet trail during dash
      b.attackSubTimer -= dt;
      if (b.attackSubTimer <= 0) {
        b.attackSubTimer = 0.13;
        const perp = Math.atan2(b.dashVec.z, b.dashVec.x) + Math.PI / 2;
        for (const s of [-1, 1]) {
          game.combat.spawnProjectile({
            x: b.x,
            z: b.z,
            vx: Math.cos(perp) * 5.2 * s * diffSettings.bulletSpeedMult,
            vz: Math.sin(perp) * 5.2 * s * diffSettings.bulletSpeedMult,
            radius: 0.26,
            life: 2.0,
            fromPlayer: false,
            color: b.def.bulletColor,
            trailColor: b.def.accentHex,
          });
        }
      }
      b.model.root.position.set(b.x, 0, b.z);
      return;
    }

    // Standard boss drift toward comfortable arena distance
    const dist = dist2D(b.x, b.z, player.x, player.z);
    if (dist > 6.5) {
      const spd = b.def.speed * slowMult * phaseSpeed * 0.72;
      b.x += Math.cos(angleToPlayer) * spd * dt;
      b.z += Math.sin(angleToPlayer) * spd * dt;
      dungeon.resolveEntityCollision(b, b.radius);
    }

    // Pattern Execution & Scheduling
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
      pat === 'plasma_dash'
    ) {
      const ang = angleBetween(b.x, b.z, player.x, player.z);
      const spd = 14.5 + b.phase * 1.5;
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
      });
      game.sound.playBombLaunch();
    }
  }

  _fireRing(b, count, speed, offset, game) {
    for (let i = 0; i < count; i++) {
      const a = offset + (i / count) * Math.PI * 2;
      this._spawnBossBullet(b, a, speed, game);
    }
  }

  _spawnBossBullet(b, angle, speed, game, overrideColor = null) {
    game.combat.spawnProjectile({
      x: b.x + Math.cos(angle) * 1.1,
      z: b.z + Math.sin(angle) * 1.1,
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed,
      radius: 0.28,
      life: 3.0,
      fromPlayer: false,
      color: overrideColor || b.def.bulletColor,
      trailColor: b.def.accentHex,
    });
  }
}
