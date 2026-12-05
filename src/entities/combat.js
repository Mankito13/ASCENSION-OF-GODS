// Pooled Combat System: Projectiles, Parabolic Bombs, Melee Arcs, Piercing Beams,
// Crits (+ enemy-type crit effect hooks), Particles, Shockwaves, Pickups, Embers & Sacred Tree.

import * as THREE from 'three';
import { ObjectPool } from '../core/pool.js';
import { PLAYER_CONFIG } from '../core/constants.js';
import { createSacredTreeMesh, addOutline, setHitFlash, INK_HEX } from './models.js';
import { isSharedResource } from '../core/geometry.js';
import {
  isPointInCone,
  pointToSegmentDistSq,
  dist2D,
  randRange,
  randInt,
  angleBetween,
} from '../core/math.js';

export class CombatSystem {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;

    this.bombs = [];
    this.lightningStrikes = [];
    this.embers = [];
    this.trees = [];
    this.vfxTransient = []; // Short-lived beams, lightning bolts and slash arcs
    this._inStaticOverload = false;

    this._initPools();
  }

  _disposeObject(obj) {
    if (!obj) return;
    obj.traverse((child) => {
      if (!child.isMesh || child.userData?.isOutline) return;
      if (child.geometry && !isSharedResource(child.geometry)) {
        child.geometry.dispose();
      }
      if (child.material) {
        if (Array.isArray(child.material)) {
          for (const m of child.material) {
            if (m && !isSharedResource(m)) m.dispose();
          }
        } else if (!isSharedResource(child.material)) {
          child.material.dispose();
        }
      }
    });
  }

  _initPools() {
    // 1) Projectiles Pool (player + enemy + boss bullets) — faceted + dark navy outline + hostile halo
    const projGeo = new THREE.IcosahedronGeometry(0.30, 0);
    const trailGeo = new THREE.ConeGeometry(0.20, 0.92, 5);
    trailGeo.rotateX(-Math.PI / 2);
    trailGeo.translate(0, 0, -0.46);
    const ascRingGeo = new THREE.TorusGeometry(0.42, 0.065, 5, 8);
    const enemyHaloGeo = new THREE.RingGeometry(0.34, 0.56, 12);
    enemyHaloGeo.rotateX(-Math.PI / 2);
    projGeo.userData.shared = true;
    trailGeo.userData.shared = true;
    ascRingGeo.userData.shared = true;
    enemyHaloGeo.userData.shared = true;

    this.projectilePool = new ObjectPool(
      () => {
        const g = new THREE.Group();
        const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const trailMat = new THREE.MeshBasicMaterial({
          color: 0xffd15c,
          transparent: true,
          opacity: 0.62,
        });
        const ascRingMat = new THREE.MeshBasicMaterial({ color: 0xffe57f });
        const enemyHaloMat = new THREE.MeshBasicMaterial({
          color: 0xff2a55,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const core = addOutline(new THREE.Mesh(projGeo, coreMat), 0.06, INK_HEX);
        const trail = new THREE.Mesh(trailGeo, trailMat);
        const ascRing = addOutline(new THREE.Mesh(ascRingGeo, ascRingMat), 0.036, INK_HEX);
        ascRing.visible = false;
        const enemyHalo = new THREE.Mesh(enemyHaloGeo, enemyHaloMat);
        enemyHalo.position.y = -0.08;
        enemyHalo.visible = false;
        g.add(core, trail, ascRing, enemyHalo);
        g.visible = false;
        this.scene.add(g);
        return {
          mesh: g,
          core,
          trail,
          ascRing,
          enemyHalo,
          ascendedFx: false,
          x: 0,
          z: 0,
          startX: 0,
          startZ: 0,
          vx: 0,
          vz: 0,
          radius: 0.25,
          life: 0,
          fromPlayer: true,
          hitsEnemies: false,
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
        p.hitsEnemies = Boolean(cfg.hitsEnemies);
        p.damage = cfg.damage ?? 20;
        p.critChance = cfg.critChance ?? 0.1;
        p.critMult = cfg.critMult ?? 1.8;
        p.pierce = cfg.pierce ?? 0;
        p.bounces = cfg.bounces ?? 0;
        p.slowDuration = cfg.slowDuration ?? 0;
        p.leavesEmbers = Boolean(cfg.leavesEmbers);
        p.ascendedFx = Boolean(cfg.ascendedFx);
        p.weaponRef = cfg.weaponRef || null;
        p.hitIds.clear();

        const sc = p.radius / 0.28;
        p.mesh.scale.setScalar(sc);
        p.core.material.color.setHex(p.fromPlayer ? (cfg.color ?? 0xffd15c) : 0xfff0f3);
        p.trail.material.color.setHex(p.fromPlayer ? (cfg.trailColor ?? cfg.color ?? 0xffffff) : (cfg.color ?? 0xff3b54));
        p.trail.scale.set(p.ascendedFx ? 1.28 : 1, p.ascendedFx ? 1.28 : 1, p.ascendedFx ? 1.48 : 1);
        p.ascRing.visible = p.ascendedFx;
        p.enemyHalo.visible = !p.fromPlayer;
        if (!p.fromPlayer) {
          p.enemyHalo.material.color.setHex(cfg.color ?? 0xff2a55);
        }
        if (p.ascendedFx) {
          p.ascRing.material.color.setHex(cfg.ascendedRingColor ?? 0xffe57f);
          p.ascRing.rotation.set(0.4, 0, 0);
        }
        p.mesh.position.set(p.x, 0.95, p.z);
        p.mesh.rotation.y = Math.PI / 2 - Math.atan2(p.vz, p.vx);
        p.mesh.visible = true;
      },
      (p) => {
        p.mesh.visible = false;
        p.ascRing.visible = false;
        p.enemyHalo.visible = false;
        p.ascendedFx = false;
        p.hitsEnemies = false;
        p.hitIds.clear();
        p.weaponRef = null;
      },
      180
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

    // 4) Pickups Pool (Mana Orbs ✦, Health Hearts ♥, Run Gold Coins 🪙 — zero mid-run Essence drops!)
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
        const col = kind === 'hp' ? 0xff4d6d : kind === 'gold' ? 0xffd15c : 0xa57bff;
        pk.mesh.material.color.setHex(col);
        if (kind === 'hp') {
          pk.mesh.scale.set(1.25, 1.25, 1.25);
        } else if (kind === 'gold') {
          pk.mesh.scale.set(1.16, 0.72, 1.16);
        } else {
          pk.mesh.scale.set(0.96, 0.96, 0.96);
        }
        pk.mesh.position.set(x, 0.55, z);
        pk.mesh.visible = true;
      },
      (pk) => {
        pk.mesh.visible = false;
      },
      84
    );
  }

  clearAll() {
    this.projectilePool.releaseAll();
    this.particlePool.releaseAll();
    this.shockwavePool.releaseAll();
    this.pickupPool.releaseAll();

    for (const b of this.bombs) {
      this.scene.remove(b.mesh, b.shadow);
      this._disposeObject(b.mesh);
      this._disposeObject(b.shadow);
    }
    this.bombs.length = 0;

    for (const ls of this.lightningStrikes) {
      this.scene.remove(ls.marker);
      this._disposeObject(ls.marker);
    }
    this.lightningStrikes.length = 0;

    for (const em of this.embers) {
      this.scene.remove(em.mesh);
      this._disposeObject(em.mesh);
    }
    this.embers.length = 0;

    for (const tr of this.trees) {
      this.scene.remove(tr.mesh);
      this._disposeObject(tr.mesh);
    }
    this.trees.length = 0;

    for (const vf of this.vfxTransient) {
      this.scene.remove(vf.mesh);
      this._disposeObject(vf.mesh);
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

  spawnMuzzleFlash(x, z, color = 0xffe57f) {
    this.shockwavePool.acquire(x, z, 0.82, color, 0.11);
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2;
      this.particlePool.acquire(
        x,
        0.95,
        z,
        Math.cos(a) * randRange(2.5, 5.2),
        randRange(0.8, 2.5),
        Math.sin(a) * randRange(2.5, 5.2),
        color,
        0.14,
        0.55,
        8
      );
    }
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

    const totalCrit = weapon.critChance + player.godConfig.stats.critBonus + player.getCritBonus();
    const dmgMult = player.getDamageMult();
    const scaledDmg = Math.round(weapon.damage * dmgMult);
    const bonusBounces = player.hasBlessing('ricochet_bless') ? 1 : 0;
    const ascFx = Boolean(player.ascended && weapon.isStarter);
    const muzzleX = player.x + Math.cos(aimAngle) * 0.85;
    const muzzleZ = player.z + Math.sin(aimAngle) * 0.85;

    if (weapon.type === 'melee_cone' || weapon.type === 'melee_fan') {
      this._performMeleeSwing(player, weapon, aimAngle, totalCrit, ascFx, dmgMult, bonusBounces);
    } else if (weapon.type === 'lightning_strike') {
      // Aetherion Orbe del Relámpago: marks the chosen ground point & calls down a sky lightning bolt (ignoring walls!)
      this.spawnMuzzleFlash(muzzleX, muzzleZ, ascFx ? 0xffe57f : weapon.color);
      this.launchLightningStrike({
        targetX: targetPos.x,
        targetZ: targetPos.z,
        damage: scaledDmg,
        radius: weapon.blastRadius || 2.15,
        delay: weapon.strikeDelay || 0.22,
        chainTargets: (weapon.chainTargets || 0) + (weapon.chainTargets > 0 ? bonusBounces : 0),
        chainRadius: weapon.chainRadius || 6.4,
        chainDmgRatio: weapon.chainDmgRatio || 0.65,
        color: ascFx ? 0xffe57f : weapon.color,
        ascendedFx: ascFx,
        critChance: totalCrit,
        critMult: weapon.critMult,
        weaponRef: weapon,
      });
      this.game.sound.playTrapWarning();
    } else if (weapon.type === 'parabolic_bomb') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, ascFx ? 0xffe57f : weapon.color);
      this.launchParabolicBomb({
        startX: player.x,
        startZ: player.z,
        targetX: targetPos.x,
        targetZ: targetPos.z,
        damage: scaledDmg,
        radius: weapon.blastRadius,
        flightTime: weapon.flightTime,
        color: ascFx ? 0xffa630 : weapon.color,
        ascendedFx: ascFx,
        leavesEmbers: weapon.leavesEmbers || player.godId === 'vulkanox',
        emberDuration: ascFx ? 4.4 : 3.5,
        clusterBombs: weapon.clusterBombs || 0,
        critChance: totalCrit,
        critMult: weapon.critMult,
        weaponRef: weapon,
      });
      this.game.sound.playBombLaunch();
    } else if (weapon.type === 'beam') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, ascFx ? 0xffe57f : weapon.color);
      this.fireAstralBeam(player.x, player.z, aimAngle, weapon.range, weapon.beamWidth || 0.9, scaledDmg, false, weapon, totalCrit, ascFx);
      this.game.sound.playBeam();
      this.game.addShake(0.22);
    } else if (weapon.type === 'spread') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, weapon.color);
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
          damage: scaledDmg,
          critChance: totalCrit,
          critMult: weapon.critMult,
          pierce: weapon.pierce || 0,
          bounces: bonusBounces,
          slowDuration: weapon.slowDuration || 0,
          leavesEmbers: weapon.leavesEmbers || false,
          color: weapon.color,
          trailColor: weapon.trailColor,
          ascendedFx: ascFx,
          weaponRef: weapon,
        });
      }
      this.game.sound.playBow();
    } else {
      // Standard projectile or spore_bounce (with bespoke Ascended visuals for Seleneira & Sylvana!)
      const isSeleneiraAsc = ascFx && player.godId === 'seleneira';
      const isSylvanaAsc = ascFx && player.godId === 'sylvana';
      const primaryColor = isSeleneiraAsc ? 0x9cfcff : isSylvanaAsc ? 0xffa6d4 : weapon.color;
      const primaryTrail = isSeleneiraAsc ? 0xffe57f : isSylvanaAsc ? 0xffe57f : weapon.trailColor;
      const primarySize = (weapon.projectileSize || 0.25) * (ascFx ? 1.18 : 1.0);
      this.spawnMuzzleFlash(muzzleX, muzzleZ, ascFx ? 0xffe57f : primaryColor);

      this.spawnProjectile({
        x: player.x + Math.cos(aimAngle) * 0.7,
        z: player.z + Math.sin(aimAngle) * 0.7,
        vx: Math.cos(aimAngle) * weapon.speed,
        vz: Math.sin(aimAngle) * weapon.speed,
        radius: primarySize,
        life: weapon.range / weapon.speed,
        fromPlayer: true,
        damage: scaledDmg,
        critChance: totalCrit,
        critMult: weapon.critMult,
        pierce: weapon.pierce || 0,
        bounces: (weapon.bounces || 0) + bonusBounces,
        slowDuration: weapon.slowDuration || 0,
        leavesEmbers: weapon.leavesEmbers || false,
        color: primaryColor,
        trailColor: primaryTrail,
        ascendedFx: ascFx,
        ascendedRingColor: isSeleneiraAsc ? 0xffe57f : isSylvanaAsc ? 0xffe57f : 0xffe57f,
        weaponRef: weapon,
      });

      // Seleneira Lv5 / Apollon Starbow / Celestial Ring extra side shards
      if (weapon.extraShards) {
        const shardOffsets = [-0.17, 0.17];
        const shardBounces = weapon.bounces ? Math.max(1, Math.floor(weapon.bounces * 0.5)) + bonusBounces : bonusBounces;
        for (const off of shardOffsets) {
          const ang = aimAngle + off;
          this.spawnProjectile({
            x: player.x + Math.cos(ang) * 0.7,
            z: player.z + Math.sin(ang) * 0.7,
            vx: Math.cos(ang) * (weapon.speed * 0.92),
            vz: Math.sin(ang) * (weapon.speed * 0.92),
            radius: ascFx ? 0.22 : 0.18,
            life: (weapon.range * 0.75) / weapon.speed,
            fromPlayer: true,
            damage: Math.round(scaledDmg * 0.55),
            critChance: totalCrit,
            critMult: weapon.critMult,
            bounces: shardBounces,
            color: ascFx ? 0xffe57f : weapon.trailColor,
            trailColor: ascFx ? 0xc59bff : weapon.color,
            ascendedFx: ascFx,
            ascendedRingColor: 0x9cfcff,
            weaponRef: weapon,
          });
        }
      }

      if (weapon.type === 'spore_bounce') this.game.sound.playSpore();
      else this.game.sound.playBow();
    }

    return true;
  }

  _performMeleeSwing(player, weapon, aimAngle, totalCrit, ascendedFx = false, dmgMult = 1.0, bonusBounces = 0) {
    const isHeavy = weapon.type === 'melee_cone';
    this.game.sound.playMelee(isHeavy);
    this.game.addShake(isHeavy ? (ascendedFx ? 0.24 : 0.18) : (ascendedFx ? 0.12 : 0.08));

    const halfArc = ((weapon.arcDeg || 110) * Math.PI) / 360;
    const range = weapon.range || 3.5;

    // Visual slash arc (Dual-Layer Golden Radiant Crescent when Ascended!)
    if (ascendedFx) {
      const arcGroup = new THREE.Group();
      const outerColor = isHeavy ? 0xffb740 : 0x68f0c2;
      const outerGeo = new THREE.RingGeometry(range * 0.38, range * 1.06, 20, 1, -halfArc, halfArc * 2);
      outerGeo.rotateX(-Math.PI / 2);
      const outerMat = new THREE.MeshBasicMaterial({
        color: outerColor,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      outerMat.userData.baseOpacity = 0.78;
      const outerMesh = new THREE.Mesh(outerGeo, outerMat);

      const innerGeo = new THREE.RingGeometry(range * 0.64, range * 1.0, 20, 1, -halfArc * 0.92, halfArc * 1.84);
      innerGeo.rotateX(-Math.PI / 2);
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xfff0a0,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      innerMat.userData.baseOpacity = 0.95;
      const innerMesh = new THREE.Mesh(innerGeo, innerMat);
      innerMesh.position.y = 0.06;

      arcGroup.add(outerMesh, innerMesh);
      arcGroup.position.set(player.x, 0.9, player.z);
      arcGroup.rotation.y = -aimAngle;
      this.scene.add(arcGroup);
      this.vfxTransient.push({ mesh: arcGroup, life: 0.22, maxLife: 0.22, type: 'arc' });

      // Radiant golden sparks along swing arc
      for (let s = -1; s <= 1; s++) {
        const sa = aimAngle + s * halfArc * 0.55;
        this.spawnParticles(
          player.x + Math.cos(sa) * range * 0.78,
          0.95,
          player.z + Math.sin(sa) * range * 0.78,
          isHeavy ? 0xffe27a : 0x72ffd0,
          2,
          4.2,
          0.9
        );
      }
    } else {
      const arcGeo = new THREE.RingGeometry(range * 0.45, range, 18, 1, -halfArc, halfArc * 2);
      arcGeo.rotateX(-Math.PI / 2);
      const arcMat = new THREE.MeshBasicMaterial({
        color: weapon.trailColor || weapon.color,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      arcMat.userData.baseOpacity = 0.78;
      const arcMesh = new THREE.Mesh(arcGeo, arcMat);
      arcMesh.position.set(player.x, 0.9, player.z);
      arcMesh.rotation.y = -aimAngle;
      this.scene.add(arcMesh);
      this.vfxTransient.push({ mesh: arcMesh, life: 0.16, maxLife: 0.16, type: 'arc' });
    }

    const baseMeleeDmg = Math.round(weapon.damage * dmgMult);

    // Hit enemies & boss inside cone
    const targets = this._getAllLivingTargets();
    for (const t of targets) {
      if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, t.x, t.z, t.radius)) {
        const dmg = weapon.type === 'melee_fan' ? baseMeleeDmg * (weapon.pellets === 3 ? 1.15 : 1.0) : baseMeleeDmg;
        this.damageTarget(t, dmg, totalCrit, weapon.critMult, weapon);
        if (weapon.stunDuration && t.applyStun) t.applyStun(weapon.stunDuration);
        if (weapon.slowDuration && t.applySlow) t.applySlow(weapon.slowDuration);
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
        this.damageCrate(cr, baseMeleeDmg);
      }
    }

    // Hit destructible traps inside cone
    for (const tr of this.game.dungeon.trapManager.getDestructibleTraps()) {
      if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, tr.x, tr.z, tr.radius)) {
        this.game.dungeon.trapManager.damageTrap(tr, baseMeleeDmg, this.game);
      }
    }

    // Hit destructible Mana Crystal / Gold Statue structure inside cone
    const st = this.game.dungeon.destructibleStructure;
    if (st && st.alive && isPointInCone(player.x, player.z, aimAngle, range, halfArc, st.x, st.z, st.radius)) {
      this.damageStructure(st, baseMeleeDmg);
    }

    // Kronar Lv5 / Thunder Halberd / Titan Greataxe / Olympus Breaker Seismic Wave
    if (weapon.seismicWave) {
      if (ascendedFx) {
        this.spawnShockwave(player.x + Math.cos(aimAngle) * 1.2, player.z + Math.sin(aimAngle) * 1.2, 2.2, 0xffe27a, 0.24);
      }
      this.spawnProjectile({
        x: player.x + Math.cos(aimAngle) * 1.1,
        z: player.z + Math.sin(aimAngle) * 1.1,
        vx: Math.cos(aimAngle) * (ascendedFx ? 16.5 : 15),
        vz: Math.sin(aimAngle) * (ascendedFx ? 16.5 : 15),
        radius: ascendedFx ? 0.68 : 0.55,
        life: ascendedFx ? 0.50 : 0.45,
        fromPlayer: true,
        damage: Math.round(baseMeleeDmg * 0.72),
        critChance: totalCrit,
        critMult: weapon.critMult,
        pierce: 4,
        bounces: bonusBounces,
        color: ascendedFx ? 0xffe27a : weapon.color,
        trailColor: ascendedFx ? 0xff9f1c : 0xffffff,
        ascendedFx,
        ascendedRingColor: 0xfff5c2,
        weaponRef: weapon,
      });
    }

    // Zephyrion Lv5 / Melee Fan Wind Crescent Waves (1, 2 or 3 blades depending on weapon.windWaveCount)
    if (weapon.windWave) {
      const waveCount = weapon.windWaveCount || 3;
      const angles =
        waveCount === 1
          ? [aimAngle]
          : waveCount === 2
          ? [aimAngle - 0.12, aimAngle + 0.12]
          : [aimAngle - 0.16, aimAngle, aimAngle + 0.16];
      for (const a of angles) {
        this.spawnProjectile({
          x: player.x + Math.cos(a) * 0.9,
          z: player.z + Math.sin(a) * 0.9,
          vx: Math.cos(a) * (ascendedFx ? 22 : 20),
          vz: Math.sin(a) * (ascendedFx ? 22 : 20),
          radius: ascendedFx ? 0.30 : 0.24,
          life: ascendedFx ? 0.54 : 0.48,
          fromPlayer: true,
          damage: Math.round(baseMeleeDmg * 0.75),
          critChance: totalCrit,
          critMult: weapon.critMult,
          pierce: 1,
          bounces: bonusBounces,
          slowDuration: weapon.slowDuration || 0,
          color: ascendedFx ? 0xffe57f : weapon.color,
          trailColor: ascendedFx ? 0x72ffd0 : weapon.trailColor,
          ascendedFx,
          ascendedRingColor: 0x72ffd0,
          weaponRef: weapon,
        });
      }
    }
  }

  fireAstralBeam(ox, oz, angle, length, width, damage, guaranteedFirstCrit = false, weaponRef = null, critChance = 0.28, ascendedFx = false) {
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

    // Beam visual (Tri-Layer Gilded Empress Beam when Ascended!)
    if (ascendedFx) {
      const beamGroup = new THREE.Group();
      const makeBand = (bandW, col, op, yOff) => {
        const g = new THREE.PlaneGeometry(finalLen, bandW);
        g.rotateX(-Math.PI / 2);
        g.translate(finalLen * 0.5, yOff, 0);
        const m = new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: op,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        m.userData.baseOpacity = op;
        return new THREE.Mesh(g, m);
      };
      beamGroup.add(
        makeBand(width * 1.28, 0xc48cff, 0.52, 0.0),
        makeBand(width * 0.80, 0xffe27a, 0.88, 0.03),
        makeBand(width * 0.34, 0xe8ffff, 0.98, 0.06)
      );
      beamGroup.position.set(ox, 0.95, oz);
      beamGroup.rotation.y = -angle;
      this.scene.add(beamGroup);
      this.vfxTransient.push({ mesh: beamGroup, life: 0.38, maxLife: 0.38, type: 'beam' });

      this.spawnShockwave(ox, oz, 2.3, 0xffe27a, 0.26);
      for (const frac of [0.25, 0.55, 0.85]) {
        const bx = ox + Math.cos(angle) * (finalLen * frac);
        const bz = oz + Math.sin(angle) * (finalLen * frac);
        this.spawnParticles(bx, 1.0, bz, 0xffe57f, 4, 4.5, 1.0);
      }
    } else {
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
      beamMat.userData.baseOpacity = 0.92;
      const mesh = new THREE.Mesh(beamGeo, beamMat);
      mesh.position.set(ox, 0.95, oz);
      mesh.rotation.y = -angle;
      this.scene.add(mesh);
      this.vfxTransient.push({ mesh, life: 0.28, maxLife: 0.28, type: 'beam' });
    }

    let firstHit = true;
    for (const t of this._getAllLivingTargets()) {
      const d2 = pointToSegmentDistSq(t.x, t.z, ox, oz, endX, endZ);
      const hitRad = width * 0.55 + t.radius;
      if (d2 <= hitRad * hitRad) {
        const effCrit = guaranteedFirstCrit && firstHit ? 1.0 : critChance;
        firstHit = false;
        this.damageTarget(t, damage, effCrit, 2.05, weaponRef);
        if (weaponRef?.slowDuration && t.applySlow) t.applySlow(weaponRef.slowDuration);
        if (weaponRef?.stunDuration && t.applyStun) t.applyStun(weaponRef.stunDuration);
        this.spawnParticles(t.x, 1.0, t.z, ascendedFx ? 0xffe57f : 0x8ef7ff, ascendedFx ? 14 : 10, 5.5);
        if (ascendedFx) {
          this.spawnShockwave(t.x, t.z, 1.7, 0x9cfcff, 0.22);
        }
      }
    }

    for (const cr of this.game.dungeon.crates) {
      if (!cr.alive) continue;
      const d2 = pointToSegmentDistSq(cr.x, cr.z, ox, oz, endX, endZ);
      if (d2 <= (width * 0.5 + cr.radius) ** 2) {
        this.damageCrate(cr, damage);
      }
    }

    for (const tr of this.game.dungeon.trapManager.getDestructibleTraps()) {
      const d2 = pointToSegmentDistSq(tr.x, tr.z, ox, oz, endX, endZ);
      if (d2 <= (width * 0.5 + tr.radius) ** 2) {
        this.game.dungeon.trapManager.damageTrap(tr, damage, this.game);
      }
    }

    const beamSt = this.game.dungeon.destructibleStructure;
    if (beamSt && beamSt.alive) {
      const d2 = pointToSegmentDistSq(beamSt.x, beamSt.z, ox, oz, endX, endZ);
      if (d2 <= (width * 0.5 + beamSt.radius) ** 2) {
        this.damageStructure(beamSt, damage);
      }
    }
  }

  launchParabolicBomb(cfg) {
    const ascFx = Boolean(cfg.ascendedFx);
    const coreRad = cfg.isMega ? (ascFx ? 0.64 : 0.56) : (ascFx ? 0.40 : 0.36);
    const mat = new THREE.MeshBasicMaterial({ color: cfg.color || 0xff6b35 });
    const core = addOutline(
      new THREE.Mesh(new THREE.IcosahedronGeometry(coreRad, 1), mat),
      0.052,
      INK_HEX
    );

    let mesh = core;
    if (ascFx) {
      // Crowned Solar-Magma Meteor with spinning golden ring
      const g = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe57f });
      const ring = addOutline(
        new THREE.Mesh(new THREE.TorusGeometry(coreRad * 1.48, coreRad * 0.16, 5, 8), ringMat),
        0.04,
        INK_HEX
      );
      ring.rotation.x = Math.PI / 3;
      g.add(core, ring);
      mesh = g;
    }

    mesh.position.set(cfg.startX, 1.2, cfg.startZ);
    this.scene.add(mesh);

    // Telegraph landing circle shadow on the ground!
    const shadowMat = new THREE.MeshBasicMaterial({
      color: cfg.isEnemy ? 0xff2244 : ascFx ? 0xffc83b : 0xff7b1c,
      transparent: true,
      opacity: ascFx ? 0.48 : 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(new THREE.RingGeometry(cfg.radius * 0.84, cfg.radius, 28), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(cfg.targetX, 0.09, cfg.targetZ);
    this.scene.add(shadow);

    this.bombs.push({
      ...cfg,
      ascendedFx: ascFx,
      mesh,
      shadow,
      t: 0,
      arcHeight: cfg.isMega ? 5.6 : 3.8,
    });
  }

  explodeArea({ x, z, radius, damage, stunDuration = 0, color = 0xff6b2b, destroyCrates = true, leavesEmbers = false, emberDuration = 3.5, critChance = 0.15, critMult = 1.8, isEnemy = false, hitsAll = false, weaponRef = null, ascendedFx = false }) {
    this.spawnShockwave(x, z, radius, color, 0.38);
    this.spawnParticles(x, 0.6, z, color, ascendedFx ? 22 : 18, 7.5, ascendedFx ? 1.4 : 1.3);
    if (ascendedFx) {
      this.spawnShockwave(x, z, radius * 0.72, 0xffe57f, 0.32);
      this.spawnParticles(x, 0.8, z, 0xfff2a6, 12, 8.8, 1.2);
    }
    this.game.addShake(radius > 3.5 ? 0.52 : 0.28);

    if (isEnemy || hitsAll) {
      const p = this.game.player;
      if (p.alive && dist2D(x, z, p.x, p.z) <= radius + p.radius * 0.75) {
        p.takeHit(this.game, hitsAll);
      }
      if (isEnemy && !hitsAll) return;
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
      for (const tr of this.game.dungeon.trapManager.getDestructibleTraps()) {
        if (tr.alive && dist2D(x, z, tr.x, tr.z) <= radius + tr.radius) {
          this.game.dungeon.trapManager.damageTrap(tr, damage, this.game);
        }
      }
      const expSt = this.game.dungeon.destructibleStructure;
      if (expSt && expSt.alive && dist2D(x, z, expSt.x, expSt.z) <= radius + expSt.radius) {
        this.damageStructure(expSt, damage);
      }
    }

    if (leavesEmbers) {
      this._spawnEmberPatch(x, z, Math.max(1.8, radius * 0.72), emberDuration, ascendedFx);
    }
  }

  _spawnEmberPatch(x, z, radius, duration, ascendedFx = false) {
    let mesh;
    if (ascendedFx) {
      const g = new THREE.Group();
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xff7b1c,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      fillMat.userData.baseOpacity = 0.48;
      const fill = new THREE.Mesh(new THREE.CircleGeometry(radius, 22), fillMat);
      fill.rotation.x = -Math.PI / 2;

      const rimMat = new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.74,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      rimMat.userData.baseOpacity = 0.74;
      const rim = new THREE.Mesh(new THREE.RingGeometry(radius * 0.84, radius, 22), rimMat);
      rim.rotation.x = -Math.PI / 2;
      rim.position.y = 0.02;

      g.add(fill, rim);
      g.position.set(x, 0.07, z);
      mesh = g;
    } else {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff5a1f,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mat.userData.baseOpacity = 0.45;
      mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 22), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.07, z);
    }
    this.scene.add(mesh);
    this.embers.push({ x, z, radius, life: duration, tickTimer: 0.2, mesh, ascendedFx });
  }

  spawnSacredTree(x, z, radius, duration, pulseInterval, upgraded, ascended = false) {
    const mesh = createSacredTreeMesh(radius, ascended);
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
      ascended: Boolean(ascended),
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
      if (finalDmg >= 35 || target.isBoss) {
        this.game.triggerHitStop(0.024);
      }
      this.game.spawnFloatingText(target.x, 2.2, target.z, `¡${finalDmg}!`, 'crit');
      this.spawnParticles(target.x, 1.2, target.z, 0xffd15c, 9, 5.5, 1.15);

      // Blessing: Críticos Fulminantes (chains a lightning bolt to nearest enemy for 60% damage!)
      if (this.game.player.hasBlessing('thunder_crits')) {
        this._triggerChainLightning(target, Math.max(4, Math.round(finalDmg * 0.6)));
      }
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

  _triggerChainLightning(sourceTarget, chainDmg) {
    let best = null;
    let bestDist = 7.2;
    for (const t of this._getAllLivingTargets()) {
      if (!t.alive || t === sourceTarget) continue;
      const d = dist2D(sourceTarget.x, sourceTarget.z, t.x, t.z);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    if (!best) return;

    const ang = angleBetween(sourceTarget.x, sourceTarget.z, best.x, best.z);
    const boltGeo = new THREE.PlaneGeometry(bestDist, 0.32);
    boltGeo.rotateX(-Math.PI / 2);
    boltGeo.translate(bestDist * 0.5, 0, 0);
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0xffe57f,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    boltMat.userData.baseOpacity = 0.95;
    const mesh = new THREE.Mesh(boltGeo, boltMat);
    mesh.position.set(sourceTarget.x, 1.05, sourceTarget.z);
    mesh.rotation.y = -ang;
    this.scene.add(mesh);
    this.vfxTransient.push({ mesh, life: 0.18, maxLife: 0.18, type: 'beam' });

    best.takeDamage(chainDmg, this.game);
    this.game.sound.playZap();
    this.game.spawnFloatingText(best.x, 2.1, best.z, `⚡${chainDmg}`, 'crit');
    this.spawnParticles(best.x, 1.1, best.z, 0xffe57f, 8, 5.2, 0.95);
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

      // Tighter, riskier crate drops:
      // 38% Empty | 26% Mana (2-8) | 24% Run Gold Coins (2-6) | 8% HP Heart | 4% Hidden Chest
      const roll = Math.random();
      if (roll < 0.38) {
        // Empty crate: no loot drop!
      } else if (roll < 0.64) {
        this.spawnPickup(crate.x, crate.z, 'mana', randInt(2, 8));
      } else if (roll < 0.88) {
        this.spawnPickup(crate.x, crate.z, 'gold', randInt(2, 6));
      } else if (roll < 0.96) {
        this.spawnPickup(crate.x, crate.z, 'hp', 1);
      } else {
        this.game.dungeon.spawnChest(crate.x, crate.z, false);
        this.game.spawnFloatingText(crate.x, 1.8, crate.z, '¡COFRE OCULTO!', 'crit');
      }
    }
  }

  /**
   * Damages a destructible Mana Crystal Structure (80–180 Mana) or Golden Deity Statue (20–50 Gold).
   */
  damageStructure(struct, dmg) {
    if (!struct || !struct.alive) return false;
    const finalDmg = Math.max(1, Math.round(dmg));
    struct.hp -= finalDmg;
    struct.flashTimer = 0.09;

    const ud = struct.mesh.userData;
    if (ud.body) setHitFlash(ud.body, true);
    if (ud.hpBg && ud.hpFill) {
      ud.hpBg.visible = true;
      const ratio = Math.max(0.001, struct.hp / struct.maxHp);
      ud.hpFill.scale.x = ratio;
      ud.hpFill.position.x = -(1 - ratio) * 0.81;
    }

    const isMana = struct.kind === 'mana';
    const sparkHex = isMana ? 0xb78cff : 0xffd15c;
    this.game.sound.playHit();
    this.game.addShake(0.07);
    this.spawnParticles(struct.x, 1.5, struct.z, sparkHex, 6, 4.8, 0.95);
    this.game.spawnFloatingText(struct.x, 2.35, struct.z, `${finalDmg}`, 'dmg');

    if (struct.hp <= 0) {
      struct.alive = false;
      struct.hp = 0;
      if (ud.body) ud.body.visible = false;
      if (ud.shards) ud.shards.visible = false;
      if (ud.halo) ud.halo.visible = false;
      if (ud.hpBg) ud.hpBg.visible = false;
      if (ud.glow) ud.glow.material.opacity = 0.14;
      if (this.game.dungeon.roomNode) {
        this.game.dungeon.roomNode.structureData = { kind: struct.kind, alive: false };
      }

      this.game.sound.playCrateBreak();
      this.game.sound.playChestOpen();
      this.game.triggerHitStop(0.032);
      this.game.addShake(0.48);
      this.game.addZoomPunch(-1.8);
      this.spawnShockwave(struct.x, struct.z, 4.4, sparkHex, 0.5);
      this.spawnParticles(struct.x, 1.4, struct.z, sparkHex, 26, 8.2, 1.45);

      if (isMana) {
        const totalMana = randInt(80, 180);
        const orbCount = 8;
        const base = Math.floor(totalMana / orbCount);
        let rem = totalMana - base * orbCount;
        for (let i = 0; i < orbCount; i++) {
          const val = base + (rem > 0 ? 1 : 0);
          if (rem > 0) rem -= 1;
          const a = (i / orbCount) * Math.PI * 2 + Math.random() * 0.4;
          const dist = randRange(1.25, 2.1);
          this.spawnPickup(struct.x + Math.cos(a) * dist, struct.z + Math.sin(a) * dist, 'mana', val);
        }
        this.game.spawnFloatingText(struct.x, 2.5, struct.z, `¡+${totalMana} ✦ MANÁ!`, 'mana');
        this.game.showAnnouncement(`✦ ¡CRISTAL DESTRUIDO! +${totalMana} PUNTOS DE MANÁ`, 2.2);
      } else {
        const totalGold = randInt(20, 50);
        const coinCount = 7;
        const base = Math.floor(totalGold / coinCount);
        let rem = totalGold - base * coinCount;
        for (let i = 0; i < coinCount; i++) {
          const val = base + (rem > 0 ? 1 : 0);
          if (rem > 0) rem -= 1;
          const a = (i / coinCount) * Math.PI * 2 + Math.random() * 0.4;
          const dist = randRange(1.25, 2.1);
          this.spawnPickup(struct.x + Math.cos(a) * dist, struct.z + Math.sin(a) * dist, 'gold', val);
        }
        this.game.spawnFloatingText(struct.x, 2.5, struct.z, `¡+${totalGold} 🪙 ORO!`, 'gold');
        this.game.showAnnouncement(`🪙 ¡ESTATUA DESTRUIDA! +${totalGold} PIEZAS DE ORO`, 2.2);
      }
      return true;
    }
    return false;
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

  // ==================== AETHERION: SKY LIGHTNING ORB, CHAIN LIGHTNING & STATIC CHARGE ====================

  /**
   * Builds a chunky 3D jagged lightning arc between any two 3D points (x1,y1,z1) -> (x2,y2,z2)
   * with a bright core and electric outer glow sleeve, registered in vfxTransient for smooth fade + disposal.
   */
  _spawnLightningBolt3D(p1, p2, { segments = 5, jitter = 0.32, coreWidth = 0.12, glowWidth = 0.28, coreHex = 0xffffff, glowHex = 0x38c9ff, life = 0.24 } = {}) {
    const g = new THREE.Group();
    const start = new THREE.Vector3(p1.x, p1.y, p1.z);
    const end = new THREE.Vector3(p2.x, p2.y, p2.z);
    const axis = new THREE.Vector3().subVectors(end, start);
    const totalLen = axis.length();
    if (totalLen < 0.08) return;

    const dir = axis.clone().normalize();
    const refUp = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const perpA = new THREE.Vector3().crossVectors(dir, refUp).normalize();
    const perpB = new THREE.Vector3().crossVectors(dir, perpA).normalize();

    const pts = [start];
    for (let i = 1; i < segments; i++) {
      const f = i / segments;
      const pt = new THREE.Vector3().lerpVectors(start, end, f);
      const env = Math.sin(f * Math.PI);
      pt.addScaledVector(perpA, randRange(-jitter, jitter) * env);
      pt.addScaledVector(perpB, randRange(-jitter, jitter) * env);
      pts.push(pt);
    }
    pts.push(end);

    const upVec = new THREE.Vector3(0, 1, 0);
    const coreMat = new THREE.MeshBasicMaterial({
      color: coreHex,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
    });
    coreMat.userData.baseOpacity = 0.98;

    const glowMat = new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    glowMat.userData.baseOpacity = 0.68;

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const segVec = new THREE.Vector3().subVectors(b, a);
      const segLen = Math.max(0.05, segVec.length());
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(upVec, segVec.clone().normalize());

      const coreMesh = new THREE.Mesh(new THREE.BoxGeometry(coreWidth, segLen + 0.06, coreWidth), coreMat);
      coreMesh.position.copy(mid);
      coreMesh.quaternion.copy(quat);

      const glowMesh = new THREE.Mesh(new THREE.BoxGeometry(glowWidth, segLen + 0.08, glowWidth), glowMat);
      glowMesh.position.copy(mid);
      glowMesh.quaternion.copy(quat);

      g.add(glowMesh, coreMesh);
    }

    this.scene.add(g);
    this.vfxTransient.push({ mesh: g, life, maxLife: life, type: 'lightning' });
  }

  /**
   * Calls a vertical jagged sky-to-ground thunderbolt column onto (x, z) + ground impact flash.
   */
  _spawnSkyBolt3D(x, z, radius = 2.2, ascendedFx = false) {
    const glowHex = ascendedFx ? 0xffe57f : 0x38c9ff;
    const coreHex = ascendedFx ? 0xfff8cf : 0xe8fbff;
    const topX = x + randRange(-0.85, 0.85);
    const topZ = z + randRange(-0.85, 0.85);

    this._spawnLightningBolt3D(
      { x: topX, y: 14.5, z: topZ },
      { x, y: 0.15, z },
      {
        segments: 7,
        jitter: ascendedFx ? 0.56 : 0.44,
        coreWidth: ascendedFx ? 0.24 : 0.18,
        glowWidth: ascendedFx ? 0.58 : 0.44,
        coreHex,
        glowHex,
        life: 0.34,
      }
    );

    if (ascendedFx) {
      // Twin golden-cyan storm helix bolt for Rey de la Tempestad!
      this._spawnLightningBolt3D(
        { x: x + randRange(-1.4, 1.4), y: 14.2, z: z + randRange(-1.4, 1.4) },
        { x: x + randRange(-0.35, 0.35), y: 0.2, z: z + randRange(-0.35, 0.35) },
        {
          segments: 6,
          jitter: 0.62,
          coreWidth: 0.14,
          glowWidth: 0.36,
          coreHex: 0xffffff,
          glowHex: 0x52d6ff,
          life: 0.32,
        }
      );
    }

    // Scorched bright electric disc flash on impact
    const discMat = new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    discMat.userData.baseOpacity = 0.52;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.85, 22), discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, 0.11, z);
    this.scene.add(disc);
    this.vfxTransient.push({ mesh: disc, life: 0.22, maxLife: 0.22, type: 'lightning' });
  }

  /**
   * Queues an Orbe del Relámpago ground target marker that calls down a sky lightning bolt after `delay` seconds (0.20–0.22s).
   * Ignores walls/obstacles and, when evolved (chainTargets > 0), hits a larger area and arcs to nearby enemies!
   */
  launchLightningStrike(cfg) {
    const ascFx = Boolean(cfg.ascendedFx);
    const ringHex = ascFx ? 0xffe57f : cfg.color || 0x38c9ff;
    const g = new THREE.Group();

    const outerMat = new THREE.MeshBasicMaterial({
      color: ringHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(new THREE.RingGeometry(cfg.radius * 0.86, cfg.radius, 28), outerMat);
    outer.rotation.x = -Math.PI / 2;

    const fillMat = new THREE.MeshBasicMaterial({
      color: ringHex,
      transparent: true,
      opacity: 0.20,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fill = new THREE.Mesh(new THREE.CircleGeometry(cfg.radius * 0.86, 24), fillMat);
    fill.rotation.x = -Math.PI / 2;

    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(new THREE.RingGeometry(cfg.radius * 0.72, cfg.radius * 0.84, 20), innerMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.02;

    g.add(fill, outer, inner);
    g.position.set(cfg.targetX, 0.095, cfg.targetZ);
    this.scene.add(g);

    this.lightningStrikes.push({
      ...cfg,
      ascendedFx: ascFx,
      marker: g,
      innerRing: inner,
      fillMesh: fill,
      t: 0,
      delay: Math.max(0.05, cfg.delay || 0.22),
    });
  }

  _updateLightningStrikes(dt) {
    for (let i = this.lightningStrikes.length - 1; i >= 0; i--) {
      const ls = this.lightningStrikes[i];
      ls.t += dt / ls.delay;
      const p = Math.min(1, ls.t);

      // Contracting electric ring signals exact instant of sky-bolt impact!
      const shrink = Math.max(0.14, 1.0 - p * 0.84);
      ls.innerRing.scale.setScalar(shrink);
      ls.innerRing.rotation.z += dt * 9.0;
      ls.fillMesh.material.opacity = 0.16 + p * 0.34;

      if (p >= 1) {
        this._detonateLightningStrike(ls);
        this.scene.remove(ls.marker);
        this._disposeObject(ls.marker);
        this.lightningStrikes.splice(i, 1);
      }
    }
  }

  _detonateLightningStrike(ls) {
    const { targetX: x, targetZ: z, radius, damage, critChance, critMult, weaponRef, ascendedFx, chainTargets, chainRadius, chainDmgRatio } = ls;
    const isEvolved = chainTargets > 0;
    const fxHex = ascendedFx ? 0xffe57f : 0x38c9ff;

    this._spawnSkyBolt3D(x, z, radius, ascendedFx);
    this.spawnShockwave(x, z, radius, fxHex, 0.34);
    this.spawnParticles(x, 0.8, z, fxHex, ascendedFx ? 20 : 14, 7.6, ascendedFx ? 1.3 : 1.15);
    if (ascendedFx) {
      this.spawnShockwave(x, z, radius * 0.65, 0x52d6ff, 0.28);
      this.spawnParticles(x, 1.1, z, 0xffffff, 10, 8.4, 1.0);
    }
    this.game.sound.playThunderStrike(ascendedFx || isEvolved);
    this.game.addShake(isEvolved ? 0.34 : 0.22);

    const targets = this._getAllLivingTargets();
    const struckTargets = new Set();

    // 1) Primary sky-bolt area impact
    for (const t of targets) {
      if (!t.alive) continue;
      if (dist2D(x, z, t.x, t.z) <= radius + t.radius) {
        struckTargets.add(t);
        this.damageTarget(t, damage, critChance, critMult, weaponRef);
        this.triggerStaticChargeHit(t);
      }
    }

    // Crates, destructible traps & Mana/Gold structures
    for (const cr of this.game.dungeon.crates) {
      if (cr.alive && dist2D(x, z, cr.x, cr.z) <= radius + cr.radius) {
        this.damageCrate(cr, damage);
      }
    }
    for (const tr of this.game.dungeon.trapManager.getDestructibleTraps()) {
      if (tr.alive && dist2D(x, z, tr.x, tr.z) <= radius + tr.radius) {
        this.game.dungeon.trapManager.damageTrap(tr, damage, this.game);
      }
    }
    const st = this.game.dungeon.destructibleStructure;
    if (st && st.alive && dist2D(x, z, st.x, st.z) <= radius + st.radius) {
      this.damageStructure(st, damage);
    }

    // 2) Evolved Lv.5 Orbe del Relámpago (+★): disperses crackling lightning arcs to nearest enemies!
    if (chainTargets > 0) {
      const livingNow = this._getAllLivingTargets();
      let anchor = { x, y: 1.05, z };
      // Prefer branching out from the closest struck victim if one survived, else impact center
      for (const s of struckTargets) {
        if (s.alive) {
          anchor = { x: s.x, y: 1.15, z: s.z };
          break;
        }
      }

      const arcHit = new Set();
      const arcDmg = Math.max(4, Math.round(damage * (chainDmgRatio || 0.65)));
      const maxJumpDist = chainRadius || 6.4;

      for (let hop = 0; hop < chainTargets; hop++) {
        // First prefer living enemies OUTSIDE the primary strike; fall back to another distinct target
        let next = null;
        let bestDist = maxJumpDist;
        for (const cand of livingNow) {
          if (!cand.alive || arcHit.has(cand) || struckTargets.has(cand)) continue;
          const d = dist2D(anchor.x, anchor.z, cand.x, cand.z);
          if (d <= bestDist) {
            bestDist = d;
            next = cand;
          }
        }
        if (!next) {
          for (const cand of livingNow) {
            if (!cand.alive || arcHit.has(cand)) continue;
            const d = dist2D(anchor.x, anchor.z, cand.x, cand.z);
            if (d > 0.35 && d <= bestDist) {
              bestDist = d;
              next = cand;
            }
          }
        }
        if (!next) break;

        arcHit.add(next);
        this._spawnLightningBolt3D(
          anchor,
          { x: next.x, y: 1.15, z: next.z },
          {
            segments: 5,
            jitter: 0.30,
            coreWidth: ascendedFx ? 0.14 : 0.10,
            glowWidth: ascendedFx ? 0.34 : 0.24,
            coreHex: ascendedFx ? 0xfff8cf : 0xe8fbff,
            glowHex: fxHex,
            life: 0.24,
          }
        );
        this.damageTarget(next, arcDmg, critChance * 0.85, critMult, weaponRef);
        if (next.applyStun) next.applyStun(0.25);
        this.spawnParticles(next.x, 1.05, next.z, fxHex, 7, 5.2, 0.95);
        this.triggerStaticChargeHit(next);
        anchor = { x: next.x, y: 1.15, z: next.z };
      }
    }
  }

  /**
   * Aetherion Divine Ability ("Cadena del Trueno"):
   * Launches a high-voltage lightning bolt that jumps across up to `maxChains` enemies with 3D jagged arcs & stun.
   * When Ascended ("Rey de la Tempestad"), also summons golden sky-bolts onto every chained victim!
   */
  castChainLightning(player, targetPos, aimAngle, cfg) {
    const {
      damage = 72,
      maxChains = 4,
      chainRadius = 7.2,
      stunDuration = 0.7,
      critChance = 0.25,
      critMult = 1.95,
      ascendedFx = false,
    } = cfg;

    const fxHex = ascendedFx ? 0xffe57f : 0x38c9ff;
    const coreHex = ascendedFx ? 0xfff8cf : 0xffffff;
    const targets = this._getAllLivingTargets();

    // Pick best primary target: nearest to aimed point (<= 6.5m), else nearest along aim direction, else closest overall
    let first = null;
    let bestScore = Infinity;
    const dirX = Math.cos(aimAngle);
    const dirZ = Math.sin(aimAngle);

    for (const t of targets) {
      if (!t.alive) continue;
      const distPlayer = dist2D(player.x, player.z, t.x, t.z);
      if (distPlayer > 18.5) continue;
      const distAim = dist2D(targetPos.x, targetPos.z, t.x, t.z);
      const dx = t.x - player.x;
      const dz = t.z - player.z;
      const dot = (dx * dirX + dz * dirZ) / Math.max(0.01, distPlayer);
      const score = distAim <= 6.5 ? distAim : distPlayer * (dot > 0.25 ? 0.85 : 1.45);
      if (score < bestScore) {
        bestScore = score;
        first = t;
      }
    }

    this.spawnShockwave(player.x, player.z, ascendedFx ? 3.2 : 2.3, fxHex, 0.30);

    // If no enemies exist (e.g., Mana/Gold safe room), fire straight lightning strike at aimed point!
    if (!first) {
      const tx = targetPos.x;
      const tz = targetPos.z;
      this._spawnLightningBolt3D(
        { x: player.x, y: 1.25, z: player.z },
        { x: tx, y: 1.0, z: tz },
        { segments: 6, jitter: 0.34, coreWidth: 0.16, glowWidth: 0.38, coreHex, glowHex: fxHex, life: 0.30 }
      );
      this._spawnSkyBolt3D(tx, tz, 2.6, ascendedFx);
      this.game.sound.playThunderStrike(true);
      this.game.addShake(0.36);

      for (const cr of this.game.dungeon.crates) {
        if (cr.alive && dist2D(tx, tz, cr.x, cr.z) <= 2.8 + cr.radius) this.damageCrate(cr, damage);
      }
      for (const tr of this.game.dungeon.trapManager.getDestructibleTraps()) {
        if (tr.alive && dist2D(tx, tz, tr.x, tr.z) <= 2.8 + tr.radius) {
          this.game.dungeon.trapManager.damageTrap(tr, damage, this.game);
        }
      }
      const st = this.game.dungeon.destructibleStructure;
      if (st && st.alive && dist2D(tx, tz, st.x, st.z) <= 3.0 + st.radius) {
        this.damageStructure(st, damage);
      }
      return 0;
    }

    // Build ordered chain across up to maxChains distinct enemies
    const chain = [first];
    const visited = new Set([first]);
    let cur = first;

    for (let step = 1; step < maxChains; step++) {
      let next = null;
      let bestD = chainRadius;
      for (const cand of targets) {
        if (!cand.alive || visited.has(cand)) continue;
        const d = dist2D(cur.x, cur.z, cand.x, cand.z);
        if (d <= bestD) {
          bestD = d;
          next = cand;
        }
      }
      if (!next) break;
      visited.add(next);
      chain.push(next);
      cur = next;
    }

    this.game.sound.playThunderStrike(true);
    this.game.addShake(ascendedFx ? 0.56 : 0.42);
    this.game.triggerHitStop(0.032);

    let prevPt = { x: player.x, y: 1.25, z: player.z };
    const isSoloTarget = chain.length === 1;

    for (let i = 0; i < chain.length; i++) {
      const t = chain[i];
      const nextPt = { x: t.x, y: 1.18, z: t.z };

      this._spawnLightningBolt3D(prevPt, nextPt, {
        segments: 6,
        jitter: ascendedFx ? 0.38 : 0.30,
        coreWidth: ascendedFx ? 0.18 : 0.14,
        glowWidth: ascendedFx ? 0.44 : 0.34,
        coreHex,
        glowHex: fxHex,
        life: 0.34,
      });

      if (ascendedFx) {
        // Golden sky thunderbolt crashes onto every chained victim in Supreme Form!
        this._spawnSkyBolt3D(t.x, t.z, 2.0, true);
      }

      const falloff = Math.max(0.75, 1.0 - i * 0.06);
      const soloMult = isSoloTarget ? 1.35 : 1.0;
      const stepDmg = Math.max(8, Math.round(damage * falloff * soloMult));

      this.damageTarget(t, stepDmg, critChance, critMult, null);
      if (t.applyStun) t.applyStun(stunDuration);
      this.spawnShockwave(t.x, t.z, ascendedFx ? 2.1 : 1.65, fxHex, 0.28);
      this.spawnParticles(t.x, 1.15, t.z, fxHex, ascendedFx ? 12 : 8, 6.2, 1.1);
      this.triggerStaticChargeHit(t);

      prevPt = nextPt;
    }

    // Solo boss / last-enemy sky surge for satisfying 1v1 punch
    if (isSoloTarget && !ascendedFx) {
      this._spawnSkyBolt3D(first.x, first.z, 2.5, false);
      this.game.spawnFloatingText(first.x, 2.5, first.z, '⚡ ¡DESCARGA CONCENTRADA!', 'crit');
    } else if (chain.length >= 3) {
      this.game.spawnFloatingText(player.x, 2.35, player.z, `⚡ ×${chain.length} ENCADENADOS`, 'info');
    }

    return chain.length;
  }

  /**
   * Aetherion Passive ("Carga Estática"):
   * Every 4th electrical hit triggers an AoE Static Overload (2.9m, 0.6s stun) and grants +15% fire rate for 3.5s.
   */
  triggerStaticChargeHit(target) {
    const player = this.game.player;
    if (!player || player.godId !== 'aetherion' || this._inStaticOverload || !target) return false;

    player.staticChargeHits += 1;
    if (player.staticChargeHits < 4) return false;

    player.staticChargeHits = 0;
    player.staticHasteTimer = 3.5;

    this._inStaticOverload = true;
    try {
      const radius = 2.9;
      const dmg = Math.round(36 * player.getDamageMult());
      const fxHex = player.ascended ? 0xffe57f : 0x52d6ff;
      this.spawnShockwave(target.x, target.z, radius, fxHex, 0.34);
      this.spawnParticles(target.x, 1.0, target.z, fxHex, 14, 7.0, 1.15);
      this.game.sound.playZap();
      this.game.spawnFloatingText(target.x, 2.45, target.z, '⚡ ¡SOBRECARGA!', 'crit');

      for (const other of this._getAllLivingTargets()) {
        if (!other.alive) continue;
        if (dist2D(target.x, target.z, other.x, other.z) <= radius + other.radius) {
          this.damageTarget(other, dmg, 0.14 + player.getCritBonus(), 1.7, null);
          if (other.applyStun) other.applyStun(0.6);
        }
      }
    } finally {
      this._inStaticOverload = false;
    }
    return true;
  }

  // ==================== UPDATE LOOP ====================
  update(dt) {
    this._updateProjectiles(dt);
    this._updateBombs(dt);
    this._updateLightningStrikes(dt);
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
      if (p.ascendedFx) {
        p.ascRing.rotation.z += dt * 11;
        p.ascRing.rotation.x += dt * 4.5;
      } else if (!p.fromPlayer && p.enemyHalo.visible) {
        const pulse = 1.0 + Math.sin(p.life * 22) * 0.14;
        p.enemyHalo.scale.setScalar(pulse);
      }

      // Wall collision (water/abyss does NOT stop projectiles)
      if (dungeon.projectileHitsWall(p.x, p.z, p.radius)) {
        this.spawnParticles(p.x, 0.9, p.z, p.core.material.color.getHex(), 4, 3.2, 0.7);
        if (p.ascendedFx) this.spawnParticles(p.x, 0.95, p.z, 0xffe57f, 3, 4.0, 0.75);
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

        // Player shots vs Destructible Mana Crystal / Gold Statue Structure
        const st = dungeon.destructibleStructure;
        if (st && st.alive && !p.hitIds.has(st) && dist2D(p.x, p.z, st.x, st.z) <= p.radius + st.radius) {
          p.hitIds.add(st);
          this.damageStructure(st, p.damage);
          if (p.pierce > 0) {
            p.pierce -= 1;
          } else {
            this.projectilePool.releaseAt(i);
            continue;
          }
        }

        // Player shots vs Destructible Traps (Totems, Obelisks, Spore Pods, Explosive Runes)
        for (const tr of dungeon.trapManager.getDestructibleTraps()) {
          if (p.hitIds.has(tr)) continue;
          if (dist2D(p.x, p.z, tr.x, tr.z) <= p.radius + tr.radius) {
            p.hitIds.add(tr);
            dungeon.trapManager.damageTrap(tr, p.damage, this.game);
            this.spawnParticles(p.x, 1.0, p.z, p.core.material.color.getHex(), 4, 3.8, 0.8);
            if (p.pierce > 0) {
              p.pierce -= 1;
            } else {
              consume = true;
              break;
            }
          }
        }
        if (consume) {
          this.projectilePool.releaseAt(i);
          continue;
        }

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
            if (p.ascendedFx) {
              this.spawnParticles(p.x, 1.05, p.z, 0xffe57f, 4, 5.2, 0.9);
            }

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
                if (p.ascendedFx) {
                  this.spawnShockwave(p.x, p.z, 1.35, 0xffe57f, 0.22);
                }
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
        // Enemy/Boss/Trap bullet vs Player
        let consumed = false;
        if (player.alive && dist2D(p.x, p.z, player.x, player.z) <= p.radius + player.radius * 0.72) {
          const res = player.takeHit(this.game, Boolean(p.hitsEnemies));
          if (res.type !== 'ignored') {
            consumed = true;
          }
        }
        // Trap darts (hitsEnemies) also damage enemies caught in their line of fire!
        if (!consumed && p.hitsEnemies) {
          for (const t of targets) {
            if (!t.alive) continue;
            if (dist2D(p.x, p.z, t.x, t.z) <= p.radius + t.radius) {
              const effDmg = Math.max(1, Math.round(t.isBoss ? p.damage * 0.5 : p.damage));
              t.takeDamage(effDmg, this.game);
              this.game.spawnFloatingText(t.x, 1.9, t.z, `${effDmg}`, 'dmg');
              this.spawnParticles(p.x, 1.0, p.z, p.core.material.color.getHex(), 5, 4, 0.85);
              consumed = true;
              break;
            }
          }
        }
        if (consumed) this.projectilePool.releaseAt(i);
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
      b.shadow.material.opacity = (b.ascendedFx ? 0.34 : 0.25) + p * 0.45;

      // Solar-gold comet sparks trailing behind Ascended meteors
      if (b.ascendedFx && Math.random() < dt * 26) {
        this.particlePool.acquire(
          x + randRange(-0.25, 0.25),
          y,
          z + randRange(-0.25, 0.25),
          randRange(-1.4, 1.4),
          randRange(0.5, 2.0),
          randRange(-1.4, 1.4),
          Math.random() < 0.55 ? 0xffe57f : 0xff7b1c,
          0.28,
          b.isMega ? 1.15 : 0.85,
          3
        );
      }

      if (p >= 1) {
        this.explodeArea({
          x: b.targetX,
          z: b.targetZ,
          radius: b.radius,
          damage: b.damage,
          color: b.color,
          ascendedFx: Boolean(b.ascendedFx),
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
              color: b.ascendedFx ? 0xffe066 : 0xffbe0b,
              ascendedFx: Boolean(b.ascendedFx),
              leavesEmbers: true,
              emberDuration: b.ascendedFx ? 3.2 : 2.5,
              critChance: b.critChance,
              critMult: b.critMult,
            });
          }
        }

        this.scene.remove(b.mesh, b.shadow);
        this._disposeObject(b.mesh);
        this._disposeObject(b.shadow);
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
      const fade = Math.min(1, em.life * 0.65);
      em.mesh.traverse((child) => {
        if (child.isMesh && child.material && child.material.transparent) {
          const baseOp = child.material.userData?.baseOpacity ?? 0.45;
          child.material.opacity = baseOp * fade;
        }
      });

      if (Math.random() < dt * (em.ascendedFx ? 12 : 8)) {
        this.particlePool.acquire(
          em.x + randRange(-em.radius * 0.7, em.radius * 0.7),
          0.2,
          em.z + randRange(-em.radius * 0.7, em.radius * 0.7),
          0,
          randRange(1.4, 3.2),
          0,
          em.ascendedFx && Math.random() < 0.5 ? 0xfff0a0 : 0xffbe0b,
          0.35,
          em.ascendedFx ? 0.85 : 0.7,
          0
        );
      }

      if (em.tickTimer <= 0) {
        em.tickTimer = 0.45;
        const burnDmg = em.ascendedFx ? 13 : 9;
        for (const t of targets) {
          if (dist2D(em.x, em.z, t.x, t.z) <= em.radius + t.radius) {
            this.damageTarget(t, burnDmg, 0.08, 1.6, null);
          }
        }
      }

      if (em.life <= 0) {
        this.scene.remove(em.mesh);
        this._disposeObject(em.mesh);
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
      if (tr.mesh.userData.aura) tr.mesh.userData.aura.rotation.z += dt * (tr.ascended ? 1.45 : 1.0);
      if (tr.mesh.userData.halo) tr.mesh.userData.halo.rotation.y += dt * 1.4;

      if (tr.ascended && Math.random() < dt * 9) {
        const a = Math.random() * Math.PI * 2;
        const r = randRange(0.4, tr.radius * 0.72);
        this.particlePool.acquire(
          tr.x + Math.cos(a) * r,
          randRange(0.4, 2.2),
          tr.z + Math.sin(a) * r,
          0,
          randRange(1.0, 2.2),
          0,
          Math.random() < 0.5 ? 0xffe57f : 0xffa6d4,
          0.45,
          0.75,
          0
        );
      }

      if (tr.pulseTimer <= 0) {
        tr.pulseTimer = tr.pulseInterval;
        if (tr.ascended) {
          this.spawnShockwave(tr.x, tr.z, tr.radius, 0xffe57f, 0.44);
          this.spawnShockwave(tr.x, tr.z, tr.radius * 0.68, 0xffa6d4, 0.36);
        } else {
          this.spawnShockwave(tr.x, tr.z, tr.radius, 0x42f59b, 0.4);
        }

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

        // Slow & gently damage enemies inside; Lv4+ shoots homing spore bolts (Gilded Lotus when Ascended!)
        const pulseDmg = tr.ascended ? 18 : 12;
        for (const t of targets) {
          const d = dist2D(tr.x, tr.z, t.x, t.z);
          if (d <= tr.radius + t.radius) {
            if (t.applySlow) t.applySlow(tr.ascended ? 1.8 : 1.4);
            this.damageTarget(t, pulseDmg, tr.ascended ? 0.16 : 0.1, 1.6, null);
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
            vx: Math.cos(ang) * (tr.ascended ? 18 : 16),
            vz: Math.sin(ang) * (tr.ascended ? 18 : 16),
            radius: tr.ascended ? 0.34 : 0.28,
            life: 1.35,
            fromPlayer: true,
            damage: tr.ascended ? 32 : 24,
            critChance: tr.ascended ? 0.24 : 0.18,
            critMult: 1.85,
            bounces: tr.ascended ? 2 : 1,
            color: tr.ascended ? 0xffa6d4 : 0x70e000,
            trailColor: tr.ascended ? 0xffe57f : 0xcaffbf,
            ascendedFx: tr.ascended,
            ascendedRingColor: 0xffe57f,
          });
        }
      }

      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        this._disposeObject(tr.mesh);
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
          const gain = player.hasBlessing('astral_conduit') ? Math.round(pk.value * 1.35) : pk.value;
          player.addMana(gain);
          this.game.sound.playManaPickup();
          this.game.spawnFloatingText(player.x, 1.8, player.z, `+${gain} ✦`, 'mana');
        } else if (pk.kind === 'hp') {
          const gained = player.healHp(pk.value);
          this.game.sound.playHeal();
          this.game.spawnFloatingText(player.x, 2.0, player.z, gained > 0 ? `+${gained} VIDA` : 'VIDA LLENA', 'heal');
        } else if (pk.kind === 'gold') {
          this.game.addRunGold(pk.value);
          this.game.sound.playManaPickup();
          this.game.spawnFloatingText(player.x, 2.0, player.z, `+${pk.value} 🪙`, 'gold');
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
      vf.mesh.traverse((child) => {
        if (child.isMesh && child.material && child.material.transparent) {
          const baseOp = child.material.userData?.baseOpacity ?? 0.9;
          child.material.opacity = t * baseOp;
        }
      });
      if (vf.type === 'beam') vf.mesh.scale.z = 0.35 + t * 0.65;
      if (vf.life <= 0) {
        this.scene.remove(vf.mesh);
        this._disposeObject(vf.mesh);
        this.vfxTransient.splice(i, 1);
      }
    }
  }
}
