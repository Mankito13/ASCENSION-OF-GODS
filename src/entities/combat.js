// Pooled Combat System: Projectiles, Parabolic Bombs, Melee Arcs, Piercing Beams,
// Crits (+ enemy-type crit effect hooks), Particles, Shockwaves, Pickups, Embers & Sacred Tree.

import * as THREE from 'three';
import { ObjectPool } from '../core/pool.js';
import { PLAYER_CONFIG } from '../core/constants.js';
import { createSacredTreeMesh, addOutline, INK_HEX } from './models.js';
import {
  isPointInCone,
  pointToSegmentDistSq,
  dist2D,
  randRange,
  angleBetween,
} from '../core/math.js';

export class CombatSystem {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;

    this.bombs = [];
    this.embers = [];
    this.trees = [];
    this.vfxTransient = []; // Short-lived beams and slash arcs

    this._initPools();
  }

  _initPools() {
    // 1) Projectiles Pool (player + enemy + boss bullets) — faceted + dark navy outline
    const projGeo = new THREE.IcosahedronGeometry(0.30, 0);
    const trailGeo = new THREE.ConeGeometry(0.20, 0.92, 5);
    trailGeo.rotateX(-Math.PI / 2);
    trailGeo.translate(0, 0, -0.46);

    this.projectilePool = new ObjectPool(
      () => {
        const g = new THREE.Group();
        const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const trailMat = new THREE.MeshBasicMaterial({
          color: 0xffd15c,
          transparent: true,
          opacity: 0.62,
        });
        const core = addOutline(new THREE.Mesh(projGeo, coreMat), 0.055, INK_HEX);
        const trail = new THREE.Mesh(trailGeo, trailMat);
        g.add(core, trail);
        g.visible = false;
        this.scene.add(g);
        return {
          mesh: g,
          core,
          trail,
          x: 0,
          z: 0,
          startX: 0,
          startZ: 0,
          vx: 0,
          vz: 0,
          radius: 0.25,
          life: 0,
          fromPlayer: true,
          damage: 20,
          critChance: 0.1,
          critMult: 1.8,
          pierce: 0,
          bounces: 0,
          slowDuration: 0,
          leavesEmbers: false,
          weaponRef: null,
          hitIds: new Set(),
        };
      },
      (p, cfg) => {
        p.x = cfg.x;
        p.z = cfg.z;
        p.startX = cfg.x;
        p.startZ = cfg.z;
        p.vx = cfg.vx;
        p.vz = cfg.vz;
        p.radius = cfg.radius ?? 0.25;
        p.life = cfg.life ?? 2.2;
        p.fromPlayer = cfg.fromPlayer;
        p.damage = cfg.damage ?? 20;
        p.critChance = cfg.critChance ?? 0.1;
        p.critMult = cfg.critMult ?? 1.8;
        p.pierce = cfg.pierce ?? 0;
        p.bounces = cfg.bounces ?? 0;
        p.slowDuration = cfg.slowDuration ?? 0;
        p.leavesEmbers = Boolean(cfg.leavesEmbers);
        p.weaponRef = cfg.weaponRef || null;
        p.hitIds.clear();

        const sc = p.radius / 0.28;
        p.mesh.scale.setScalar(sc);
        p.core.material.color.setHex(cfg.color ?? 0xffd15c);
        p.trail.material.color.setHex(cfg.trailColor ?? cfg.color ?? 0xffffff);
        p.mesh.position.set(p.x, 0.95, p.z);
        p.mesh.rotation.y = Math.PI / 2 - Math.atan2(p.vz, p.vx);
        p.mesh.visible = true;
      },
      (p) => {
        p.mesh.visible = false;
        p.hitIds.clear();
        p.weaponRef = null;
      },
      160
    );

    // 2) Particles & Destructible Debris Pool
    const partGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    this.particlePool = new ObjectPool(
      () => {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const mesh = new THREE.Mesh(partGeo, mat);
        mesh.visible = false;
        this.scene.add(mesh);
        return {
          mesh,
          x: 0,
          y: 0,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          life: 0,
          maxLife: 0.4,
          gravity: 14,
          scale: 1,
        };
      },
      (pt, x, y, z, vx, vy, vz, color, life, scale = 1, gravity = 14) => {
        pt.x = x;
        pt.y = y;
        pt.z = z;
        pt.vx = vx;
        pt.vy = vy;
        pt.vz = vz;
        pt.life = life;
        pt.maxLife = life;
        pt.gravity = gravity;
        pt.scale = scale;
        pt.mesh.material.color.setHex(color);
        pt.mesh.scale.setScalar(scale);
        pt.mesh.position.set(x, y, z);
        pt.mesh.visible = true;
      },
      (pt) => {
        pt.mesh.visible = false;
      },
      180
    );

    // 3) Shockwave Rings Pool
    const ringGeo = new THREE.RingGeometry(0.76, 1.0, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.shockwavePool = new ObjectPool(
      () => {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xffd15c,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(ringGeo, mat);
        mesh.visible = false;
        this.scene.add(mesh);
        return { mesh, life: 0, maxLife: 0.35, targetRadius: 3.0 };
      },
      (sw, x, z, targetRadius, color, duration = 0.34) => {
        sw.life = duration;
        sw.maxLife = duration;
        sw.targetRadius = targetRadius;
        sw.mesh.material.color.setHex(color);
        sw.mesh.material.opacity = 0.9;
        sw.mesh.position.set(x, 0.12, z);
        sw.mesh.scale.setScalar(0.2);
        sw.mesh.visible = true;
      },
      (sw) => {
        sw.mesh.visible = false;
      },
      28
    );

    // 4) Pickups Pool (Mana Orbs, Health Hearts, Essence Shards)
    const orbGeo = new THREE.OctahedronGeometry(0.28, 0);
    this.pickupPool = new ObjectPool(
      () => {
        const mat = new THREE.MeshBasicMaterial({ color: 0x9d6bff });
        const mesh = addOutline(new THREE.Mesh(orbGeo, mat), 0.048, INK_HEX);
        mesh.visible = false;
        this.scene.add(mesh);
        return { mesh, x: 0, z: 0, kind: 'mana', value: 12, life: 22, phase: 0 };
      },
      (pk, x, z, kind, value) => {
        pk.x = x;
        pk.z = z;
        pk.kind = kind;
        pk.value = value;
        pk.life = 26;
        pk.phase = Math.random() * Math.PI * 2;
        const col = kind === 'hp' ? 0xff4d6d : kind === 'essence' ? 0xffd15c : 0xa57bff;
        pk.mesh.material.color.setHex(col);
        pk.mesh.scale.setScalar(kind === 'hp' ? 1.25 : 1.0);
        pk.mesh.position.set(x, 0.55, z);
        pk.mesh.visible = true;
      },
      (pk) => {
        pk.mesh.visible = false;
      },
      64
    );
  }

  clearAll() {
    this.projectilePool.releaseAll();
    this.particlePool.releaseAll();
    this.shockwavePool.releaseAll();
    this.pickupPool.releaseAll();

    for (const b of this.bombs) {
      this.scene.remove(b.mesh, b.shadow);
      b.mesh.geometry.dispose();
      b.mesh.material.dispose();
      b.shadow.geometry.dispose();
      b.shadow.material.dispose();
    }
    this.bombs.length = 0;

    for (const em of this.embers) {
      this.scene.remove(em.mesh);
      em.mesh.geometry.dispose();
      em.mesh.material.dispose();
    }
    this.embers.length = 0;

    for (const tr of this.trees) {
      this.scene.remove(tr.mesh);
    }
    this.trees.length = 0;

    for (const vf of this.vfxTransient) {
      this.scene.remove(vf.mesh);
      vf.mesh.geometry.dispose();
      vf.mesh.material.dispose();
    }
    this.vfxTransient.length = 0;
  }

  spawnParticles(x, y, z, color, count = 8, speed = 5, scale = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = randRange(speed * 0.4, speed);
      this.particlePool.acquire(
        x,
        y,
        z,
        Math.cos(a) * spd,
        randRange(2.2, 6.2),
        Math.sin(a) * spd,
        color,
        randRange(0.22, 0.48),
        scale * randRange(0.7, 1.3),
        15
      );
    }
  }

  spawnShockwave(x, z, radius, color, duration = 0.34) {
    this.shockwavePool.acquire(x, z, radius, color, duration);
  }

  spawnPickup(x, z, kind, value) {
    this.pickupPool.acquire(x + randRange(-0.5, 0.5), z + randRange(-0.5, 0.5), kind, value);
  }

  spawnProjectile(cfg) {
    return this.projectilePool.acquire(cfg);
  }

  // ==================== PLAYER WEAPON FIRING ====================
  firePlayerWeapon(player, weapon, aimAngle, targetPos) {
    if (!weapon) return false;

    // Starter weapons cost 0 mana; secondary/picked-up weapons cost their manaCost
    if (weapon.manaCost > 0) {
      if (player.mana < weapon.manaCost) {
        this.game.spawnFloatingText(player.x, 2.0, player.z, '¡Sin Maná!', 'mana');
        return false;
      }
      player.mana -= weapon.manaCost;
    }

    const totalCrit = weapon.critChance + player.godConfig.stats.critBonus;

    if (weapon.type === 'melee_cone' || weapon.type === 'melee_fan') {
      this._performMeleeSwing(player, weapon, aimAngle, totalCrit);
    } else if (weapon.type === 'parabolic_bomb') {
      this.launchParabolicBomb({
        startX: player.x,
        startZ: player.z,
        targetX: targetPos.x,
        targetZ: targetPos.z,
        damage: weapon.damage,
        radius: weapon.blastRadius,
        flightTime: weapon.flightTime,
        color: weapon.color,
        leavesEmbers: weapon.leavesEmbers || player.godId === 'vulkanox',
        clusterBombs: weapon.clusterBombs || 0,
        critChance: totalCrit,
        critMult: weapon.critMult,
        weaponRef: weapon,
      });
      this.game.sound.playBombLaunch();
    } else if (weapon.type === 'beam') {
      this.fireAstralBeam(player.x, player.z, aimAngle, weapon.range, weapon.beamWidth || 0.9, weapon.damage, false, weapon, totalCrit);
      this.game.sound.playBeam();
      this.game.addShake(0.22);
    } else if (weapon.type === 'spread') {
      const count = weapon.pellets || 3;
      const spreadRad = ((weapon.spreadDeg || 24) * Math.PI) / 180;
      for (let i = 0; i < count; i++) {
        const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * spreadRad;
        const ang = aimAngle + offset;
        this.spawnProjectile({
          x: player.x + Math.cos(ang) * 0.65,
          z: player.z + Math.sin(ang) * 0.65,
          vx: Math.cos(ang) * weapon.speed,
          vz: Math.sin(ang) * weapon.speed,
          radius: weapon.projectileSize || 0.22,
          life: weapon.range / weapon.speed,
          fromPlayer: true,
          damage: weapon.damage,
          critChance: totalCrit,
          critMult: weapon.critMult,
          slowDuration: weapon.slowDuration || 0,
          leavesEmbers: weapon.leavesEmbers || false,
          color: weapon.color,
          trailColor: weapon.trailColor,
          weaponRef: weapon,
        });
      }
      this.game.sound.playBow();
    } else {
      // Standard projectile or spore_bounce
      this.spawnProjectile({
        x: player.x + Math.cos(aimAngle) * 0.7,
        z: player.z + Math.sin(aimAngle) * 0.7,
        vx: Math.cos(aimAngle) * weapon.speed,
        vz: Math.sin(aimAngle) * weapon.speed,
        radius: weapon.projectileSize || 0.25,
        life: weapon.range / weapon.speed,
        fromPlayer: true,
        damage: weapon.damage,
        critChance: totalCrit,
        critMult: weapon.critMult,
        pierce: weapon.pierce || 0,
        bounces: weapon.bounces || 0,
        color: weapon.color,
        trailColor: weapon.trailColor,
        weaponRef: weapon,
      });

      // Seleneira Lv5 weapon extra side shards
      if (weapon.extraShards) {
        const shardOffsets = [-0.17, 0.17];
        for (const off of shardOffsets) {
          const ang = aimAngle + off;
          this.spawnProjectile({
            x: player.x + Math.cos(ang) * 0.7,
            z: player.z + Math.sin(ang) * 0.7,
            vx: Math.cos(ang) * (weapon.speed * 0.92),
            vz: Math.sin(ang) * (weapon.speed * 0.92),
            radius: 0.18,
            life: (weapon.range * 0.75) / weapon.speed,
            fromPlayer: true,
            damage: Math.round(weapon.damage * 0.55),
            critChance: totalCrit,
            critMult: weapon.critMult,
            color: weapon.trailColor,
            trailColor: weapon.color,
            weaponRef: weapon,
          });
        }
      }

      if (weapon.type === 'spore_bounce') this.game.sound.playSpore();
      else this.game.sound.playBow();
    }

    return true;
  }

  _performMeleeSwing(player, weapon, aimAngle, totalCrit) {
    const isHeavy = weapon.type === 'melee_cone';
    this.game.sound.playMelee(isHeavy);
    this.game.addShake(isHeavy ? 0.18 : 0.08);

    const halfArc = ((weapon.arcDeg || 110) * Math.PI) / 360;
    const range = weapon.range || 3.5;

    // Visual slash arc
    const arcGeo = new THREE.RingGeometry(range * 0.45, range, 18, 1, -halfArc, halfArc * 2);
    arcGeo.rotateX(-Math.PI / 2);
    const arcMat = new THREE.MeshBasicMaterial({
      color: weapon.trailColor || weapon.color,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    arcMesh.position.set(player.x, 0.9, player.z);
    arcMesh.rotation.y = -aimAngle;
    this.scene.add(arcMesh);
    this.vfxTransient.push({ mesh: arcMesh, life: 0.16, maxLife: 0.16, type: 'arc' });

    // Hit enemies & boss inside cone
    const targets = this._getAllLivingTargets();
    for (const t of targets) {
      if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, t.x, t.z, t.radius)) {
        const dmg = weapon.type === 'melee_fan' ? weapon.damage * (weapon.pellets === 3 ? 1.15 : 1.0) : weapon.damage;
        this.damageTarget(t, dmg, totalCrit, weapon.critMult, weapon);
        if (weapon.stunDuration && t.applyStun) t.applyStun(weapon.stunDuration);
        if (weapon.knockback && !t.isBoss) {
          const ang = angleBetween(player.x, player.z, t.x, t.z);
          t.x += Math.cos(ang) * weapon.knockback * 0.18;
          t.z += Math.sin(ang) * weapon.knockback * 0.18;
          this.game.dungeon.resolveEntityCollision(t, t.radius);
        }
      }
    }

    // Hit crates inside cone
    for (const cr of this.game.dungeon.crates) {
      if (!cr.alive) continue;
      if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, cr.x, cr.z, cr.radius)) {
        this.damageCrate(cr, weapon.damage);
      }
    }

    // Kronar Lv5 / Thunder Halberd Seismic Wave
    if (weapon.seismicWave) {
      this.spawnProjectile({
        x: player.x + Math.cos(aimAngle) * 1.1,
        z: player.z + Math.sin(aimAngle) * 1.1,
        vx: Math.cos(aimAngle) * 15,
        vz: Math.sin(aimAngle) * 15,
        radius: 0.55,
        life: 0.45,
        fromPlayer: true,
        damage: Math.round(weapon.damage * 0.72),
        critChance: totalCrit,
        critMult: weapon.critMult,
        pierce: 4,
        color: weapon.color,
        trailColor: 0xffffff,
        weaponRef: weapon,
      });
    }

    // Zephyrion Lv5 / Void Scythe Wind Crescent Waves
    if (weapon.windWave) {
      const angles = [aimAngle - 0.16, aimAngle, aimAngle + 0.16];
      for (const a of angles) {
        this.spawnProjectile({
          x: player.x + Math.cos(a) * 0.9,
          z: player.z + Math.sin(a) * 0.9,
          vx: Math.cos(a) * 20,
          vz: Math.sin(a) * 20,
          radius: 0.24,
          life: 0.48,
          fromPlayer: true,
          damage: Math.round(weapon.damage * 0.75),
          critChance: totalCrit,
          critMult: weapon.critMult,
          pierce: 1,
          color: weapon.color,
          trailColor: weapon.trailColor,
          weaponRef: weapon,
        });
      }
    }
  }

  fireAstralBeam(ox, oz, angle, length, width, damage, guaranteedFirstCrit = false, weaponRef = null, critChance = 0.28) {
    // Raymarch against solid walls so beam stops cleanly at walls
    let finalLen = length;
    const steps = Math.ceil(length / 0.5);
    for (let i = 1; i <= steps; i++) {
      const d = (i / steps) * length;
      const px = ox + Math.cos(angle) * d;
      const pz = oz + Math.sin(angle) * d;
      if (this.game.dungeon.projectileHitsWall(px, pz, 0.2)) {
        finalLen = d;
        break;
      }
    }

    const endX = ox + Math.cos(angle) * finalLen;
    const endZ = oz + Math.sin(angle) * finalLen;

    // Beam mesh
    const beamGeo = new THREE.PlaneGeometry(finalLen, width);
    beamGeo.rotateX(-Math.PI / 2);
    beamGeo.translate(finalLen * 0.5, 0, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: weaponRef ? weaponRef.color : 0x62efff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(beamGeo, beamMat);
    mesh.position.set(ox, 0.95, oz);
    mesh.rotation.y = -angle;
    this.scene.add(mesh);
    this.vfxTransient.push({ mesh, life: 0.28, maxLife: 0.28, type: 'beam' });

    let firstHit = true;
    for (const t of this._getAllLivingTargets()) {
      const d2 = pointToSegmentDistSq(t.x, t.z, ox, oz, endX, endZ);
      const hitRad = width * 0.55 + t.radius;
      if (d2 <= hitRad * hitRad) {
        const effCrit = guaranteedFirstCrit && firstHit ? 1.0 : critChance;
        firstHit = false;
        this.damageTarget(t, damage, effCrit, 2.05, weaponRef);
        this.spawnParticles(t.x, 1.0, t.z, 0x8ef7ff, 10, 5);
      }
    }

    for (const cr of this.game.dungeon.crates) {
      if (!cr.alive) continue;
      const d2 = pointToSegmentDistSq(cr.x, cr.z, ox, oz, endX, endZ);
      if (d2 <= (width * 0.5 + cr.radius) ** 2) {
        this.damageCrate(cr, damage);
      }
    }
  }

  launchParabolicBomb(cfg) {
    const mat = new THREE.MeshBasicMaterial({ color: cfg.color || 0xff6b35 });
    const mesh = addOutline(
      new THREE.Mesh(new THREE.IcosahedronGeometry(cfg.isMega ? 0.56 : 0.36, 1), mat),
      0.052,
      INK_HEX
    );
    mesh.position.set(cfg.startX, 1.2, cfg.startZ);
    this.scene.add(mesh);

    // Telegraph landing circle shadow on the ground!
    const shadowMat = new THREE.MeshBasicMaterial({
      color: cfg.isEnemy ? 0xff2244 : 0xff7b1c,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(new THREE.RingGeometry(cfg.radius * 0.85, cfg.radius, 28), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(cfg.targetX, 0.09, cfg.targetZ);
    this.scene.add(shadow);

    this.bombs.push({
      ...cfg,
      mesh,
      shadow,
      t: 0,
      arcHeight: cfg.isMega ? 5.6 : 3.8,
    });
  }

  explodeArea({ x, z, radius, damage, stunDuration = 0, color = 0xff6b2b, destroyCrates = true, leavesEmbers = false, emberDuration = 3.5, critChance = 0.15, critMult = 1.8, isEnemy = false, weaponRef = null }) {
    this.spawnShockwave(x, z, radius, color, 0.38);
    this.spawnParticles(x, 0.6, z, color, 18, 7.5, 1.3);
    this.game.addShake(radius > 3.5 ? 0.52 : 0.28);

    if (isEnemy) {
      const p = this.game.player;
      if (p.alive && dist2D(x, z, p.x, p.z) <= radius + p.radius * 0.75) {
        p.takeHit(this.game);
      }
      return;
    }

    for (const t of this._getAllLivingTargets()) {
      if (dist2D(x, z, t.x, t.z) <= radius + t.radius) {
        this.damageTarget(t, damage, critChance, critMult, weaponRef);
        if (stunDuration > 0 && t.applyStun) t.applyStun(stunDuration);
      }
    }

    if (destroyCrates) {
      for (const cr of this.game.dungeon.crates) {
        if (cr.alive && dist2D(x, z, cr.x, cr.z) <= radius + cr.radius) {
          this.damageCrate(cr, damage);
        }
      }
    }

    if (leavesEmbers) {
      this._spawnEmberPatch(x, z, Math.max(1.8, radius * 0.72), emberDuration);
    }
  }

  _spawnEmberPatch(x, z, radius, duration) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 22), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.07, z);
    this.scene.add(mesh);
    this.embers.push({ x, z, radius, life: duration, tickTimer: 0.2, mesh });
  }

  spawnSacredTree(x, z, radius, duration, pulseInterval, upgraded) {
    const mesh = createSacredTreeMesh(radius);
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    this.trees.push({
      x,
      z,
      radius,
      life: duration,
      pulseInterval,
      pulseTimer: 0.25,
      upgraded,
      mesh,
    });
  }

  // ==================== DAMAGE & EXTENSIBLE CRITICAL SYSTEM ====================
  /**
   * Central damage & critical hit resolver.
   * Returns true if the target died from this hit.
   */
  damageTarget(target, baseDamage, critChance, critMult = 1.8, weaponRef = null, distanceBonusMult = 1.0) {
    if (!target || !target.alive) return false;

    const isCrit = Math.random() < critChance;
    let finalDmg = baseDamage * distanceBonusMult;

    if (isCrit) {
      finalDmg *= critMult;
      // Extensible critical-hit hook prepared for enemy-type synergies
      finalDmg = this.applyCritEffectHook(target, weaponRef, finalDmg);
    }

    finalDmg = Math.max(1, Math.round(finalDmg));
    const died = target.takeDamage(finalDmg, this.game);

    if (isCrit) {
      this.game.sound.playCrit();
      this.game.addZoomPunch(-0.8);
      this.game.spawnFloatingText(target.x, 2.2, target.z, `¡${finalDmg}!`, 'crit');
      this.spawnParticles(target.x, 1.2, target.z, 0xffd15c, 9, 5.5, 1.15);
    } else {
      this.game.sound.playHit();
      this.game.spawnFloatingText(target.x, 1.85, target.z, `${finalDmg}`, 'dmg');
    }

    // Sylvana Lv5 starter weapon: regenerate 1 Shield every 5 hits
    if (weaponRef && weaponRef.healOnHitEvery > 0) {
      const p = this.game.player;
      p.sylvanaHitCounter += 1;
      if (p.sylvanaHitCounter >= weaponRef.healOnHitEvery) {
        p.sylvanaHitCounter = 0;
        if (p.healShield(1) > 0) {
          this.game.sound.playShieldRegen();
          this.game.spawnFloatingText(p.x, 2.1, p.z, '+1 ESCUDO', 'shield');
        }
      }
    }

    return died;
  }

  /**
   * Prepared hook for enemy-type-specific critical hit effects (stagger, armor break, scorch, slow).
   */
  applyCritEffectHook(target, weaponRef, dmg) {
    if (!weaponRef || !weaponRef.critEffect) return dmg;
    const ce = weaponRef.critEffect;
    const targetType = target.isBoss ? 'boss' : target.def?.category || 'melee';

    if (ce.targetType === targetType) {
      if (ce.bonusMult) dmg *= ce.bonusMult;
      if (ce.bonusStun && target.applyStun) target.applyStun(ce.bonusStun);
      if (ce.bonusBurn && target.applyBurn) target.applyBurn(ce.bonusBurn);
      if (ce.slowDuration && target.applySlow) target.applySlow(ce.slowDuration);
    }
    return dmg;
  }

  damageCrate(crate, dmg) {
    if (!crate.alive) return;
    crate.hp -= dmg;
    crate.flashTimer = 0.08;
    if (crate.hp <= 0) {
      crate.alive = false;
      crate.mesh.visible = false;
      this.game.sound.playCrateBreak();
      this.spawnParticles(crate.x, 0.7, crate.z, 0xb4743b, 12, 6.2, 1.35);

      // Loot roll: Mana orbs, Health orb, or rare Hidden Chest (random normal chest loot)!
      const roll = Math.random();
      if (roll < 0.07) {
        this.game.dungeon.spawnChest(crate.x, crate.z, false);
        this.game.spawnFloatingText(crate.x, 1.8, crate.z, '¡COFRE OCULTO!', 'crit');
      } else if (roll < 0.25) {
        this.spawnPickup(crate.x, crate.z, 'hp', 1);
      } else {
        this.spawnPickup(crate.x, crate.z, 'mana', 14);
        if (Math.random() < 0.45) this.spawnPickup(crate.x, crate.z, 'mana', 14);
      }
    }
  }

  _getAllLivingTargets() {
    const list = [];
    for (const e of this.game.enemyManager.enemies) {
      if (e.alive) list.push(e);
    }
    if (this.game.bossController.boss && this.game.bossController.boss.alive) {
      list.push(this.game.bossController.boss);
    }
    return list;
  }

  // ==================== UPDATE LOOP ====================
  update(dt) {
    this._updateProjectiles(dt);
    this._updateBombs(dt);
    this._updateEmbers(dt);
    this._updateSacredTrees(dt);
    this._updateParticles(dt);
    this._updateShockwaves(dt);
    this._updatePickups(dt);
    this._updateTransients(dt);
  }

  _updateProjectiles(dt) {
    const active = this.projectilePool.active;
    const dungeon = this.game.dungeon;
    const player = this.game.player;
    const targets = this._getAllLivingTargets();

    for (let i = active.length - 1; i >= 0; i--) {
      const p = active[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectilePool.releaseAt(i);
        continue;
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, 0.95, p.z);

      // Wall collision (water/abyss does NOT stop projectiles)
      if (dungeon.projectileHitsWall(p.x, p.z, p.radius)) {
        this.spawnParticles(p.x, 0.9, p.z, p.core.material.color.getHex(), 4, 3.2, 0.7);
        this.projectilePool.releaseAt(i);
        continue;
      }

      // Crate collision
      let destroyedByCrate = false;
      for (const cr of dungeon.crates) {
        if (!cr.alive) continue;
        if (dist2D(p.x, p.z, cr.x, cr.z) <= p.radius + cr.radius) {
          if (p.fromPlayer) this.damageCrate(cr, p.damage);
          this.spawnParticles(p.x, 0.85, p.z, 0xb4743b, 4, 3.5, 0.8);
          destroyedByCrate = true;
          break;
        }
      }
      if (destroyedByCrate) {
        this.projectilePool.releaseAt(i);
        continue;
      }

      if (p.fromPlayer) {
        let consume = false;
        for (const t of targets) {
          if (!t.alive || p.hitIds.has(t)) continue;
          if (dist2D(p.x, p.z, t.x, t.z) <= p.radius + t.radius) {
            p.hitIds.add(t);

            // Seleneira passive: distance damage bonus up to +45%
            let distMult = 1.0;
            if (player.godId === 'seleneira') {
              const traveled = dist2D(p.startX, p.startZ, p.x, p.z);
              distMult = 1.0 + Math.min(0.45, traveled * 0.032);
            }

            this.damageTarget(t, p.damage, p.critChance, p.critMult, p.weaponRef, distMult);
            if (p.slowDuration > 0 && t.applySlow) t.applySlow(p.slowDuration);
            if (p.leavesEmbers && t.applyBurn) t.applyBurn(2.5);
            this.spawnParticles(p.x, 1.0, p.z, p.core.material.color.getHex(), 5, 4, 0.85);

            if (p.bounces > 0) {
              // Redirect toward nearest unhit enemy
              const nextTarget = this._findBounceTarget(t, p.hitIds, targets);
              if (nextTarget) {
                p.bounces -= 1;
                const spd = Math.hypot(p.vx, p.vz);
                const ang = angleBetween(p.x, p.z, nextTarget.x, nextTarget.z);
                p.vx = Math.cos(ang) * spd;
                p.vz = Math.sin(ang) * spd;
                p.mesh.rotation.y = Math.PI / 2 - ang;
                p.life = Math.max(p.life, 0.65);
                continue;
              }
            }

            if (p.pierce > 0) {
              p.pierce -= 1;
            } else {
              consume = true;
              break;
            }
          }
        }
        if (consume) this.projectilePool.releaseAt(i);
      } else {
        // Enemy/Boss bullet vs Player
        if (player.alive && dist2D(p.x, p.z, player.x, player.z) <= p.radius + player.radius * 0.72) {
          const res = player.takeHit(this.game);
          if (res.type !== 'ignored') {
            this.projectilePool.releaseAt(i);
          }
        }
      }
    }
  }

  _findBounceTarget(currentTarget, hitIds, targets) {
    let best = null;
    let bestD = 9.5;
    for (const t of targets) {
      if (!t.alive || t === currentTarget || hitIds.has(t)) continue;
      const d = dist2D(currentTarget.x, currentTarget.z, t.x, t.z);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  _updateBombs(dt) {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.t += dt / b.flightTime;
      const p = Math.min(1, b.t);

      const x = b.startX + (b.targetX - b.startX) * p;
      const z = b.startZ + (b.targetZ - b.startZ) * p;
      const y = 0.8 + Math.sin(p * Math.PI) * b.arcHeight;
      b.mesh.position.set(x, y, z);
      b.mesh.rotation.x += dt * 7;
      b.mesh.rotation.z += dt * 5;
      b.shadow.material.opacity = 0.25 + p * 0.45;

      if (p >= 1) {
        this.explodeArea({
          x: b.targetX,
          z: b.targetZ,
          radius: b.radius,
          damage: b.damage,
          color: b.color,
          destroyCrates: true,
          leavesEmbers: b.leavesEmbers,
          emberDuration: b.emberDuration || 3.5,
          critChance: b.critChance,
          critMult: b.critMult,
          isEnemy: b.isEnemy,
          weaponRef: b.weaponRef,
        });
        this.game.sound.playExplosion(Boolean(b.isMega));

        // Vulkanox Lv5 / Supernova cluster sub-bombs
        if (b.clusterBombs > 0) {
          for (let c = 0; c < b.clusterBombs; c++) {
            const a = (c / b.clusterBombs) * Math.PI * 2 + Math.random() * 0.5;
            const d = randRange(1.8, 3.0);
            this.launchParabolicBomb({
              startX: b.targetX,
              startZ: b.targetZ,
              targetX: b.targetX + Math.cos(a) * d,
              targetZ: b.targetZ + Math.sin(a) * d,
              damage: Math.round(b.damage * 0.48),
              radius: 1.75,
              flightTime: 0.34,
              color: 0xffbe0b,
              leavesEmbers: true,
              emberDuration: 2.5,
              critChance: b.critChance,
              critMult: b.critMult,
            });
          }
        }

        this.scene.remove(b.mesh, b.shadow);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        b.shadow.geometry.dispose();
        b.shadow.material.dispose();
        this.bombs.splice(i, 1);
      }
    }
  }

  _updateEmbers(dt) {
    const targets = this._getAllLivingTargets();
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const em = this.embers[i];
      em.life -= dt;
      em.tickTimer -= dt;
      em.mesh.material.opacity = Math.min(0.45, em.life * 0.3);

      if (Math.random() < dt * 8) {
        this.particlePool.acquire(
          em.x + randRange(-em.radius * 0.7, em.radius * 0.7),
          0.2,
          em.z + randRange(-em.radius * 0.7, em.radius * 0.7),
          0,
          randRange(1.4, 3.0),
          0,
          0xffbe0b,
          0.35,
          0.7,
          0
        );
      }

      if (em.tickTimer <= 0) {
        em.tickTimer = 0.45;
        for (const t of targets) {
          if (dist2D(em.x, em.z, t.x, t.z) <= em.radius + t.radius) {
            this.damageTarget(t, 9, 0.08, 1.6, null);
          }
        }
      }

      if (em.life <= 0) {
        this.scene.remove(em.mesh);
        em.mesh.geometry.dispose();
        em.mesh.material.dispose();
        this.embers.splice(i, 1);
      }
    }
  }

  _updateSacredTrees(dt) {
    const player = this.game.player;
    const targets = this._getAllLivingTargets();
    for (let i = this.trees.length - 1; i >= 0; i--) {
      const tr = this.trees[i];
      tr.life -= dt;
      tr.pulseTimer -= dt;
      if (tr.mesh.userData.aura) tr.mesh.userData.aura.rotation.z += dt * 1.0;

      if (tr.pulseTimer <= 0) {
        tr.pulseTimer = tr.pulseInterval;
        this.spawnShockwave(tr.x, tr.z, tr.radius, 0x42f59b, 0.4);

        // Heal player if inside aura
        if (player.alive && dist2D(tr.x, tr.z, player.x, player.z) <= tr.radius + 0.5) {
          if (player.hp < player.maxHp) {
            player.healHp(1);
            this.game.spawnFloatingText(player.x, 2.2, player.z, '+1 VIDA', 'heal');
          } else if (player.shield < player.maxShield) {
            player.healShield(1);
            this.game.spawnFloatingText(player.x, 2.2, player.z, '+1 ESCUDO', 'shield');
          }
          this.game.sound.playHeal();
        }

        // Slow & gently damage enemies inside; Lv4 shoots homing spore bolts!
        for (const t of targets) {
          const d = dist2D(tr.x, tr.z, t.x, t.z);
          if (d <= tr.radius + t.radius) {
            if (t.applySlow) t.applySlow(1.4);
            this.damageTarget(t, 12, 0.1, 1.6, null);
          }
        }

        if (tr.upgraded && targets.length > 0) {
          const nearest = targets.reduce((best, cur) =>
            dist2D(tr.x, tr.z, cur.x, cur.z) < dist2D(tr.x, tr.z, best.x, best.z) ? cur : best
          );
          const ang = angleBetween(tr.x, tr.z, nearest.x, nearest.z);
          this.spawnProjectile({
            x: tr.x,
            z: tr.z,
            vx: Math.cos(ang) * 16,
            vz: Math.sin(ang) * 16,
            radius: 0.28,
            life: 1.2,
            fromPlayer: true,
            damage: 24,
            critChance: 0.18,
            critMult: 1.8,
            bounces: 1,
            color: 0x70e000,
            trailColor: 0xcaffbf,
          });
        }
      }

      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        this.trees.splice(i, 1);
      }
    }
  }

  _updateParticles(dt) {
    const active = this.particlePool.active;
    for (let i = active.length - 1; i >= 0; i--) {
      const pt = active[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particlePool.releaseAt(i);
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y = Math.max(0.08, pt.y + pt.vy * dt);
      pt.z += pt.vz * dt;
      pt.mesh.position.set(pt.x, pt.y, pt.z);
      pt.mesh.rotation.x += dt * 8;
      pt.mesh.rotation.y += dt * 6;
      pt.mesh.scale.setScalar(pt.scale * (pt.life / pt.maxLife));
    }
  }

  _updateShockwaves(dt) {
    const active = this.shockwavePool.active;
    for (let i = active.length - 1; i >= 0; i--) {
      const sw = active[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwavePool.releaseAt(i);
        continue;
      }
      const p = 1 - sw.life / sw.maxLife;
      const r = 0.3 + sw.targetRadius * (1 - (1 - p) * (1 - p));
      sw.mesh.scale.setScalar(r);
      sw.mesh.material.opacity = (1 - p) * 0.85;
    }
  }

  _updatePickups(dt) {
    const active = this.pickupPool.active;
    const player = this.game.player;
    for (let i = active.length - 1; i >= 0; i--) {
      const pk = active[i];
      pk.life -= dt;
      pk.phase += dt * 4.5;
      if (pk.life <= 0) {
        this.pickupPool.releaseAt(i);
        continue;
      }

      const d = dist2D(pk.x, pk.z, player.x, player.z);
      if (player.alive && d < PLAYER_CONFIG.PICKUP_MAGNET_RADIUS) {
        const pull = 12.5 * dt;
        const ang = angleBetween(pk.x, pk.z, player.x, player.z);
        pk.x += Math.cos(ang) * pull;
        pk.z += Math.sin(ang) * pull;
      }

      pk.mesh.position.set(pk.x, 0.52 + Math.sin(pk.phase) * 0.14, pk.z);
      pk.mesh.rotation.y += dt * 3.0;

      if (player.alive && d < PLAYER_CONFIG.PICKUP_COLLECT_RADIUS) {
        if (pk.kind === 'mana') {
          player.addMana(pk.value);
          this.game.sound.playManaPickup();
          this.game.spawnFloatingText(player.x, 1.8, player.z, `+${pk.value} ✦`, 'mana');
        } else if (pk.kind === 'hp') {
          const gained = player.healHp(pk.value);
          this.game.sound.playHeal();
          this.game.spawnFloatingText(player.x, 2.0, player.z, gained > 0 ? `+${gained} VIDA` : 'VIDA LLENA', 'heal');
        } else if (pk.kind === 'essence') {
          this.game.addRunEssence(pk.value);
          this.game.sound.playManaPickup();
          this.game.spawnFloatingText(player.x, 2.0, player.z, `+${pk.value} ◈`, 'info');
        }
        this.pickupPool.releaseAt(i);
      }
    }
  }

  _updateTransients(dt) {
    for (let i = this.vfxTransient.length - 1; i >= 0; i--) {
      const vf = this.vfxTransient[i];
      vf.life -= dt;
      const t = Math.max(0, vf.life / vf.maxLife);
      vf.mesh.material.opacity = t * 0.9;
      if (vf.type === 'beam') vf.mesh.scale.z = 0.35 + t * 0.65;
      if (vf.life <= 0) {
        this.scene.remove(vf.mesh);
        vf.mesh.geometry.dispose();
        vf.mesh.material.dispose();
        this.vfxTransient.splice(i, 1);
      }
    }
  }
}
