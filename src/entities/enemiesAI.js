// Enemy Manager & AI: Clear Basic Melee, Basic Archer, and Light Elite Variants

import * as THREE from 'three';
import { ENEMY_TYPES } from '../data/enemies.js';
import { getBiome } from '../world/biomes.js';
import { createEnemyModel, setHitFlash } from './models.js';
import { dist2D, angleBetween, randRange, pickRandom } from '../core/math.js';

export class Enemy {
  constructor(def, x, z, diffSettings, biomeIndex, scene) {
    this.def = def;
    this.x = x;
    this.z = z;
    this.radius = def.radius;
    this.isBoss = false;

    const biomeScale = 1 + biomeIndex * 0.28;
    this.maxHp = Math.round(def.hp * biomeScale * diffSettings.enemyHpMult);
    this.hp = this.maxHp;
    this.alive = true;

    this.facingAngle = Math.PI / 2;
    this.state = 'chase'; // 'chase' | 'windup' | 'lunge' | 'cooldown'
    this.stateTimer = randRange(0.4, 1.0);
    this.lungeDirX = 0;
    this.lungeDirZ = 0;
    this.lungeHitDone = false;

    this.stunTimer = 0;
    this.slowTimer = 0;
    this.burnTimer = 0;
    this.burnTick = 0;
    this.hitFlashTimer = 0;
    this.hitPopTimer = 0;
    this.spawnTimer = 0.28;
    this.baseScale = def.scale || 1.0;
    this.animTime = Math.random() * 10;

    this.scene = scene;
    this.model = createEnemyModel(def);
    this.model.root.position.set(x, 0, z);
    this.model.body.scale.setScalar(this.baseScale * 0.2);
    this.scene.add(this.model.root);

    // Visible laser sight telegraph line for archers
    const isArcher = def.category === 'archer' || def.behavior === 'archer';
    if (isArcher) {
      const lineGeo = new THREE.PlaneGeometry(1, 0.14);
      lineGeo.rotateX(-Math.PI / 2);
      lineGeo.translate(0.5, 0, 0);
      const lineMat = new THREE.MeshBasicMaterial({
        color: 0xff3b5c,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.aimLine = new THREE.Mesh(lineGeo, lineMat);
      this.aimLine.position.y = 0.14;
      this.scene.add(this.aimLine);
    } else {
      this.aimLine = null;
    }
  }

  applyStun(duration) {
    this.stunTimer = Math.max(this.stunTimer, duration);
    if (this.state === 'windup' || this.state === 'lunge') {
      this.state = 'chase';
      this.stateTimer = 0.5;
    }
  }

  applySlow(duration) {
    this.slowTimer = Math.max(this.slowTimer, duration);
  }

  applyBurn(duration) {
    this.burnTimer = Math.max(this.burnTimer, duration);
  }

  takeDamage(amount, game) {
    if (!this.alive) return false;
    this.hp -= amount;
    this.hitFlashTimer = 0.1;
    this.hitPopTimer = 0.12;
    setHitFlash(this.model.body, true);

    const ratio = Math.max(0, this.hp / this.maxHp);
    this.model.hpFill.scale.x = Math.max(0.001, ratio);
    this.model.hpFill.position.x = -(1 - ratio) * 0.51 * (this.def.scale || 1);

    if (this.hp <= 0) {
      this.alive = false;
      game.onEnemyKilled(this);
      this.dispose();
      return true;
    }
    return false;
  }

  dispose() {
    this.scene.remove(this.model.root);
    if (this.aimLine) {
      this.scene.remove(this.aimLine);
      this.aimLine.geometry.dispose();
      this.aimLine.material.dispose();
      this.aimLine = null;
    }
  }

  update(dt, player, dungeon, diffSettings, game) {
    if (!this.alive || !player.alive) return;
    this.animTime += dt;

    // Smooth spawn-in telegraph scale pop
    if (this.spawnTimer > 0) {
      this.spawnTimer = Math.max(0, this.spawnTimer - dt);
      const t = 1 - this.spawnTimer / 0.28;
      const overshoot = t < 0.7 ? (t / 0.7) * 1.12 : 1.12 - ((t - 0.7) / 0.3) * 0.12;
      this.model.body.scale.setScalar(this.baseScale * Math.max(0.2, overshoot));
      if (this.spawnTimer > 0.08) return;
    } else if (this.hitPopTimer > 0) {
      this.hitPopTimer = Math.max(0, this.hitPopTimer - dt);
      const p = this.hitPopTimer / 0.12;
      this.model.body.scale.set(
        this.baseScale * (1 + p * 0.16),
        this.baseScale * (1 - p * 0.13),
        this.baseScale * (1 + p * 0.16)
      );
    } else {
      this.model.body.scale.setScalar(this.baseScale);
    }

    // Hit flash reset
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) setHitFlash(this.model.body, false);
    }

    // Burn DoT
    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      this.burnTick -= dt;
      if (this.burnTick <= 0) {
        this.burnTick = 0.6;
        this.takeDamage(7, game);
        game.spawnFloatingText(this.x, 1.9, this.z, '7', 'dmg');
        game.combat.spawnParticles(this.x, 0.9, this.z, 0xff6b2b, 3, 2.5, 0.7);
        if (!this.alive) return;
      }
    }

