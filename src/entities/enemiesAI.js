// Enemy Manager & AI: Melee, Archer, Thrower (parabolic mortar), Long-Jump Leaper (+ Rune-Bearers), and Elites

import * as THREE from 'three';
import { TILE_SIZE } from '../core/constants.js';
import { cachedGeometry, isSharedResource, disposeObjectResources } from '../core/geometry.js';
import { getUmbralCoronaMandalaTexture } from '../core/textures.js';
import { ENEMY_TYPES } from '../data/enemies.js';
import { getBiome } from '../world/biomes.js';
import { createEnemyModel, prewarmEnemyTemplates, setHitFlash } from './models.js';
import { createStatusVfxRig, updateStatusVfxRig, disposeStatusVfxRig } from './statusEffects.js';
import { dist2D, angleBetween, randRange, randInt, pickRandom } from '../core/math.js';

const PRISMATIC_ELEMENTS = ['fire', 'ice', 'poison', 'thunder'];
const PRISMATIC_PALETTE = {
  fire: { main: 0xff5a20, em: 0xff3b00, ring: 0xffb740 },
  ice: { main: 0x7ef5ff, em: 0x26c6ff, ring: 0xd6fbff },
  poison: { main: 0x56f07a, em: 0x1fc44d, ring: 0xb75cff },
  thunder: { main: 0x4ceeff, em: 0xffe57f, ring: 0xffe57f },
};