    // Seleneira passive cover detection ring
    const inCover = dungeon.isInsideBush(this.x, this.z) || !dungeon.hasLineOfSight(player.x, player.z, this.x, this.z);
    if (player.godId === 'seleneira' && inCover) {
      this.model.detectRing.material.opacity = 0.72;
      this.model.detectRing.rotation.z += dt * 3;
    } else {
      this.model.detectRing.material.opacity = 0;
    }

    // Stun check
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.model.telegraphRing.material.opacity = 0;
      if (this.aimLine) this.aimLine.material.opacity = 0;
      this.model.body.position.x = Math.sin(this.animTime * 40) * 0.08;
      return;
    } else {
      this.model.body.position.x = 0;
    }

    const slowMult = this.slowTimer > 0 ? 0.55 : 1.0;
    if (this.slowTimer > 0) this.slowTimer -= dt;

    const dist = dist2D(this.x, this.z, player.x, player.z);
    const angleToPlayer = angleBetween(this.x, this.z, player.x, player.z);
    const isArcher = this.def.category === 'archer' || this.def.behavior === 'archer';

    if (isArcher) {
      this._updateArcherAI(dt, player, dungeon, dist, angleToPlayer, slowMult, diffSettings, game);
    } else {
      this._updateMeleeAI(dt, player, dungeon, dist, angleToPlayer, slowMult, diffSettings, game);
    }

    // Apply visuals
    this.model.root.position.set(this.x, 0, this.z);
    this.model.body.rotation.y = Math.PI / 2 - this.facingAngle;
    this.model.body.position.y = Math.abs(Math.sin(this.animTime * 6.0)) * 0.09;
    // Billboard HP bar toward camera
    this.model.hpBg.lookAt(game.camera.position);
  }

  _updateMeleeAI(dt, player, dungeon, dist, angleToPlayer, slowMult, diffSettings, game) {
    this.stateTimer -= dt;
    this.model.telegraphRing.material.opacity = 0;

    if (this.state === 'chase') {
      this.facingAngle = angleToPlayer;
      if (dist > this.def.attackRange * 0.85) {
        const spd = this.def.speed * slowMult;
        this.x += Math.cos(angleToPlayer) * spd * dt;
        this.z += Math.sin(angleToPlayer) * spd * dt;
        dungeon.resolveEntityCollision(this, this.radius);
      }
      if (dist <= this.def.attackRange && this.stateTimer <= 0) {
        this.state = 'windup';
        this.stateTimer = this.def.windupTime / diffSettings.enemyFireRateMult;
        this.lungeDirX = Math.cos(angleToPlayer);
        this.lungeDirZ = Math.sin(angleToPlayer);
      }
    } else if (this.state === 'windup') {
      // Clear red telegraph warning before lunge
      this.model.telegraphRing.material.opacity = 0.85;
      this.model.telegraphRing.scale.setScalar(1.0 + Math.sin(this.animTime * 28) * 0.14);
      if (this.stateTimer <= 0) {
        this.state = 'lunge';
        this.stateTimer = this.def.lungeDuration;
        this.lungeHitDone = false;
      }
    } else if (this.state === 'lunge') {
      const spd = this.def.lungeSpeed * slowMult;
      this.x += this.lungeDirX * spd * dt;
      this.z += this.lungeDirZ * spd * dt;
      dungeon.resolveEntityCollision(this, this.radius);

      if (!this.lungeHitDone && dist2D(this.x, this.z, player.x, player.z) <= this.radius + player.radius + 0.35) {
        this.lungeHitDone = true;
        player.takeHit(game);
      }

      if (this.stateTimer <= 0) {
        // Elite Guardian emits small shockwave ring at end of slam
        if (this.def.shockwaveRing) {
          game.combat.spawnShockwave(this.x, this.z, 2.3, 0xffbe0b, 0.3);
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            game.combat.spawnProjectile({
              x: this.x,
              z: this.z,
              vx: Math.cos(a) * 8.2 * diffSettings.bulletSpeedMult,
              vz: Math.sin(a) * 8.2 * diffSettings.bulletSpeedMult,
              radius: 0.22,
              life: 1.4,
              fromPlayer: false,
              color: 0xffbe0b,
              trailColor: 0xff5a1f,
            });
          }
        }
        this.state = 'chase';
        this.stateTimer = this.def.attackCooldown / diffSettings.enemyFireRateMult;
      }
    }
  }

  _updateArcherAI(dt, player, dungeon, dist, angleToPlayer, slowMult, diffSettings, game) {
    this.stateTimer -= dt;
    this.model.telegraphRing.material.opacity = 0;
    if (this.aimLine) this.aimLine.material.opacity = 0;

    if (this.state === 'chase') {
      this.facingAngle = angleToPlayer;
      const spd = this.def.speed * slowMult;

      // Maintain tactical range: retreat if too close, advance if too far, strafe smoothly
      if (dist < this.def.minDist) {
        this.x -= Math.cos(angleToPlayer) * spd * dt;
        this.z -= Math.sin(angleToPlayer) * spd * dt;
      } else if (dist > this.def.preferredDist + 1.5) {
        this.x += Math.cos(angleToPlayer) * spd * dt;
        this.z += Math.sin(angleToPlayer) * spd * dt;
      } else {
        const strafe = angleToPlayer + Math.PI / 2;
        this.x += Math.cos(strafe) * spd * 0.55 * dt;
        this.z += Math.sin(strafe) * spd * 0.55 * dt;
      }
      dungeon.resolveEntityCollision(this, this.radius);

      if (this.stateTimer <= 0 && dungeon.hasLineOfSight(this.x, this.z, player.x, player.z)) {
        this.state = 'windup';
        this.stateTimer = this.def.windupTime / diffSettings.enemyFireRateMult;
        this.facingAngle = angleToPlayer;
      }
    } else if (this.state === 'windup') {
      // Lock aim slightly early so player can skillfully dodge the telegraphed laser sight!
      if (this.stateTimer > 0.2) this.facingAngle = angleToPlayer;
      this.model.telegraphRing.material.opacity = 0.72;
      if (this.aimLine) {
        this.aimLine.position.set(this.x, 0.14, this.z);
        this.aimLine.rotation.y = -this.facingAngle;
        this.aimLine.scale.set(Math.min(13, dist + 2), 1, 1);
        this.aimLine.material.opacity = 0.65;
      }

      if (this.stateTimer <= 0) {
        this._fireArcherShot(diffSettings, game);
        this.state = 'chase';
        this.stateTimer = this.def.attackCooldown / diffSettings.enemyFireRateMult;
      }
    }
  }

  _fireArcherShot(diffSettings, game) {
    const spd = this.def.projectileSpeed * diffSettings.bulletSpeedMult;
    const col = this.def.projectileColor || 0xff7b29;

    if (this.def.ringBurstCount) {
      // Ember Caster radial ring + aimed shot
      for (let i = 0; i < this.def.ringBurstCount; i++) {
        const a = this.facingAngle + (i / this.def.ringBurstCount) * Math.PI * 2;
        game.combat.spawnProjectile({
          x: this.x,
          z: this.z,
          vx: Math.cos(a) * spd * 0.85,
          vz: Math.sin(a) * spd * 0.85,
          radius: 0.25,
          life: 2.0,
          fromPlayer: false,
          color: col,
          trailColor: 0xffd15c,
        });
      }
    } else if (this.def.fanCount) {
      const spreadRad = ((this.def.fanSpreadDeg || 24) * Math.PI) / 180;
      for (let i = 0; i < this.def.fanCount; i++) {
        const off = (i / (this.def.fanCount - 1) - 0.5) * spreadRad;
        const a = this.facingAngle + off;
        game.combat.spawnProjectile({
          x: this.x + Math.cos(a) * 0.6,
          z: this.z + Math.sin(a) * 0.6,
          vx: Math.cos(a) * spd,
          vz: Math.sin(a) * spd,
          radius: 0.24,
          life: 2.2,
          fromPlayer: false,
          color: col,
          trailColor: 0xffffff,
        });
      }
    } else {
      // Crisp basic archer arrow
      game.combat.spawnProjectile({
        x: this.x + Math.cos(this.facingAngle) * 0.6,
        z: this.z + Math.sin(this.facingAngle) * 0.6,
        vx: Math.cos(this.facingAngle) * spd,
        vz: Math.sin(this.facingAngle) * spd,
        radius: 0.24,
        life: 2.3,
        fromPlayer: false,
        color: col,
        trailColor: 0xffe08a,
      });
    }
    game.sound.playBow();
  }
}