export class Enemy {
  constructor(def, x, z, diffSettings, biomeIndex, scene) {
    this.def = def;
    this.biomeIndex = biomeIndex || 0;
    this.x = x;
    this.z = z;
    this.radius = def.radius;
    this.isBoss = false;

    const biomeScale = this.biomeIndex >= 3 ? 1 + this.biomeIndex * 0.34 : 1 + this.biomeIndex * 0.28;
    this.maxHp = Math.round(def.hp * biomeScale * diffSettings.enemyHpMult);
    this.hp = this.maxHp;
    this.alive = true;

    this.facingAngle = Math.PI / 2;
    this.state = 'chase'; // 'chase' | 'windup' | 'lunge' | 'leap' | 'cooldown'
    this.stateTimer = randRange(0.4, 1.0);
    this.lungeDirX = 0;
    this.lungeDirZ = 0;
    this.lungeHitDone = false;

    // Long-jump Leaper arc state & Prismatic Rune-Bearer active element
    this.leapStartX = x;
    this.leapStartZ = z;
    this.leapEndX = x;
    this.leapEndZ = z;
    this.leapProgress = 0;
    this.leapHeight = 0;
    this.prismaticElement = def.unstableRune === 'prismatic' ? pickRandom(PRISMATIC_ELEMENTS) : null;

    this.stunTimer = 0;
    this.slowTimer = 0;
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
    this.shadowMarkTimer = 0;
    this.hitFlashTimer = 0;
    this.hitPopTimer = 0;
    this.kbVx = 0;
    this.kbVz = 0;
    this.kbHopTimer = 0;
    this.kbHopDuration = 0;
    this.kbHopHeight = 0;
    this.kbTiltX = 0;
    this.kbTiltZ = 0;
    this.spawnTimer = 0.28;
    this.baseScale = def.scale || 1.0;
    this.animTime = Math.random() * 10;

    this.scene = scene;
    this.model = createEnemyModel(def);
    this.model.root.position.set(x, 0, z);
    this.model.body.scale.setScalar(this.baseScale * 0.2);
    this.statusRig = createStatusVfxRig(this.baseScale);
    this.model.root.add(this.statusRig.root);
    this.scene.add(this.model.root);

    // Visible laser sight telegraph line for archers (reuses shared GPU PlaneGeometry!)
    const isArcher = def.category === 'archer' || def.behavior === 'archer';
    if (isArcher) {
      const lineGeo = cachedGeometry('enemy_archer_aim_line', () => {
        const g = new THREE.PlaneGeometry(1, 0.14);
        g.rotateX(-Math.PI / 2);
        g.translate(0.5, 0, 0);
        return g;
      });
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

    // Ground landing telegraph circle for Long-Jump Leapers (unit cached geometries scaled by slam radius!)
    if (def.category === 'leaper' || def.behavior === 'leaper') {
      const r = def.slamRadius || 1.65;
      const col = def.projectileColor || def.accent || 0xff3b54;
      const grp = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringGeo = cachedGeometry('enemy_leaper_ring_unit', () => {
        const g = new THREE.RingGeometry(0.82, 1.0, 24);
        g.rotateX(-Math.PI / 2);
        return g;
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      const fillMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const fillGeo = cachedGeometry('enemy_leaper_fill_unit', () => {
        const g = new THREE.CircleGeometry(1.0, 24);
        g.rotateX(-Math.PI / 2);
        return g;
      });
      const fill = new THREE.Mesh(fillGeo, fillMat);
      fill.position.y = -0.01;
      fill.scale.setScalar(0.15);
      grp.add(ring, fill);
      grp.scale.setScalar(r);
      grp.position.set(x, 0.08, z);
      grp.visible = false;
      this.scene.add(grp);
      this.landingMarker = { grp, ring, fill, ringMat, fillMat };
    } else {
      this.landingMarker = null;
    }

    if (this.prismaticElement) {
      this._syncPrismaticCoreVisuals();
    }
  }

  _syncPrismaticCoreVisuals() {
    const pal = PRISMATIC_PALETTE[this.prismaticElement] || PRISMATIC_PALETTE.fire;
    const rc = this.model?.runeCoreGroup;
    if (rc?.userData?.crystalMat) {
      rc.userData.crystalMat.color.setHex(pal.main);
      if (rc.userData.crystalMat.emissive) {
        rc.userData.crystalMat.emissive.setHex(pal.em);
      }
    }
    if (rc?.userData?.ringMat) {
      rc.userData.ringMat.color.setHex(pal.ring);
    }
    if (this.landingMarker) {
      this.landingMarker.ringMat.color.setHex(pal.main);
      this.landingMarker.fillMat.color.setHex(pal.main);
    }
  }

  _shiftPrismaticRune(game = null) {
    if (this.def.unstableRune !== 'prismatic') return;
    const others = PRISMATIC_ELEMENTS.filter((e) => e !== this.prismaticElement);
    this.prismaticElement = pickRandom(others);
    this._syncPrismaticCoreVisuals();
    if (game) {
      const pal = PRISMATIC_PALETTE[this.prismaticElement];
      game.combat.spawnParticles(this.x, 0.9, this.z, pal.main, 8, 4.4, 0.85);
    }
  }

  _hideLandingMarker() {
    if (this.landingMarker) this.landingMarker.grp.visible = false;
  }

  applyStun(duration) {
    this.stunTimer = Math.max(this.stunTimer, duration);
    if (this.state === 'windup' || this.state === 'lunge') {
      this.state = 'chase';
      this.stateTimer = 0.5;
      this._hideLandingMarker();
    }
  }

  applySlow(duration) {
    this.slowTimer = Math.max(this.slowTimer, duration);
  }

  applyBurn(duration = 3.5, game = null) {
    if (!this.alive) return;
    const wasBurning = this.burnTimer > 0;
    this.burnTimer = Math.max(this.burnTimer, duration);
    if (!wasBurning) {
      this.burnTick = 0.55;
      if (game) game.combat.spawnParticles(this.x, 1.0, this.z, 0xff6b2b, 5, 3.8, 0.8);
    }
  }

  applyFrost(stacks = 1, { forceFreeze = false, slowDuration = 2.6, freezeDuration = 2.2 } = {}, game = null) {
    if (!this.alive) return false;
    this.slowTimer = Math.max(this.slowTimer, slowDuration);
    if (this.freezeTimer > 0) return false;

    const shouldFreeze = forceFreeze || (this.freezeImmuneTimer <= 0 && this.frostStacks + stacks >= 3);
    if (shouldFreeze && (forceFreeze || this.freezeImmuneTimer <= 0)) {
      this.frostStacks = 0;
      this.frostDecayTimer = 0;
      this.freezeTimer = Math.max(this.freezeTimer, freezeDuration);
      this.freezeImmuneTimer = freezeDuration + 2.2;
      if (this.state === 'windup' || this.state === 'lunge') {
        this.state = 'chase';
        this.stateTimer = 0.5;
        this._hideLandingMarker();
      }
      if (game) {
        game.sound.playFreeze();
        game.combat.spawnShockwave(this.x, this.z, 1.65, 0x7ef5ff, 0.28);
        game.combat.spawnParticles(this.x, 1.0, this.z, 0xb8f8ff, 10, 5.2, 0.95);
        game.spawnFloatingText(this.x, 2.05, this.z, '🧊 ¡CONGELADO!', 'shield');
      }
      return true;
    }

    this.frostStacks = Math.min(2, this.frostStacks + stacks);
    this.frostDecayTimer = 4.8;
    if (game) {
      game.combat.spawnParticles(this.x, 0.95, this.z, 0x7ef5ff, 4, 3.0, 0.75);
    }
    return false;
  }

  applyPoison(duration = 6.0, game = null) {
    if (!this.alive) return;
    const wasPoisoned = this.poisonTimer > 0;
    this.poisonTimer = Math.max(this.poisonTimer, duration);
    if (!wasPoisoned) {
      this.poisonTick = 0.65;
      if (game) {
        game.sound.playPoison();
        game.combat.spawnParticles(this.x, 1.1, this.z, 0x56f07a, 7, 4.0, 0.85);
        game.spawnFloatingText(this.x, 2.05, this.z, '☠️ ¡ENVENENADO!', 'heal');
      }
    }
  }

  applyShock(stacks = 1, { forceRoot = false, rootDuration = 1.65 } = {}, game = null) {
    if (!this.alive) return false;
    if (this.rootTimer > 0) return false;

    const shouldRoot = forceRoot || (this.rootImmuneTimer <= 0 && this.shockStacks + stacks >= 4);
    if (shouldRoot && (forceRoot || this.rootImmuneTimer <= 0)) {
      this.shockStacks = 0;
      this.shockDecayTimer = 0;
      this.rootTimer = Math.max(this.rootTimer, rootDuration);
      this.rootImmuneTimer = rootDuration + 2.0;
      if ((this.def.category === 'leaper' || this.def.behavior === 'leaper') && this.state === 'windup') {
        this.state = 'chase';
        this.stateTimer = 0.45;
        this._hideLandingMarker();
      }
      if (game) {
        game.sound.playRoot();
        game.combat.spawnShockwave(this.x, this.z, 1.75, 0x4ceeff, 0.28);
        game.combat.spawnParticles(this.x, 0.7, this.z, 0xffe57f, 10, 5.4, 0.9);
        game.spawnFloatingText(this.x, 2.05, this.z, '⚡ ¡ROOTEADO!', 'info');
      }
      return true;
    }

    this.shockStacks = Math.min(3, this.shockStacks + stacks);
    this.shockDecayTimer = 5.5;
    if (game) {
      game.combat.spawnParticles(this.x, 1.0, this.z, 0x4ceeff, 4, 3.6, 0.7);
    }
    return false;
  }

  applyShadowMark(duration, style = null, game = null) {
    const fresh = this.shadowMarkTimer <= 0 || this.shadowMarkStyle !== style;
    this.shadowMarkTimer = Math.max(this.shadowMarkTimer, duration);
    this.shadowMarkStyle = style || null;
    if (fresh && style === 'umbral_corona' && game?.combat) {
      game.combat.spawnShockwave(this.x, this.z, 1.55 * (this.baseScale || 1), 0xec4899, 0.24);
      game.combat.spawnParticles(this.x, 0.9, this.z, 0xec4899, 6, 3.6, 0.78);
      game.combat.spawnParticles(this.x, 1.0, this.z, 0xffe596, 4, 3.0, 0.72);
    }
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
      // Rune-Bearer Leapers (including Prismatic & Overcharged Elite Rune-Bearers!) drop a 0.55s blinking Unstable Rune core that detonates!
      if (this.def.unstableRune && game?.combat) {
        const runeElem =
          this.def.unstableRune === 'prismatic' ? this.prismaticElement || 'fire' : this.def.unstableRune;
        game.combat.spawnPendingRuneDetonation(
          runeElem,
          this.x,
          this.z,
          this.biomeIndex,
          0.55,
          Boolean(this.def.unstableRuneOvercharged)
        );
      }
      game.onEnemyKilled(this);
      this.dispose();
      return true;
    }
    return false;
  }

  /**
   * Physical sliding knockback impulse (snappy immediate jolt + decaying velocity slide + airborne hop on heavy AoE blasts).
   * Respects Elite weight resistance (0.72x), Rooted resistance (0.35x), safe wall-collision sub-stepping, and windup interruption.
   */
  applyKnockback(dirX, dirZ, distance, dungeon, game = null, opts = {}) {
    if (!this.alive || distance <= 0.01) return 0;
    const len = Math.hypot(dirX, dirZ);
    if (len < 0.0001) return 0;
    const nx = dirX / len;
    const nz = dirZ / len;

    const eliteMult = this.def?.isElite ? 0.72 : 1.0;
    const rootMult = this.rootTimer > 0 ? 0.35 : 1.0;
    const effDist = Math.min(7.5, Math.max(0, distance * eliteMult * rootMult));
    if (effDist <= 0.01) return 0;

    // 1) Immediate snappy impact jolt (38% of total push) stepped safely against walls/pillars
    const instantFrac = opts.instantOnly ? 1.0 : 0.38;
    const instantDist = effDist * instantFrac;
    if (instantDist > 0.005) {
      const steps = Math.max(1, Math.ceil(instantDist / 0.55));
      const stepD = instantDist / steps;
      for (let s = 0; s < steps; s++) {
        this.x += nx * stepD;
        this.z += nz * stepD;
        if (dungeon) dungeon.resolveEntityCollision(this, this.radius);
      }
      if (this.model?.root) this.model.root.position.set(this.x, 0, this.z);
    }

    // 2) Smooth decaying sliding velocity (62% of total push; integral of v0 * e^(-9*t) = v0 / 9)
    const slideDist = effDist * (1 - instantFrac);
    if (slideDist > 0.02) {
      const KB_DECAY = 9.0;
      this.kbVx += nx * slideDist * KB_DECAY;
      this.kbVz += nz * slideDist * KB_DECAY;
      const maxSpd = 52;
      const curSpd = Math.hypot(this.kbVx, this.kbVz);
      if (curSpd > maxSpd) {
        this.kbVx = (this.kbVx / curSpd) * maxSpd;
        this.kbVz = (this.kbVz / curSpd) * maxSpd;
      }
    }

    // 3) Visual launch hop & backward body tilt for heavy AoE / rocket impacts
    if (effDist >= 1.35) {
      const hopDur = Math.min(0.36, Math.max(0.18, 0.15 + effDist * 0.036));
      const hopH = Math.min(1.45, Math.max(0.32, effDist * 0.25));
      if (hopH >= this.kbHopHeight || this.kbHopTimer <= 0) {
        this.kbHopDuration = hopDur;
        this.kbHopTimer = hopDur;
        this.kbHopHeight = hopH;
      }
      this.kbTiltX = Math.max(-0.42, Math.min(0.42, nz * Math.min(0.42, effDist * 0.09)));
      this.kbTiltZ = Math.max(-0.42, Math.min(0.42, -nx * Math.min(0.42, effDist * 0.09)));
    }

    // 4) Heavy AoE blasts (>= 2.2m effective push) interrupt grounded attack windups!
    if (effDist >= 2.2 && this.state === 'windup') {
      this.state = 'chase';
      this.stateTimer = Math.max(this.stateTimer, 0.35);
      if (this.model?.telegraphRing) this.model.telegraphRing.material.opacity = 0;
      if (this.aimLine) this.aimLine.material.opacity = 0;
    }

    return effDist;
  }

  _updateKnockback(dt, dungeon, game) {
    const spd = Math.hypot(this.kbVx, this.kbVz);
    if (spd > 0.35) {
      const moveDist = spd * dt;
      const steps = Math.max(1, Math.ceil(moveDist / 0.55));
      const stepDt = dt / steps;
      let hitWall = false;

      for (let s = 0; s < steps; s++) {
        const intendedX = this.x + this.kbVx * stepDt;
        const intendedZ = this.z + this.kbVz * stepDt;
        this.x = intendedX;
        this.z = intendedZ;
        if (dungeon) dungeon.resolveEntityCollision(this, this.radius);
        const blocked = Math.hypot(this.x - intendedX, this.z - intendedZ);
        if (blocked > 0.12) {
          hitWall = true;
          break;
        }
      }

      if (hitWall) {
        if (spd > 9.5 && game?.combat) {
          game.combat.spawnParticles(this.x, 0.85, this.z, 0xffe4b5, 8, 5.2, 0.9);
          game.combat.spawnShockwave(this.x, this.z, 1.05, 0xffd166, 0.16);
        }
        this.kbVx *= 0.2;
        this.kbVz *= 0.2;
      } else {
        const damp = Math.exp(-9.0 * dt);
        this.kbVx *= damp;
        this.kbVz *= damp;
      }

      // Skid dust trail while sliding fast across the floor
      if (spd > 5.2 && game?.combat && Math.random() < dt * 26) {
        game.combat.spawnParticles(this.x, 0.22, this.z, 0xd8e2dc, 1, 2.2, 0.65);
      }

      this.model.root.position.set(this.x, 0, this.z);
    } else if (this.kbVx !== 0 || this.kbVz !== 0) {
      this.kbVx = 0;
      this.kbVz = 0;
    }

    // Airborne knockback hop & tilt decay
    let hopY = 0;
    if (this.kbHopTimer > 0 && this.kbHopDuration > 0) {
      this.kbHopTimer = Math.max(0, this.kbHopTimer - dt);
      const prog = 1 - this.kbHopTimer / this.kbHopDuration;
      hopY = Math.sin(prog * Math.PI) * this.kbHopHeight;
      if (this.kbHopTimer <= 0) this.kbHopHeight = 0;
    }
    this._currentKbHopY = hopY;

    const tiltDecay = Math.exp(-10.0 * dt);
    this.kbTiltX *= tiltDecay;
    this.kbTiltZ *= tiltDecay;
    if (Math.abs(this.kbTiltX) < 0.004) this.kbTiltX = 0;
    if (Math.abs(this.kbTiltZ) < 0.004) this.kbTiltZ = 0;
    this.model.body.rotation.x = this.kbTiltX;
    this.model.body.rotation.z = this.kbTiltZ;

    return hopY;
  }

  dispose() {
    if (this.statusRig) {
      disposeStatusVfxRig(this.statusRig);
      this.statusRig = null;
    }
    if (this.model?.root) {
      this.scene.remove(this.model.root);
      disposeObjectResources(this.model.root);
    }
    if (this.aimLine) {
      this.scene.remove(this.aimLine);
      if (this.aimLine.geometry && !isSharedResource(this.aimLine.geometry)) this.aimLine.geometry.dispose();
      if (this.aimLine.material && !isSharedResource(this.aimLine.material)) this.aimLine.material.dispose();
      this.aimLine = null;
    }
    if (this.landingMarker) {
      this.scene.remove(this.landingMarker.grp);
      if (this.landingMarker.ring.geometry && !isSharedResource(this.landingMarker.ring.geometry)) {
        this.landingMarker.ring.geometry.dispose();
      }
      if (this.landingMarker.ringMat && !isSharedResource(this.landingMarker.ringMat)) {
        this.landingMarker.ringMat.dispose();
      }
      if (this.landingMarker.fill.geometry && !isSharedResource(this.landingMarker.fill.geometry)) {
        this.landingMarker.fill.geometry.dispose();
      }
      if (this.landingMarker.fillMat && !isSharedResource(this.landingMarker.fillMat)) {
        this.landingMarker.fillMat.dispose();
      }
      this.landingMarker = null;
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

    // Marca Umbría countdown (Nyxario Lv.5)
    if (this.shadowMarkTimer > 0) {
      this.shadowMarkTimer = Math.max(0, this.shadowMarkTimer - dt);
    }

    // Status decay & immunity timers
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

    // 1) Burn DoT 🔥
    if (this.burnTimer > 0) {
      this.burnTimer = Math.max(0, this.burnTimer - dt);
      this.burnTick -= dt;
      if (this.burnTick <= 0) {
        this.burnTick = 0.6;
        this.takeDamage(9, game);
        game.spawnFloatingText(this.x, 1.9, this.z, '🔥 9', 'dmg');
        game.combat.spawnParticles(this.x, 0.9, this.z, 0xff6b2b, 4, 2.8, 0.75);
        if (!this.alive) return;
      }
    }

    // 2) Poison DoT ☠️ (plus ally friendly-fire confusion!)
    if (this.poisonTimer > 0) {
      this.poisonTimer = Math.max(0, this.poisonTimer - dt);
      this.poisonTick -= dt;
      if (this.poisonTick <= 0) {
        this.poisonTick = 0.65;
        this.takeDamage(8, game);
        game.spawnFloatingText(this.x, 2.05, this.z, '☠ 8', 'heal');
        game.combat.spawnParticles(this.x, 1.0, this.z, 0x56f07a, 4, 2.6, 0.72);
        if (!this.alive) return;
      }
    }

    // Update 3D Status Animation Rig & HP bar billboarding even when Frozen/Stunned!
    updateStatusVfxRig(this.statusRig, this, dt, this.animTime);
    this.model.hpBg.lookAt(game.camera.position);

    // Seleneira passive cover detection ring / Nyxario Lv.5 Marca Umbría (adapts to Eclipse weapon skin!)
    const inCover = dungeon.isInsideBush(this.x, this.z) || !dungeon.hasLineOfSight(player.x, player.z, this.x, this.z);
    if (this.shadowMarkTimer > 0) {
      if (this.shadowMarkStyle === 'umbral_corona') {
        const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 9.0);
        this.model.detectRing.material.color.setHex(pulse > 0.45 ? 0xff4db8 : 0xffe596);
        this.model.detectRing.material.opacity = 0.90;
        this.model.detectRing.rotation.z -= dt * 5.2;
        if (!this.model.eclipseMarkSeal) {
          const seal = new THREE.Mesh(
            cachedGeometry('enemy_umbral_mark_seal', () => new THREE.PlaneGeometry(2.55, 2.55)),
            new THREE.MeshBasicMaterial({
              map: getUmbralCoronaMandalaTexture(true),
              transparent: true,
              opacity: 0.92,
              blending: THREE.AdditiveBlending,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          seal.rotation.x = -Math.PI / 2;
          seal.position.y = 0.095;
          seal.scale.setScalar(this.baseScale || 1);
          seal.userData.noFlash = true;
          this.model.root.add(seal);
          this.model.eclipseMarkSeal = seal;
        }
        const seal = this.model.eclipseMarkSeal;
        seal.visible = true;
        seal.rotation.z -= dt * 4.4;
        const sScale = (this.baseScale || 1) * (0.96 + pulse * 0.14);
        seal.scale.set(sScale, sScale, 1);
        this._shadowMarkSparkAccum = (this._shadowMarkSparkAccum || 0) + dt;
        if (this._shadowMarkSparkAccum >= 0.28) {
          this._shadowMarkSparkAccum = 0;
          game.combat.spawnParticles(
            this.x + (Math.random() - 0.5) * 0.7,
            0.35 + Math.random() * 0.5,
            this.z + (Math.random() - 0.5) * 0.7,
            Math.random() < 0.58 ? 0xec4899 : 0xffe596,
            1,
            2.2,
            0.66
          );
        }
      } else {
        if (this.model.eclipseMarkSeal) this.model.eclipseMarkSeal.visible = false;
        this.model.detectRing.material.color.setHex(0x2ce8c2);
        this.model.detectRing.material.opacity = 0.82;
        this.model.detectRing.rotation.z -= dt * 4.2;
      }
    } else if (player.godId === 'seleneira' && inCover) {
      if (this.model.eclipseMarkSeal) this.model.eclipseMarkSeal.visible = false;
      this.model.detectRing.material.color.setHex(player.skinId === 'seleneira_eclipse' ? 0xd8b4fe : 0xb78cff);
      this.model.detectRing.material.opacity = 0.72;
      this.model.detectRing.rotation.z += dt * 3;
    } else {
      if (this.model.eclipseMarkSeal) this.model.eclipseMarkSeal.visible = false;
      this.shadowMarkStyle = null;
      this.model.detectRing.material.opacity = 0;
    }

    // 2.5) Physical sliding knockback & launch hop (runs even when Stunned or Frozen so blasts launch enemies smoothly!)
    const kbHopY = this._updateKnockback(dt, dungeon, game);

    // 3) Frozen check ❄️ (completely immobilized & cannot attack, STILL takes damage!)
    if (this.freezeTimer > 0) {
      this.freezeTimer = Math.max(0, this.freezeTimer - dt);
      this.model.telegraphRing.material.opacity = 0;
      if (this.aimLine) this.aimLine.material.opacity = 0;
      this.model.body.position.x = 0;
      this.model.body.position.y = kbHopY;
      if (this.model.shadow) {
        this.model.shadow.scale.setScalar(this.baseScale * Math.max(0.55, 1 - kbHopY * 0.22));
      }
      if (this.freezeTimer <= 0) {
        game.combat.spawnParticles(this.x, 1.0, this.z, 0xb8f8ff, 8, 5.0, 0.85);
      }
      return;
    }

    // Stun check
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.model.telegraphRing.material.opacity = 0;
      if (this.aimLine) this.aimLine.material.opacity = 0;
      this.model.body.position.x = Math.sin(this.animTime * 40) * 0.08;
      this.model.body.position.y = kbHopY;
      if (this.model.shadow) {
        this.model.shadow.scale.setScalar(this.baseScale * Math.max(0.55, 1 - kbHopY * 0.22));
      }
      return;
    } else {
      this.model.body.position.x = 0;
    }

    // 4) Rooted check ⚡ (pinned to the floor, movement = 0, but archers can STILL shoot!)
    const rooted = this.rootTimer > 0;
    if (this.rootTimer > 0) this.rootTimer = Math.max(0, this.rootTimer - dt);

    let slowMult = this.slowTimer > 0 ? 0.55 : 1.0;
    if (this.frostStacks === 2) slowMult = Math.min(slowMult, 0.48);
    else if (this.frostStacks === 1) slowMult = Math.min(slowMult, 0.65);
    if (this.slowTimer > 0) this.slowTimer -= dt;
    if (rooted) slowMult = 0;

    // Target selection:
    // - If POISONED (☠️): sees allied enemies & boss as hostile targets and attacks them!
    // - Otherwise: Player or closer Shadow Clone decoy (<= 6.5m).
    let combatTarget = player;
    let dist = dist2D(this.x, this.z, player.x, player.z);
    if (this.poisonTimer > 0) {
      let bestAlly = null;
      let bestAllyDist = 14.0;
      for (const other of game.enemyManager.enemies) {
        if (!other.alive || other === this) continue;
        const da = dist2D(this.x, this.z, other.x, other.z);
        if (da < bestAllyDist) {
          bestAllyDist = da;
          bestAlly = other;
        }
      }
      const boss = game.bossController?.boss;
      if (boss && boss.alive) {
        const db = dist2D(this.x, this.z, boss.x, boss.z);
        if (db < bestAllyDist) {
          bestAllyDist = db;
          bestAlly = boss;
        }
      }
      if (bestAlly) {
        combatTarget = bestAlly;
        dist = bestAllyDist;
      }
    } else if (game.combat) {
      if (game.combat.clones.length > 0) {
        for (const c of game.combat.getLivingClones()) {
          const dc = dist2D(this.x, this.z, c.x, c.z);
          if (dc < dist && dc <= 6.5) {
            dist = dc;
            combatTarget = c;
          }
        }
      }
      if (game.combat.turrets && game.combat.turrets.length > 0) {
        for (const tr of game.combat.getLivingTurrets()) {
          const dtTur = dist2D(this.x, this.z, tr.x, tr.z);
          if (dtTur < dist && dtTur <= 8.5) {
            dist = dtTur;
            combatTarget = tr;
          }
        }
      }
    }

    const angleToTarget = angleBetween(this.x, this.z, combatTarget.x, combatTarget.z);
    const isArcher = this.def.category === 'archer' || this.def.behavior === 'archer';
    const isThrower = this.def.category === 'thrower' || this.def.behavior === 'thrower';
    const isLeaper = this.def.category === 'leaper' || this.def.behavior === 'leaper';

    // Spin & pulse embedded Unstable Rune core on Rune-Bearer Leapers (and dual-ring Overcharged Elite cores!)
    if (this.model.runeCoreGroup) {
      const rc = this.model.runeCoreGroup;
      rc.rotation.y += dt * (rc.userData.overcharged ? 4.4 : 3.4);
      if (rc.userData.ring) rc.userData.ring.rotation.z += dt * 4.8;
      if (rc.userData.ring2) rc.userData.ring2.rotation.x -= dt * 5.6;
      const pulse = 1.0 + Math.sin(this.animTime * (rc.userData.overcharged ? 10.0 : 8.0)) * 0.09;
      rc.scale.setScalar(pulse);
    }

    // Bob & spin held parabolic bomb on Throwers (raises & swells during windup!)
    if (this.model.heldOrb) {
      const ho = this.model.heldOrb;
      ho.rotation.y += dt * (this.state === 'windup' ? 8.5 : 2.6);
      const lift = this.state === 'windup' ? 0.24 : Math.sin(this.animTime * 4.5) * 0.06;
      if (ho.userData.baseY === undefined) ho.userData.baseY = ho.position.y;
      ho.position.y = ho.userData.baseY + lift;
      ho.scale.setScalar(this.state === 'windup' ? 1.24 : 1.0);
    }

    if (isThrower) {
      this._updateThrowerAI(dt, combatTarget, dungeon, dist, angleToTarget, slowMult, diffSettings, game, rooted);
    } else if (isLeaper) {
      this._updateLeaperAI(dt, combatTarget, dungeon, dist, angleToTarget, slowMult, diffSettings, game, rooted);
    } else if (isArcher) {
      this._updateArcherAI(dt, combatTarget, dungeon, dist, angleToTarget, slowMult, diffSettings, game, rooted);
    } else {
      this._updateMeleeAI(dt, combatTarget, dungeon, dist, angleToTarget, slowMult, diffSettings, game, rooted);
    }

    // Apply visuals
    this.model.root.position.set(this.x, 0, this.z);
    this.model.body.rotation.y = Math.PI / 2 - this.facingAngle;
    if (isLeaper && this.state === 'leap') {
      this.model.body.position.y = this.leapHeight;
      if (this.model.shadow) {
        this.model.shadow.scale.setScalar(this.baseScale * Math.max(0.46, 1 - this.leapHeight * 0.13));
      }
    } else {
      const crouch = isLeaper && this.state === 'windup' ? -0.14 : 0;
      const walkBob = kbHopY > 0.02 || rooted ? 0 : Math.abs(Math.sin(this.animTime * 6.0)) * 0.09;
      this.model.body.position.y = crouch + walkBob + kbHopY;
      if (this.model.shadow) {
        this.model.shadow.scale.setScalar(this.baseScale * Math.max(0.55, 1 - kbHopY * 0.22));
      }
    }
  }

  _updateMeleeAI(dt, target, dungeon, dist, angleToTarget, slowMult, diffSettings, game, rooted = false) {
    this.stateTimer -= dt;
    this.model.telegraphRing.material.opacity = 0;

    if (this.state === 'chase') {
      this.facingAngle = angleToTarget;
      if (!rooted && dist > this.def.attackRange * 0.85) {
        const spd = this.def.speed * slowMult;
        this.x += Math.cos(angleToTarget) * spd * dt;
        this.z += Math.sin(angleToTarget) * spd * dt;
        dungeon.resolveEntityCollision(this, this.radius);
      }
      if (dist <= this.def.attackRange && this.stateTimer <= 0) {
        this.state = 'windup';
        this.stateTimer = this.def.windupTime / diffSettings.enemyFireRateMult;
        this.lungeDirX = Math.cos(angleToTarget);
        this.lungeDirZ = Math.sin(angleToTarget);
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
      if (!rooted) {
        const spd = this.def.lungeSpeed * slowMult;
        this.x += this.lungeDirX * spd * dt;
        this.z += this.lungeDirZ * spd * dt;
        dungeon.resolveEntityCollision(this, this.radius);
      }

      if (!this.lungeHitDone) {
        const player = game.player;
        const isAllyEnemy = target && target !== player && !target.isClone && !target.isTurret;
        if (isAllyEnemy && target.alive && dist2D(this.x, this.z, target.x, target.z) <= this.radius + target.radius + 0.45) {
          // Poisoned enemy mauls its own ally!
          this.lungeHitDone = true;
          const ffDmg = Math.max(16, Math.round(this.maxHp * 0.24));
          target.takeDamage(ffDmg, game);
          game.sound.playHit();
          game.combat.spawnParticles(target.x, 1.0, target.z, 0x56f07a, 7, 4.5, 0.9);
          game.spawnFloatingText(target.x, 2.0, target.z, `☠ ${ffDmg}`, 'dmg');
        } else if (target.isClone && target.alive && dist2D(this.x, this.z, target.x, target.z) <= this.radius + target.radius + 0.35) {
          this.lungeHitDone = true;
          game.combat.damageClone(target, 1);
        } else if (target.isTurret && target.alive && dist2D(this.x, this.z, target.x, target.z) <= this.radius + target.radius + 0.42) {
          this.lungeHitDone = true;
          game.combat.damageTurret(target, 1);
        } else if (player.alive && dist2D(this.x, this.z, player.x, player.z) <= this.radius + player.radius + 0.35) {
          this.lungeHitDone = true;
          const hitRes = player.takeHit(game);
          if (hitRes.type !== 'ignored') {
            if (this.def.randomElementalHit) {
              const el = pickRandom(PRISMATIC_ELEMENTS);
              if (el === 'fire') player.applyBurn(3.2, game);
              else if (el === 'ice') player.applyFrost(1, {}, game);
              else if (el === 'poison') player.applyPoison(5.0, game);
              else if (el === 'thunder') player.applyShock(1, {}, game);
            } else if (this.def.id?.startsWith('boreas_')) player.applyFrost(1, {}, game);
            else if (this.def.id?.startsWith('forest_')) player.applyPoison(5.0, game);
            else if (this.def.id?.startsWith('forge_')) player.applyBurn(3.2, game);
          }
        } else if (game.combat) {
          if (game.combat.clones.length > 0) {
            for (const c of game.combat.getLivingClones()) {
              if (dist2D(this.x, this.z, c.x, c.z) <= this.radius + c.radius + 0.35) {
                this.lungeHitDone = true;
                game.combat.damageClone(c, 1);
                break;
              }
            }
          }
          if (!this.lungeHitDone && game.combat.turrets && game.combat.turrets.length > 0) {
            for (const tr of game.combat.getLivingTurrets()) {
              if (dist2D(this.x, this.z, tr.x, tr.z) <= this.radius + tr.radius + 0.42) {
                this.lungeHitDone = true;
                game.combat.damageTurret(tr, 1);
                break;
              }
            }
          }
        }
      }

      if (this.stateTimer <= 0) {
        // Elite Guardian emits small shockwave ring at end of slam
        if (this.def.shockwaveRing) {
          const ringElem = this.def.randomElementalHit ? pickRandom(PRISMATIC_ELEMENTS) : null;
          const ringPal = ringElem ? PRISMATIC_PALETTE[ringElem] : null;
          const ringCol = ringPal ? ringPal.main : this.def.projectileColor || this.def.accent || 0xffbe0b;
          const trailCol = ringPal ? ringPal.ring : this.def.accent || 0xff5a1f;
          const poisonedShot = this.poisonTimer > 0;
          game.combat.spawnShockwave(this.x, this.z, 2.3, ringCol, 0.3);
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
              hitsEnemies: poisonedShot,
              shooterRef: this,
              damage: Math.max(15, Math.round(this.maxHp * 0.18)),
              leavesEmbers: ringElem === 'fire',
              frostStacks: ringElem === 'ice' ? 1 : 0,
              poisonDuration: ringElem === 'poison' ? 4.5 : 0,
              shockStacks: ringElem === 'thunder' ? 1 : 0,
              color: poisonedShot ? 0x56f07a : ringCol,
              trailColor: trailCol,
            });
          }
        }
        this.state = 'chase';
        this.stateTimer = this.def.attackCooldown / diffSettings.enemyFireRateMult;
      }
    }
  }

  _updateArcherAI(dt, target, dungeon, dist, angleToTarget, slowMult, diffSettings, game, rooted = false) {
    this.stateTimer -= dt;
    this.model.telegraphRing.material.opacity = 0;
    if (this.aimLine) this.aimLine.material.opacity = 0;

    if (this.state === 'chase') {
      this.facingAngle = angleToTarget;
      if (!rooted) {
        const spd = this.def.speed * slowMult;
        // Maintain tactical range: retreat if too close, advance if too far, strafe smoothly
        if (dist < this.def.minDist) {
          this.x -= Math.cos(angleToTarget) * spd * dt;
          this.z -= Math.sin(angleToTarget) * spd * dt;
        } else if (dist > this.def.preferredDist + 1.5) {
          this.x += Math.cos(angleToTarget) * spd * dt;
          this.z += Math.sin(angleToTarget) * spd * dt;
        } else {
          const strafe = angleToTarget + Math.PI / 2;
          this.x += Math.cos(strafe) * spd * 0.55 * dt;
          this.z += Math.sin(strafe) * spd * 0.55 * dt;
        }
        dungeon.resolveEntityCollision(this, this.radius);
      }

      if (this.stateTimer <= 0 && dungeon.hasLineOfSight(this.x, this.z, target.x, target.z)) {
        this.state = 'windup';
        this.stateTimer = this.def.windupTime / diffSettings.enemyFireRateMult;
        this.facingAngle = angleToTarget;
      }
    } else if (this.state === 'windup') {
      // Lock aim slightly early so player can skillfully dodge the telegraphed laser sight!
      if (this.stateTimer > 0.2) this.facingAngle = angleToTarget;
      this.model.telegraphRing.material.opacity = 0.72;
      if (this.aimLine) {
        this.aimLine.position.set(this.x, 0.14, this.z);
        this.aimLine.rotation.y = -this.facingAngle;
        this.aimLine.scale.set(Math.min(13, dist + 2), 1, 1);
        this.aimLine.material.color.setHex(this.poisonTimer > 0 ? 0x56f07a : 0xff3b5c);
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
    const poisonedShot = this.poisonTimer > 0;
    const col = poisonedShot ? 0x56f07a : this.def.projectileColor || 0xff7b29;
    const ffDmg = Math.max(15, Math.round(this.maxHp * 0.20));
    const isFrostShot = Boolean(this.def.shotFrost) || this.def.id?.startsWith('boreas_');
    const isBurnShot = Boolean(this.def.shotBurn) || this.def.id?.startsWith('forge_');
    const isShockShot = Boolean(this.def.shotShock) || this.def.id?.startsWith('cyber_');

    const makeShotCfg = (elemOverride = null) => {
      if (elemOverride) {
        const pal = PRISMATIC_PALETTE[elemOverride] || PRISMATIC_PALETTE.fire;
        return {
          fromPlayer: false,
          hitsEnemies: poisonedShot,
          shooterRef: this,
          damage: ffDmg,
          leavesEmbers: elemOverride === 'fire',
          frostStacks: elemOverride === 'ice' ? 1 : 0,
          poisonDuration: elemOverride === 'poison' ? 4.5 : 0,
          shockStacks: elemOverride === 'thunder' ? 1 : 0,
          color: poisonedShot ? 0x56f07a : pal.main,
          trailColor: pal.ring,
        };
      }
      return {
        fromPlayer: false,
        hitsEnemies: poisonedShot,
        shooterRef: this,
        damage: ffDmg,
        frostStacks: isFrostShot ? 1 : 0,
        leavesEmbers: isBurnShot,
        shockStacks: isShockShot ? 1 : 0,
        color: col,
      };
    };

    if (this.def.ringBurstCount) {
      // Ember Caster radial ring + aimed shot
      for (let i = 0; i < this.def.ringBurstCount; i++) {
        const a = this.facingAngle + (i / this.def.ringBurstCount) * Math.PI * 2;
        const elem = this.def.randomElementalShot ? PRISMATIC_ELEMENTS[i % PRISMATIC_ELEMENTS.length] : null;
        game.combat.spawnProjectile({
          ...makeShotCfg(elem),
          x: this.x,
          z: this.z,
          vx: Math.cos(a) * spd * 0.85,
          vz: Math.sin(a) * spd * 0.85,
          radius: 0.25,
          life: 2.0,
          trailColor: elem ? PRISMATIC_PALETTE[elem].ring : 0xffd15c,
        });
      }
    } else if (this.def.fanCount) {
      const spreadRad = ((this.def.fanSpreadDeg || 24) * Math.PI) / 180;
      const startEl = randInt(0, PRISMATIC_ELEMENTS.length - 1);
      for (let i = 0; i < this.def.fanCount; i++) {
        const off = (i / (this.def.fanCount - 1) - 0.5) * spreadRad;
        const a = this.facingAngle + off;
        const elem = this.def.randomElementalShot
          ? PRISMATIC_ELEMENTS[(startEl + i) % PRISMATIC_ELEMENTS.length]
          : null;
        game.combat.spawnProjectile({
          ...makeShotCfg(elem),
          x: this.x + Math.cos(a) * 0.6,
          z: this.z + Math.sin(a) * 0.6,
          vx: Math.cos(a) * spd,
          vz: Math.sin(a) * spd,
          radius: 0.24,
          life: 2.2,
          trailColor: elem ? PRISMATIC_PALETTE[elem].ring : 0xffffff,
        });
      }
    } else {
      // Crisp basic archer arrow (or random elemental bolt for crucible_archer!)
      const elem = this.def.randomElementalShot ? pickRandom(PRISMATIC_ELEMENTS) : null;
      game.combat.spawnProjectile({
        ...makeShotCfg(elem),
        x: this.x + Math.cos(this.facingAngle) * 0.6,
        z: this.z + Math.sin(this.facingAngle) * 0.6,
        vx: Math.cos(this.facingAngle) * spd,
        vz: Math.sin(this.facingAngle) * spd,
        radius: 0.24,
        life: 2.3,
        trailColor: elem ? PRISMATIC_PALETTE[elem].ring : 0xffe08a,
      });
    }
    game.sound.playBow();
  }

  // ==================== THROWER AI (Parabolic lob over walls & obstacles) ====================

  _updateThrowerAI(dt, target, dungeon, dist, angleToTarget, slowMult, diffSettings, game, rooted = false) {
    this.stateTimer -= dt;
    this.model.telegraphRing.material.opacity = 0;

    if (this.state === 'chase') {
      this.facingAngle = angleToTarget;
      if (!rooted) {
        const spd = this.def.speed * slowMult;
        if (dist < this.def.minDist) {
          this.x -= Math.cos(angleToTarget) * spd * dt;
          this.z -= Math.sin(angleToTarget) * spd * dt;
        } else if (dist > this.def.preferredDist + 1.2) {
          this.x += Math.cos(angleToTarget) * spd * dt;
          this.z += Math.sin(angleToTarget) * spd * dt;
        } else {
          const strafe = angleToTarget + Math.PI / 2;
          this.x += Math.cos(strafe) * spd * 0.5 * dt;
          this.z += Math.sin(strafe) * spd * 0.5 * dt;
        }
        dungeon.resolveEntityCollision(this, this.radius);
      }

      // Throwers lob over interior walls & crates — no clear line-of-sight required!
      const maxRange = this.def.maxThrowDist || 13.0;
      if (this.stateTimer <= 0 && dist <= maxRange) {
        this.state = 'windup';
        this.stateTimer = (this.def.windupTime || 0.58) / diffSettings.enemyFireRateMult;
        this.facingAngle = angleToTarget;
      }
    } else if (this.state === 'windup') {
      this.facingAngle = angleToTarget;
      this.model.telegraphRing.material.opacity = 0.78;
      this.model.telegraphRing.scale.setScalar(this.baseScale * (1.0 + Math.sin(this.animTime * 26) * 0.14));
      if (this.stateTimer <= 0) {
        this._launchThrowerBomb(target, dungeon, diffSettings, game);
        this.state = 'chase';
        this.stateTimer = (this.def.attackCooldown || 2.25) / diffSettings.enemyFireRateMult;
      }
    }
  }

  _launchThrowerBomb(target, dungeon, diffSettings, game) {
    const poisoned = this.poisonTimer > 0;
    const halfW = (dungeon.cols * TILE_SIZE) / 2 - TILE_SIZE - 0.8;
    const halfH = (dungeon.rows * TILE_SIZE) / 2 - TILE_SIZE - 0.8;
    const bombCount = Math.max(1, this.def.bombCount || 1);
    const dmg = Math.max(16, Math.round(this.maxHp * (bombCount > 1 ? 0.19 : 0.24)));
    const baseFlight = Math.max(0.62, (this.def.flightTime || 0.86) / Math.sqrt(diffSettings.bulletSpeedMult || 1));
    const aimAng = angleBetween(this.x, this.z, target.x, target.z);
    const perpX = -Math.sin(aimAng);
    const perpZ = Math.cos(aimAng);
    const fwdX = Math.cos(aimAng);
    const fwdZ = Math.sin(aimAng);
    const sideSpread = this.def.bombSpread || 2.4;

    const startEl = randInt(0, PRISMATIC_ELEMENTS.length - 1);
    for (let i = 0; i < bombCount; i++) {
      const offsetIdx = i - (bombCount - 1) / 2; // e.g. -1, 0, +1 for 3-bomb Elite barrage
      let rawX;
      let rawZ;
      if (bombCount === 1) {
        const spread = 0.45;
        rawX = target.x + randRange(-spread, spread);
        rawZ = target.z + randRange(-spread, spread);
      } else if (offsetIdx === 0) {
        rawX = target.x + randRange(-0.35, 0.35);
        rawZ = target.z + randRange(-0.35, 0.35);
      } else {
        const fwdJitter = randRange(-0.65, 0.65);
        rawX = target.x + perpX * offsetIdx * sideSpread + fwdX * fwdJitter;
        rawZ = target.z + perpZ * offsetIdx * sideSpread + fwdZ * fwdJitter;
      }
      const tx = Math.max(-halfW, Math.min(halfW, rawX));
      const tz = Math.max(-halfH, Math.min(halfH, rawZ));

      const bombElem = this.def.randomElementalBomb
        ? PRISMATIC_ELEMENTS[(startEl + i) % PRISMATIC_ELEMENTS.length]
        : null;
      const bombPal = bombElem ? PRISMATIC_PALETTE[bombElem] : null;

      game.combat.launchParabolicBomb({
        startX: this.x,
        startZ: this.z,
        targetX: tx,
        targetZ: tz,
        damage: dmg,
        radius: this.def.blastRadius || 1.9,
        flightTime: baseFlight + Math.abs(offsetIdx) * 0.08,
        arcHeight: bombCount > 1 ? 4.4 : 4.1,
        color: poisoned
          ? 0x56f07a
          : bombPal
          ? bombPal.main
          : this.def.projectileColor || this.def.accent || 0xff6b2b,
        telegraphColor: poisoned ? 0x56f07a : bombPal ? bombPal.ring : 0xff2244,
        isEnemy: true,
        hitsAll: poisoned,
        shooterRef: this,
        destroyCrates: false,
        leavesEmbers: Boolean(this.def.leavesEmbers || bombElem === 'fire'),
        leavesPoisonPool: Boolean(this.def.leavesPoisonPool),
        poisonPoolDuration: this.def.isElite ? 4.2 : 3.2,
        emberDuration: this.def.isElite ? 3.2 : 2.6,
        applyBurnDuration: this.def.applyBurnDuration || (bombElem === 'fire' ? 3.2 : 0),
        applyFrostStacks: this.def.applyFrostStacks || (bombElem === 'ice' ? 1 : 0),
        applyPoisonDuration: this.def.applyPoisonDuration || (bombElem === 'poison' ? 5.2 : 0),
        applyShockStacks: this.def.applyShockStacks || (bombElem === 'thunder' ? 1 : 0),
        crossSparks: this.def.crossSparks || (bombElem === 'thunder' && this.def.isElite ? 4 : 0),
      });
    }
    game.sound.playMortarLaunch ? game.sound.playMortarLaunch() : game.sound.playBow();
  }

  // ==================== LONG-JUMP LEAPER AI (3D parabolic leaps over walls/pits/crates!) ====================

  _computeSafeLandingPos(target, dungeon) {
    const maxLeap = this.def.leapMaxDist || 8.4;
    const d = dist2D(this.x, this.z, target.x, target.z);
    const ang = angleBetween(this.x, this.z, target.x, target.z);
    const jumpDist = Math.min(d, maxLeap);

    const halfW = (dungeon.cols * TILE_SIZE) / 2 - TILE_SIZE - this.radius - 0.15;
    const halfH = (dungeon.rows * TILE_SIZE) / 2 - TILE_SIZE - this.radius - 0.15;
    const land = {
      x: Math.max(-halfW, Math.min(halfW, this.x + Math.cos(ang) * jumpDist)),
      z: Math.max(-halfH, Math.min(halfH, this.z + Math.sin(ang) * jumpDist)),
    };
    // Resolve against walls, pits, crates & solid traps so Leapers NEVER land inside obstacles!
    dungeon.resolveEntityCollision(land, this.radius);
    dungeon.resolveEntityCollision(land, this.radius);
    return land;
  }

  _updateLeaperAI(dt, target, dungeon, dist, angleToTarget, slowMult, diffSettings, game, rooted = false) {
    this.stateTimer -= dt;
    this.model.telegraphRing.material.opacity = 0;

    if (this.state === 'chase') {
      this._hideLandingMarker();
      this.leapHeight = 0;
      this.facingAngle = angleToTarget;

      const minLeap = this.def.leapMinDist || 2.3;
      const maxLeap = this.def.leapMaxDist || 8.4;

      if (!rooted && dist > 1.8) {
        const spd = this.def.speed * slowMult;
        this.x += Math.cos(angleToTarget) * spd * dt;
        this.z += Math.sin(angleToTarget) * spd * dt;
        dungeon.resolveEntityCollision(this, this.radius);
      }

      // Initiate long jump when within leap range and NOT Rooted!
      if (!rooted && this.stateTimer <= 0 && dist <= maxLeap + 0.8) {
        this.state = 'windup';
        this.stateTimer = (this.def.windupTime || 0.54) / diffSettings.enemyFireRateMult;
        this.leapStartX = this.x;
        this.leapStartZ = this.z;
        const land = this._computeSafeLandingPos(target, dungeon);
        this.leapEndX = land.x;
        this.leapEndZ = land.z;
        this.facingAngle = angleBetween(this.x, this.z, land.x, land.z);
        if (this.landingMarker) {
          this.landingMarker.grp.position.set(land.x, 0.08, land.z);
          this.landingMarker.grp.visible = true;
          this.landingMarker.fill.scale.setScalar(0.18);
        }
      } else if (!rooted && dist < minLeap && this.stateTimer <= 0) {
        // Short hop even at point-blank so it stays menacing
        this.state = 'windup';
        this.stateTimer = (this.def.windupTime || 0.54) / diffSettings.enemyFireRateMult;
        this.leapStartX = this.x;
        this.leapStartZ = this.z;
        const land = this._computeSafeLandingPos(target, dungeon);
        this.leapEndX = land.x;
        this.leapEndZ = land.z;
        if (this.landingMarker) {
          this.landingMarker.grp.position.set(land.x, 0.08, land.z);
          this.landingMarker.grp.visible = true;
          this.landingMarker.fill.scale.setScalar(0.18);
        }
      }
    } else if (this.state === 'windup') {
      if (rooted) {
        // Rooted mid-windup cancels the jump cleanly!
        this.state = 'chase';
        this.stateTimer = 0.45;
        this._hideLandingMarker();
        return;
      }
      // Track target lightly during first half of windup, then lock landing spot for fair dodging!
      if (this.stateTimer > 0.24) {
        const land = this._computeSafeLandingPos(target, dungeon);
        this.leapEndX = land.x;
        this.leapEndZ = land.z;
      }
      this.facingAngle = angleBetween(this.x, this.z, this.leapEndX, this.leapEndZ);
      this.model.telegraphRing.material.opacity = 0.85;
      this.model.telegraphRing.scale.setScalar(this.baseScale * (1.0 + Math.sin(this.animTime * 30) * 0.16));

      if (this.landingMarker) {
        this.landingMarker.grp.visible = true;
        this.landingMarker.grp.position.set(this.leapEndX, 0.08, this.leapEndZ);
        const blink = 0.5 + Math.abs(Math.sin(this.animTime * 24)) * 0.45;
        this.landingMarker.ringMat.opacity = blink;
        this.landingMarker.fill.scale.setScalar(0.28);
      }

      if (this.stateTimer <= 0) {
        this.state = 'leap';
        this.leapStartX = this.x;
        this.leapStartZ = this.z;
        this.leapProgress = 0;
        this.leapHeight = 0;
        if (this.def.unstableRune === 'prismatic') {
          this._shiftPrismaticRune(game);
        }
        game.combat.spawnParticles(this.x, 0.25, this.z, this.def.accent || 0xffd15c, 7, 4.0, 0.85);
      }
    } else if (this.state === 'leap') {
      // Smooth 3D parabolic flight OVER crates, pits and interior walls!
      const dur = Math.max(0.32, this.def.leapDuration || 0.52);
      this.leapProgress = Math.min(1, this.leapProgress + dt / dur);
      const p = this.leapProgress;
      this.x = this.leapStartX + (this.leapEndX - this.leapStartX) * p;
      this.z = this.leapStartZ + (this.leapEndZ - this.leapStartZ) * p;
      this.leapHeight = Math.sin(p * Math.PI) * (this.def.leapArcHeight || 2.9);

      if (this.landingMarker) {
        this.landingMarker.grp.visible = true;
        this.landingMarker.grp.position.set(this.leapEndX, 0.08, this.leapEndZ);
        this.landingMarker.fill.scale.setScalar(0.28 + p * 0.72);
        this.landingMarker.fillMat.opacity = 0.18 + p * 0.36;
        this.landingMarker.ringMat.opacity = 0.85;
      }

      if (p >= 1) {
        this.x = this.leapEndX;
        this.z = this.leapEndZ;
        this.leapHeight = 0;
        dungeon.resolveEntityCollision(this, this.radius);
        this._hideLandingMarker();
        this._performLeapSlam(dungeon, diffSettings, game);
        this.state = 'chase';
        this.stateTimer = (this.def.attackCooldown || 1.9) / diffSettings.enemyFireRateMult;
      }
    }
  }

  _performLeapSlam(dungeon, diffSettings, game) {
    const r = this.def.slamRadius || 1.65;
    const prismEl = this.prismaticElement;
    const prismPal = prismEl ? PRISMATIC_PALETTE[prismEl] : null;
    const col = prismPal ? prismPal.main : this.def.projectileColor || this.def.accent || 0xffbe0b;
    const poisoned = this.poisonTimer > 0;

    const effBurn = this.def.slamBurnDuration || (prismEl === 'fire' ? 3.2 : 0);
    const effFrost = this.def.slamFrostStacks || (prismEl === 'ice' ? (this.def.isElite ? 2 : 1) : 0);
    const effPoison = this.def.slamPoisonDuration || (prismEl === 'poison' ? 5.2 : 0);
    const effShock = this.def.slamShockStacks || (prismEl === 'thunder' ? (this.def.isElite ? 2 : 1) : 0);

    game.combat.spawnShockwave(this.x, this.z, r, poisoned ? 0x56f07a : col, 0.34);
    game.combat.spawnParticles(this.x, 0.35, this.z, poisoned ? 0x56f07a : col, this.def.isElite ? 16 : 12, 5.6, 1.05);
    game.sound.playHit();
    game.addShake(this.def.isElite ? 0.30 : 0.22);

    const player = game.player;
    if (player && player.alive && dist2D(this.x, this.z, player.x, player.z) <= r + player.radius * 0.65) {
      const hitRes = player.takeHit(game);
      if (hitRes.type !== 'ignored') {
        if (this.def.slamKnockback > 0 && !player.leapState && !player.dashState) {
          const ang = dist2D(this.x, this.z, player.x, player.z) > 0.05 ? angleBetween(this.x, this.z, player.x, player.z) : 0;
          player.x += Math.cos(ang) * this.def.slamKnockback;
          player.z += Math.sin(ang) * this.def.slamKnockback;
          dungeon.resolveEntityCollision(player, player.radius);
        }
        if (effBurn > 0) player.applyBurn(effBurn, game);
        if (effFrost > 0) player.applyFrost(effFrost, {}, game);
        if (effPoison > 0) player.applyPoison(effPoison, game);
        if (effShock > 0) player.applyShock(effShock, {}, game);
        if (this.def.slamSlowDuration > 0) player.applySlow(this.def.slamSlowDuration);
      }
    }

    // Hurt Shadow Clones & Celestial Turrets caught in slam
    if (game.combat && game.combat.clones.length > 0) {
      for (const c of game.combat.getLivingClones()) {
        if (dist2D(this.x, this.z, c.x, c.z) <= r + c.radius * 0.75) {
          game.combat.damageClone(c, 1);
          if (c.alive) {
            if (effBurn > 0 && c.applyBurn) c.applyBurn(effBurn, game);
            if (effFrost > 0 && c.applyFrost) c.applyFrost(effFrost, {}, game);
            if (effPoison > 0 && c.applyPoison) c.applyPoison(effPoison, game);
            if (effShock > 0 && c.applyShock) c.applyShock(effShock, {}, game);
          }
        }
      }
    }
    if (game.combat && game.combat.turrets && game.combat.turrets.length > 0) {
      for (const tr of game.combat.getLivingTurrets()) {
        if (dist2D(this.x, this.z, tr.x, tr.z) <= r + tr.radius * 0.8) {
          game.combat.damageTurret(tr, 1);
        }
      }
    }

    // Poisoned Leaper slams & hurts its own allied enemies and Boss!
    if (poisoned) {
      const ffDmg = Math.max(18, Math.round(this.maxHp * 0.25));
      for (const other of game.enemyManager.enemies) {
        if (!other.alive || other === this) continue;
        if (dist2D(this.x, this.z, other.x, other.z) <= r + other.radius) {
          other.takeDamage(ffDmg, game);
          game.spawnFloatingText(other.x, 2.0, other.z, `☠️ ${ffDmg}`, 'dmg');
        }
      }
      const boss = game.bossController?.boss;
      if (boss && boss.alive && dist2D(this.x, this.z, boss.x, boss.z) <= r + boss.radius) {
        boss.takeDamage(Math.round(ffDmg * 0.5), game);
      }
    }

    // Elite Leapers unleash a radial elemental projectile ring upon landing!
    const ringCount = this.def.slamRingCount || 0;
    if (ringCount > 0) {
      const bulletSpd = 9.0 * (diffSettings?.bulletSpeedMult || 1.0);
      const ringDmg = Math.max(16, Math.round(this.maxHp * 0.16));
      for (let k = 0; k < ringCount; k++) {
        const a = this.facingAngle + (k / ringCount) * Math.PI * 2;
        game.combat.spawnProjectile({
          x: this.x + Math.cos(a) * 0.55,
          z: this.z + Math.sin(a) * 0.55,
          vx: Math.cos(a) * bulletSpd,
          vz: Math.sin(a) * bulletSpd,
          radius: 0.23,
          life: 1.45,
          fromPlayer: false,
          hitsEnemies: poisoned,
          shooterRef: this,
          damage: ringDmg,
          frostStacks: effFrost ? 1 : 0,
          poisonDuration: effPoison ? 5.0 : 0,
          leavesEmbers: Boolean(effBurn),
          shockStacks: effShock ? 1 : 0,
          slowDuration: this.def.slamSlowDuration ? 1.8 : 0,
          color: poisoned ? 0x56f07a : col,
          trailColor: prismPal ? prismPal.ring : this.def.accent || 0xffe066,
        });
      }
    }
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

  /**
   * Pre-warms cached GPU geometries & materials for every enemy in a biome pool
   * so waves spawn without first-frame geometry compilation hiccups.
   */
  prewarmBiome(biomeIndex) {
    const biome = getBiome(biomeIndex);
    const pool = biome?.enemyPool || [];
    const defs = [];
    for (const entry of pool) {
      const id = typeof entry === 'string' ? entry : entry?.id || entry?.type;
      const d = id ? ENEMY_TYPES[id] : null;
      if (d) defs.push(d);
    }
    if (defs.length > 0) prewarmEnemyTemplates(defs);
  }

  /**
   * Updates dynamic shadow-casting flags on currently living enemies when graphics quality changes live.
   */
  applyShadowQuality(castShadows) {
    for (const e of this.enemies) {
      if (!e.alive || !e.model?.body) continue;
      e.model.body.traverse((obj) => {
        if (obj.isMesh && !obj.userData?.isOutline) {
          obj.castShadow = Boolean(castShadows);
        }
      });
    }
  }

  _pointKey(pt) {
    return `${Math.round(pt.x)},${Math.round(pt.z)}`;
  }

  /**
   * Computes a varied enemy count for a normal COMBAT / PORTAL room wave (1–4 waves).
   * Actively avoids repeating the exact same count back-to-back across waves.
   */
  computeRoomWaveCount(biomeIndex, levelIndex, diffSettings, waveNum = 1, totalWaves = 1, prevWaveCount = 0) {
    const biome = getBiome(biomeIndex);
    const [baseMin, baseMax] = biome.enemyCountRange || [5, 7];
    const levelBonus = levelIndex;
    const extra = diffSettings.extraEnemies || 0;

    let minC = totalWaves > 1 ? Math.max(3, baseMin - 1) : baseMin;
    let maxC = baseMax + (waveNum >= 3 ? 1 : 0);
    minC += levelBonus + extra;
    maxC += levelBonus + extra;

    let count = randInt(minC, maxC);
    if (prevWaveCount > 0 && count === prevWaveCount && maxC > minC) {
      if (count < maxC && (count === minC || Math.random() < 0.55)) count += 1;
      else count -= 1;
    }
    return Math.max(3, count);
  }

  /**
   * Computes a varied enemy count for a Blood Challenge elite wave (2–4 waves).
   */
  computeChallengeWaveCount(biomeIndex, waveNum, diffSettings, prevWaveCount = 0) {
    const minC = Math.max(5, 4 + waveNum + biomeIndex * 2 + (diffSettings.extraEnemies || 0));
    const maxC = minC + 3;
    let count = randInt(minC, maxC);
    if (prevWaveCount > 0 && count === prevWaveCount) {
      count = count < maxC ? count + 1 : count - 1;
    }
    return count;
  }

  /**
   * Picks `desiredCount` distinct floor spawn points safely away from `playerPos`,
   * strongly preferring fresh positions NOT used in `prevSpawnKeys`!
   */
  selectWaveSpawnPoints(dungeon, desiredCount, playerPos = null, prevSpawnKeys = null) {
    const allValid = dungeon.getValidWaveSpawnPoints
      ? dungeon.getValidWaveSpawnPoints(playerPos, 4.6)
      : [...dungeon.spawnPoints];

    const fresh = [];
    const reused = [];
    for (const pt of allValid) {
      if (prevSpawnKeys && prevSpawnKeys.has(this._pointKey(pt))) reused.push(pt);
      else fresh.push(pt);
    }

    fresh.sort(() => Math.random() - 0.5);
    reused.sort(() => Math.random() - 0.5);
    const ordered = [...fresh, ...reused];

    const chosen = [];
    const target = Math.min(Math.max(2, desiredCount), ordered.length);

    // First pass: prefer spatial spread (>= 1.8m apart) so enemies surround the arena naturally
    for (const pt of ordered) {
      if (chosen.length >= target) break;
      const tooClose = chosen.some((c) => dist2D(c.x, c.z, pt.x, pt.z) < 1.8);
      if (!tooClose) chosen.push(pt);
    }
    // Second pass fallback if room is very dense
    if (chosen.length < target) {
      for (const pt of ordered) {
        if (chosen.length >= target) break;
        if (!chosen.includes(pt)) chosen.push(pt);
      }
    }
    return chosen;
  }

  /**
   * Sanitizes preselected telegraph points right before spawning so no enemy appears
   * on top of a player who walked onto a spot or a freshly materialized wave trap.
   */
  _resolveFinalSpawnPoints(dungeon, desiredCount, playerPos, prevSpawnKeys, preselectedPoints) {
    let points = [];
    if (Array.isArray(preselectedPoints) && preselectedPoints.length > 0) {
      for (const pt of preselectedPoints) {
        const hitPlayer = playerPos && dist2D(pt.x, pt.z, playerPos.x, playerPos.z) < 2.2;
        const hitTrap = dungeon.trapManager.traps.some(
          (tr) => tr.alive && dist2D(tr.x, tr.z, pt.x, pt.z) < 1.8
        );
        const hitCrate = dungeon.crates.some(
          (cr) => cr.alive && dist2D(cr.x, cr.z, pt.x, pt.z) < 1.4
        );
        if (!hitPlayer && !hitTrap && !hitCrate) points.push(pt);
      }
    }

    const needed = Math.max(2, desiredCount);
    if (points.length < needed) {
      const usedKeys = new Set(points.map((p) => this._pointKey(p)));
      const combinedAvoid = new Set([...(prevSpawnKeys || []), ...usedKeys]);
      const extras = this.selectWaveSpawnPoints(dungeon, needed, playerPos, combinedAvoid);
      for (const ep of extras) {
        if (points.length >= needed) break;
        if (!usedKeys.has(this._pointKey(ep))) {
          points.push(ep);
          usedKeys.add(this._pointKey(ep));
        }
      }
    }
    return points;
  }

  spawnRoomEnemies(dungeon, biomeIndex, levelIndex, diffSettings, opts = {}) {
    this.clearAll();
    if (dungeon.isBossRoom || dungeon.cleared) return { count: 0, points: [], spawnKeys: new Set() };

    const {
      waveNum = 1,
      totalWaves = 1,
      playerPos = null,
      prevSpawnKeys = null,
      prevWaveCount = 0,
      preselectedPoints = null,
    } = opts;

    const biome = getBiome(biomeIndex);
    const desiredCount =
      preselectedPoints && preselectedPoints.length > 0
        ? preselectedPoints.length
        : this.computeRoomWaveCount(biomeIndex, levelIndex, diffSettings, waveNum, totalWaves, prevWaveCount);

    const points = this._resolveFinalSpawnPoints(
      dungeon,
      desiredCount,
      playerPos,
      prevSpawnKeys,
      preselectedPoints
    );

    // Scale elite weights (ramps subtly across waves + amplified on Torment III-V & high Tower cycles!)
    const waveEliteBoost = 1 + Math.max(0, waveNum - 1) * 0.18;
    const eliteMult = (diffSettings.eliteWeightMult || 1.0) * waveEliteBoost;
    const weightedPool = biome.enemyPool.map((entry) => {
      const def = ENEMY_TYPES[entry.id];
      let w = entry.weight;
      if (def.isElite) {
        if (biomeIndex === 0 && levelIndex === 0 && waveNum === 1 && eliteMult <= 1.0) w *= 0.55;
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

    const spawnKeys = new Set();
    const spawnedPoints = [];
    for (const pt of points) {
      const typeId = pickWeighted();
      const def = ENEMY_TYPES[typeId];
      if (!def) continue;
      this.enemies.push(new Enemy(def, pt.x, pt.z, diffSettings, biomeIndex, this.scene));
      spawnKeys.add(this._pointKey(pt));
      spawnedPoints.push(pt);
    }
    return { count: spawnedPoints.length, points: spawnedPoints, spawnKeys };
  }

  spawnMinion(typeId, x, z, diffSettings, biomeIndex) {
    if (this.enemies.filter((e) => e.alive).length >= 6) return;
    const activeBiome = getBiome(biomeIndex);
    const fallbackId = activeBiome?.enemyPool?.[0]?.id || 'olympus_melee';
    const def = ENEMY_TYPES[typeId] || ENEMY_TYPES[fallbackId];
    const e = new Enemy(def, x, z, diffSettings, biomeIndex, this.scene);
    e.maxHp = Math.round(e.maxHp * 0.55);
    e.hp = e.maxHp;
    this.enemies.push(e);
  }

  /**
   * Spawns an intense wave for the standalone Blood Challenge special room (Waves 1–4).
   * Higher enemy count than normal combat rooms with escalating guaranteed biome Elites!
   */
  spawnBloodChallengeWave(dungeon, biomeIndex, waveNum, diffSettings, playerPos = null, opts = {}) {
    this.clearAll();
    const { prevSpawnKeys = null, prevWaveCount = 0, preselectedPoints = null } = opts;

    const biome = getBiome(biomeIndex);
    const elites = biome.enemyPool.filter((e) => ENEMY_TYPES[e.id]?.isElite);
    const normals = biome.enemyPool.filter((e) => !ENEMY_TYPES[e.id]?.isElite);

    const desiredCount =
      preselectedPoints && preselectedPoints.length > 0
        ? preselectedPoints.length
        : this.computeChallengeWaveCount(biomeIndex, waveNum, diffSettings, prevWaveCount);

    const guaranteedElites = Math.min(
      desiredCount,
      1 + Math.floor(waveNum / 2) + (biomeIndex >= 2 ? 1 : 0)
    );
    const extraEliteChance = Math.min(0.55, 0.20 + (waveNum - 1) * 0.11);

    const points = this._resolveFinalSpawnPoints(
      dungeon,
      desiredCount,
      playerPos,
      prevSpawnKeys,
      preselectedPoints
    );

    const spawnKeys = new Set();
    const spawnedPoints = [];
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      let chosenId;
      if (i < guaranteedElites && elites.length > 0) {
        chosenId = pickRandom(elites).id;
      } else {
        const useElite = elites.length > 0 && Math.random() < extraEliteChance;
        chosenId = useElite ? pickRandom(elites).id : pickRandom(normals)?.id || biome.enemyPool[0].id;
      }
      const def = ENEMY_TYPES[chosenId];
      if (!def) continue;
      this.enemies.push(new Enemy(def, pt.x, pt.z, diffSettings, biomeIndex, this.scene));
      spawnKeys.add(this._pointKey(pt));
      spawnedPoints.push(pt);
    }
    return { count: spawnedPoints.length, points: spawnedPoints, spawnKeys };
  }

  /**
   * Computes wave enemy count for the Cámara de Élites special room (1–2 waves of 100% Elites).
   */
  computeEliteChamberWaveCount(biomeIndex, waveNum, diffSettings, prevWaveCount = 0) {
    const extra = Math.floor((diffSettings.extraEnemies || 0) / 2);
    const minC = Math.max(3, 2 + biomeIndex + (waveNum > 1 ? 1 : 0) + extra);
    const maxC = minC + 1;
    let count = randInt(minC, maxC);
    if (prevWaveCount > 0 && count === prevWaveCount) {
      count = count < maxC ? count + 1 : Math.max(3, count - 1);
    }
    return count;
  }

  /**
   * Spawns a wave of strictly 100% Elite enemies from the current biome for the Cámara de Élites (`ELITE_TRAP`).
   */
  spawnEliteChamberWave(dungeon, biomeIndex, waveNum, diffSettings, playerPos = null, opts = {}) {
    this.clearAll();
    const { prevSpawnKeys = null, prevWaveCount = 0, preselectedPoints = null } = opts;

    const biome = getBiome(biomeIndex);
    const elites = biome.enemyPool.filter((e) => ENEMY_TYPES[e.id]?.isElite);
    const pool = elites.length > 0 ? elites : biome.enemyPool;

    const desiredCount =
      preselectedPoints && preselectedPoints.length > 0
        ? preselectedPoints.length
        : this.computeEliteChamberWaveCount(biomeIndex, waveNum, diffSettings, prevWaveCount);

    const points = this._resolveFinalSpawnPoints(
      dungeon,
      desiredCount,
      playerPos,
      prevSpawnKeys,
      preselectedPoints
    );

    const spawnKeys = new Set();
    const spawnedPoints = [];
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      // Alternate across biome elite variants so players face a diverse squad (Melee Elite + Ranged/Caster Elite)
      const chosenEntry = i < pool.length ? pool[i % pool.length] : pickRandom(pool);
      const def = ENEMY_TYPES[chosenEntry.id];
      if (!def) continue;
      this.enemies.push(new Enemy(def, pt.x, pt.z, diffSettings, biomeIndex, this.scene));
      spawnKeys.add(this._pointKey(pt));
      spawnedPoints.push(pt);
    }
    return { count: spawnedPoints.length, points: spawnedPoints, spawnKeys };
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

    // Soft enemy-to-enemy separation so enemies never stack on top of each other (skip airborne leapers)
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (!a.alive || a.state === 'leap') continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (!b.alive || b.state === 'leap') continue;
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