export class EnemyManager {
  constructor(scene) {
    this.scene = scene;
    this.enemies = [];
  }

  clearAll() {
    for (const e of this.enemies) {
      if (e.alive) e.dispose();
    }
    this.enemies.length = 0;
  }

  spawnRoomEnemies(dungeon, biomeIndex, levelIndex, diffSettings) {
    this.clearAll();
    if (dungeon.isBossRoom || dungeon.cleared) return;

    const biome = getBiome(biomeIndex);
    const [minC, maxC] = biome.enemyCountRange || [3, 5];
    const levelBonus = levelIndex; // +0 on X-1, +1 on X-2, +2 on X-3
    const randomCount =
      Math.floor(randRange(minC, maxC + 1)) + levelBonus + (diffSettings.extraEnemies || 0);

    const points = [...dungeon.spawnPoints].sort(() => Math.random() - 0.5);
    const spawnTotal = Math.min(Math.max(2, randomCount), points.length);

    // Scale elite weights (tougher early presence + amplified on Torment III-V & high Tower cycles!)
    const eliteMult = diffSettings.eliteWeightMult || 1.0;
    const weightedPool = biome.enemyPool.map((entry) => {
      const def = ENEMY_TYPES[entry.id];
      let w = entry.weight;
      if (def.isElite) {
        if (biomeIndex === 0 && levelIndex === 0 && eliteMult <= 1.0) w *= 0.55;
        else w *= eliteMult;
      }
      return { id: entry.id, weight: w };
    });

    const pickWeighted = () => {
      let total = 0;
      for (const item of weightedPool) total += item.weight;
      let roll = Math.random() * total;
      for (const item of weightedPool) {
        roll -= item.weight;
        if (roll <= 0) return item.id;
      }
      return weightedPool[0].id;
    };

    for (let i = 0; i < spawnTotal; i++) {
      const pt = points[i];
      const typeId = pickWeighted();
      const def = ENEMY_TYPES[typeId];
      if (!def) continue;
      this.enemies.push(new Enemy(def, pt.x, pt.z, diffSettings, biomeIndex, this.scene));
    }
  }

  spawnMinion(typeId, x, z, diffSettings, biomeIndex) {
    if (this.enemies.filter((e) => e.alive).length >= 6) return;
    const fallbackId = biomeIndex === 0 ? 'olympus_melee' : biomeIndex === 1 ? 'spore_melee' : 'forge_melee';
    const def = ENEMY_TYPES[typeId] || ENEMY_TYPES[fallbackId];
    const e = new Enemy(def, x, z, diffSettings, biomeIndex, this.scene);
    e.maxHp = Math.round(e.maxHp * 0.55);
    e.hp = e.maxHp;
    this.enemies.push(e);
  }

  /**
   * Spawns an intense wave for the standalone Blood Challenge special room (Wave 1 or Wave 2).
   * Higher enemy count than normal combat rooms with guaranteed biome Elites!
   */
  spawnBloodChallengeWave(dungeon, biomeIndex, waveNum, diffSettings, playerPos = null) {
    this.clearAll();
    const biome = getBiome(biomeIndex);
    const elites = biome.enemyPool.filter((e) => ENEMY_TYPES[e.id]?.isElite);
    const normals = biome.enemyPool.filter((e) => !ENEMY_TYPES[e.id]?.isElite);

    const baseCount = (waveNum === 1 ? 6 : 7) + biomeIndex * 2 + (diffSettings.extraEnemies || 0);
    const guaranteedElites = waveNum === 1 ? 1 + (biomeIndex >= 2 ? 1 : 0) : 2 + (biomeIndex >= 1 ? 1 : 0);

    // Pick spawn points safely away from player's current position so Wave 2 never spawns on top of the player
    let points = [...dungeon.spawnPoints];
    if (playerPos) {
      const safe = points.filter((pt) => dist2D(pt.x, pt.z, playerPos.x, playerPos.z) >= 4.6);
      if (safe.length >= 4) points = safe;
    }
    points.sort(() => Math.random() - 0.5);

    const spawnTotal = Math.min(Math.max(4, baseCount), points.length);
    for (let i = 0; i < spawnTotal; i++) {
      const pt = points[i];
      let chosenId;
      if (i < guaranteedElites && elites.length > 0) {
        chosenId = pickRandom(elites).id;
      } else {
        const useElite = elites.length > 0 && Math.random() < (waveNum === 2 ? 0.34 : 0.22);
        chosenId = useElite ? pickRandom(elites).id : pickRandom(normals)?.id || biome.enemyPool[0].id;
      }
      const def = ENEMY_TYPES[chosenId];
      if (!def) continue;
      this.enemies.push(new Enemy(def, pt.x, pt.z, diffSettings, biomeIndex, this.scene));
    }
  }

  getAliveCount() {
    let n = 0;
    for (const e of this.enemies) if (e.alive) n++;
    return n;
  }

  update(dt, player, dungeon, diffSettings, game) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.enemies.splice(i, 1);
        continue;
      }
      e.update(dt, player, dungeon, diffSettings, game);
    }

    // Soft enemy-to-enemy separation so enemies never stack on top of each other
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const minD = a.radius + b.radius + 0.15;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.0001 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = (minD - d) * 0.45;
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
          dungeon.resolveEntityCollision(a, a.radius);
          dungeon.resolveEntityCollision(b, b.radius);
        }
      }
    }
  }
}
