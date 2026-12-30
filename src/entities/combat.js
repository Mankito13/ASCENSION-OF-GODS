// Pooled Combat System: Projectiles, Parabolic Bombs, Melee Arcs, Piercing Beams,
// Crits (+ enemy-type crit effect hooks), Particles, Shockwaves, Pickups, Embers & Sacred Tree.

import * as THREE from 'three';
import { ObjectPool } from '../core/pool.js';
import { PLAYER_CONFIG, TILE_SIZE, GAME_STATES } from '../core/constants.js';
import { createSacredTreeMesh, createShadowCloneModel, createCelestialTurretModel, addOutline, setHitFlash, INK_HEX } from './models.js';
import { animateGodHaloAndExtras } from './skinModels.js';
import { createStatusVfxRig, updateStatusVfxRig, disposeStatusVfxRig } from './statusEffects.js';
import { isSharedResource, cachedGeometry } from '../core/geometry.js';
import {
  getBlackMoonMandalaTexture,
  getBlackMoonBeamCoreTexture,
  getBlackMoonScorchTrailTexture,
  getSolarCoronaMandalaTexture,
  getSolarCalderaEclipseTexture,
  getUmbralCoronaMandalaTexture,
  getUmbralPillarVeilTexture,
  getPetaliaEclipseMandalaTexture,
  getTwilightFuryAuraTexture,
  getTwilightFuryVortexTexture,
  getPorcelainRubyVortexTexture,
  getPorcelainRubyCrownSealTexture,
} from '../core/textures.js';
import { getSkinById, WEAPON_SKINS_DATA } from '../data/skins.js';
import {
  isPointInCone,
  pointToSegmentDistSq,
  dist2D,
  randRange,
  randInt,
  angleBetween,
  angleDiff,
} from '../core/math.js';

export class CombatSystem {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;

    this.bombs = [];
    this.lightningStrikes = [];
    this.embers = [];
    this.hazardZones = []; // Persistent elemental zones from Unstable Runes (fire pool, poison cloud, thunder storm)
    this.pendingRuneBlasts = []; // 0.55s blinking warning blasts dropped by dying Rune-Bearer Leapers
    this.flyingAlchemionRunes = []; // Parabolic airborne Forged Runes thrown by Alchemion (land & plant cleanly!)
    this.alchemionRunes = []; // Allied Forged Unstable Runes planted by Alchemion (safe for player!)
    this.trees = [];
    this.flowerZones = []; // Petalia persistent magic flower fields (damage + slow enemies!)
    this.bossRootEruptions = []; // Withered Flower Knight emerging rectangular thorny roots
    this.bossExplodingFlowers = []; // Planted exploding poison bloom flowers
    this.clones = [];
    this.turrets = []; // Autonomous Celestial Turrets deployed by HEFAESTION
    this.vfxTransient = []; // Short-lived beams, lightning bolts and slash arcs
    this._meleeArcMatPool = []; // Reusable MeshBasicMaterials for melee slash arcs (zero GC churn!)
    this._inStaticOverload = false;
    this._cloneNextId = 1;
    this._turretNextId = 1;

    // Adaptive VFX budget (controlled by Graphics Quality profile in Game)
    this.particleScale = 1.0;
    this.maxActiveParticles = 140;

    this._initPools();
  }

  _acquireMeleeArcMat(colorHex, baseOpacity) {
    let mat = this._meleeArcMatPool.pop();
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: baseOpacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mat.userData._pooledArcMat = true;
    } else {
      mat.color.setHex(colorHex);
      mat.opacity = baseOpacity;
    }
    mat.userData.baseOpacity = baseOpacity;
    return mat;
  }

  _releaseTransient(vf) {
    this.scene.remove(vf.mesh);
    if (vf.beamTex) {
      vf.beamTex.dispose();
      vf.beamTex = null;
    }
    if (vf.pooledArc) {
      vf.mesh.traverse((child) => {
        if (child.isMesh && child.material?.userData?._pooledArcMat) {
          if (this._meleeArcMatPool.length < 16) {
            this._meleeArcMatPool.push(child.material);
          } else {
            child.material.dispose();
          }
        }
      });
    } else {
      this._disposeObject(vf.mesh);
    }
  }

  setQualityProfile({ particleScale = 1.0, maxActiveParticles = 140 } = {}) {
    this.particleScale = Math.max(0.25, Math.min(1.0, particleScale));
    this.maxActiveParticles = Math.max(24, maxActiveParticles);
  }

  _getUnitBeamGeo() {
    return cachedGeometry('combat_unit_beam_plane', () => {
      const g = new THREE.PlaneGeometry(1, 1);
      g.rotateX(-Math.PI / 2);
      g.translate(0.5, 0, 0);
      return g;
    });
  }

  _getUnitBoxGeo() {
    return cachedGeometry('combat_unit_box', () => new THREE.BoxGeometry(1, 1, 1));
  }

  _getUnitRing84Geo() {
    return cachedGeometry('combat_unit_ring_84', () => {
      const g = new THREE.RingGeometry(0.84, 1.0, 24);
      g.rotateX(-Math.PI / 2);
      return g;
    });
  }

  _getUnitCircleGeo() {
    return cachedGeometry('combat_unit_circle', () => {
      const g = new THREE.CircleGeometry(1.0, 24);
      g.rotateX(-Math.PI / 2);
      return g;
    });
  }

  _getUnitBombIcoGeo() {
    return cachedGeometry('combat_unit_bomb_ico', () => new THREE.IcosahedronGeometry(1.0, 1));
  }

  _getUnitBombRingGeo() {
    return cachedGeometry('combat_unit_bomb_ring', () => new THREE.TorusGeometry(1.48, 0.16, 5, 8));
  }

  _getMeleeArcGeo(innerFrac, halfArc, segments = 16) {
    const key = `combat_arc_${innerFrac.toFixed(2)}_${halfArc.toFixed(3)}_${segments}`;
    return cachedGeometry(key, () => {
      const g = new THREE.RingGeometry(innerFrac, 1.0, segments, 1, -halfArc, halfArc * 2);
      g.rotateX(-Math.PI / 2);
      return g;
    });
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
    // Shared 3D Arrow projectile geometries (crisp geometric shaft + golden diamond tip + twin fletching fins!)
    const arrowShaftGeo = new THREE.BoxGeometry(0.085, 0.085, 1.48);
    const arrowTipGeo = new THREE.ConeGeometry(0.16, 0.42, 4);
    arrowTipGeo.rotateX(Math.PI / 2);
    arrowTipGeo.translate(0, 0, 0.88);
    const arrowFletchGeo = new THREE.BoxGeometry(0.30, 0.05, 0.34);
    arrowFletchGeo.translate(0, 0, -0.62);
    // Shared 3D Solar Comet projectile geometries (Aurelius Herald of Twilight A3: faceted amber head + fiery amber-to-violet tail!)
    const cometHeadGeo = new THREE.IcosahedronGeometry(0.34, 0);
    const cometInnerCoreGeo = new THREE.OctahedronGeometry(0.24, 0);
    const cometFlameInnerGeo = new THREE.ConeGeometry(0.26, 1.48, 5);
    cometFlameInnerGeo.rotateX(-Math.PI / 2);
    cometFlameInnerGeo.translate(0, 0, -0.78);
    const cometFlameOuterGeo = new THREE.ConeGeometry(0.34, 2.20, 6);
    cometFlameOuterGeo.rotateX(-Math.PI / 2);
    cometFlameOuterGeo.translate(0, 0, -1.14);
    // Shared 3D Imperial Rail-Lance projectile geometries (Aurelius P3 Prestige: champagne-gold faceted lance tip + incandescent scarlet rail shaft + trailing golden sonic shock-rings!)
    const lanceTipGeo = new THREE.ConeGeometry(0.20, 0.62, 4);
    lanceTipGeo.rotateX(Math.PI / 2);
    lanceTipGeo.translate(0, 0, 0.78);
    const lanceShaftGeo = new THREE.BoxGeometry(0.13, 0.13, 1.56);
    lanceShaftGeo.translate(0, 0, -0.22);
    const lanceCoreGeo = new THREE.BoxGeometry(0.065, 0.065, 1.48);
    lanceCoreGeo.translate(0, 0, -0.20);
    const lanceRingGeo = new THREE.TorusGeometry(0.34, 0.048, 6, 16);
    const lanceRingRearGeo = new THREE.TorusGeometry(0.24, 0.036, 6, 14);
    // Shared 3D Ruby Diamond Lance geometries (Aurelius P1 Porcelain & Ruby: faceted crystal ruby diamond spear + rose-gold comet tail!)
    const diamondHeadGeo = new THREE.OctahedronGeometry(0.34, 0);
    diamondHeadGeo.scale(0.68, 0.56, 1.85);
    diamondHeadGeo.translate(0, 0, 0.34);
    const diamondCoreGeo = new THREE.OctahedronGeometry(0.22, 0);
    diamondCoreGeo.scale(0.54, 0.46, 1.65);
    diamondCoreGeo.translate(0, 0.02, 0.36);
    const diamondTailGeo = new THREE.ConeGeometry(0.22, 1.56, 5);
    diamondTailGeo.rotateX(-Math.PI / 2);
    diamondTailGeo.translate(0, 0, -0.78);
    const diamondFinGeo = new THREE.BoxGeometry(0.46, 0.055, 0.32);
    diamondFinGeo.translate(0, 0, -0.18);
    // Shared 3D Crescent Bolt geometries (Seleneira S1 Black Moon Railbow Crossbow: obsidian shaft + golden crescent guard + amethyst spearhead + violet wake!)
    const boltShaftGeo = new THREE.CylinderGeometry(0.068, 0.062, 1.34, 6);
    boltShaftGeo.rotateX(Math.PI / 2);
    boltShaftGeo.translate(0, 0, -0.16);
    const boltHeadGeo = new THREE.OctahedronGeometry(0.28, 0);
    boltHeadGeo.scale(0.84, 0.42, 1.72);
    boltHeadGeo.translate(0, 0, 0.56);
    const boltHeadCoreGeo = new THREE.OctahedronGeometry(0.18, 0);
    boltHeadCoreGeo.scale(0.64, 0.34, 1.48);
    boltHeadCoreGeo.translate(0, 0.02, 0.60);
    const boltCrescentGeo = new THREE.TorusGeometry(0.24, 0.052, 5, 12, Math.PI * 1.15);
    boltCrescentGeo.rotateX(Math.PI / 2);
    boltCrescentGeo.rotateY(-Math.PI * 0.575);
    boltCrescentGeo.translate(0, 0, 0.24);
    const boltFletchGeo = new THREE.BoxGeometry(0.42, 0.048, 0.34);
    boltFletchGeo.translate(0, 0, -0.74);
    const boltTailGeo = new THREE.ConeGeometry(0.20, 1.48, 5);
    boltTailGeo.rotateX(-Math.PI / 2);
    boltTailGeo.translate(0, 0, -1.04);
    // Shared 3D Shadow Kunai geometries (Nyxario N1 Twilight Twin Daggers: golden ring pommel + plum grip + faceted magenta-obsidian kunai blade + shadow ribbon wake!)
    const kunaiBladeGeo = new THREE.OctahedronGeometry(0.27, 0);
    kunaiBladeGeo.scale(0.92, 0.30, 1.92);
    kunaiBladeGeo.translate(0, 0, 0.42);
    const kunaiCoreGeo = new THREE.OctahedronGeometry(0.18, 0);
    kunaiCoreGeo.scale(0.58, 0.66, 1.62);
    kunaiCoreGeo.translate(0, 0, 0.44);
    const kunaiHandleGeo = new THREE.CylinderGeometry(0.058, 0.052, 0.56, 6);
    kunaiHandleGeo.rotateX(Math.PI / 2);
    kunaiHandleGeo.translate(0, 0, -0.30);
    const kunaiRingGeo = new THREE.TorusGeometry(0.145, 0.042, 5, 12);
    kunaiRingGeo.rotateX(Math.PI / 2);
    kunaiRingGeo.translate(0, 0, -0.68);
    const kunaiGuardGeo = new THREE.OctahedronGeometry(0.14, 0);
    kunaiGuardGeo.scale(1.15, 0.52, 0.58);
    kunaiGuardGeo.translate(0, 0, -0.02);
    const kunaiTailGeo = new THREE.ConeGeometry(0.22, 1.44, 5);
    kunaiTailGeo.rotateX(-Math.PI / 2);
    kunaiTailGeo.translate(0, 0, -1.02);
    // Shared 3D Starlight Eclipse Arrow geometries (Petalia L3 Arco del Eclipse Estelar: dark-purple shaft + golden crescent guard + faceted amethyst-gold star arrowhead + starlight ribbon tail!)
    const starArrowShaftGeo = new THREE.CylinderGeometry(0.048, 0.044, 1.46, 6);
    starArrowShaftGeo.rotateX(Math.PI / 2);
    starArrowShaftGeo.translate(0, 0, -0.02);
    const starArrowHeadGeo = new THREE.OctahedronGeometry(0.28, 0);
    starArrowHeadGeo.scale(0.84, 0.36, 1.82);
    starArrowHeadGeo.translate(0, 0, 0.72);
    const starArrowCoreGeo = new THREE.OctahedronGeometry(0.17, 0);
    starArrowCoreGeo.scale(0.56, 0.64, 1.54);
    starArrowCoreGeo.translate(0, 0, 0.74);
    const starArrowCrescentGeo = new THREE.TorusGeometry(0.26, 0.056, 5, 14, Math.PI * 1.20);
    starArrowCrescentGeo.rotateX(Math.PI / 2);
    starArrowCrescentGeo.rotateY(-Math.PI * 0.60);
    starArrowCrescentGeo.translate(0, 0, 0.38);
    const starArrowFletchGeo = new THREE.BoxGeometry(0.46, 0.046, 0.38);
    starArrowFletchGeo.translate(0, 0, -0.66);
    const starArrowTailGeo = new THREE.ConeGeometry(0.24, 1.62, 5);
    starArrowTailGeo.rotateX(-Math.PI / 2);
    starArrowTailGeo.translate(0, 0, -1.08);
    projGeo.userData.shared = true;
    trailGeo.userData.shared = true;
    ascRingGeo.userData.shared = true;
    enemyHaloGeo.userData.shared = true;
    arrowShaftGeo.userData.shared = true;
    arrowTipGeo.userData.shared = true;
    arrowFletchGeo.userData.shared = true;
    cometHeadGeo.userData.shared = true;
    cometInnerCoreGeo.userData.shared = true;
    cometFlameInnerGeo.userData.shared = true;
    cometFlameOuterGeo.userData.shared = true;
    lanceTipGeo.userData.shared = true;
    lanceShaftGeo.userData.shared = true;
    lanceCoreGeo.userData.shared = true;
    lanceRingGeo.userData.shared = true;
    lanceRingRearGeo.userData.shared = true;
    diamondHeadGeo.userData.shared = true;
    diamondCoreGeo.userData.shared = true;
    diamondTailGeo.userData.shared = true;
    diamondFinGeo.userData.shared = true;
    boltShaftGeo.userData.shared = true;
    boltHeadGeo.userData.shared = true;
    boltHeadCoreGeo.userData.shared = true;
    boltCrescentGeo.userData.shared = true;
    boltFletchGeo.userData.shared = true;
    boltTailGeo.userData.shared = true;
    kunaiBladeGeo.userData.shared = true;
    kunaiCoreGeo.userData.shared = true;
    kunaiHandleGeo.userData.shared = true;
    kunaiRingGeo.userData.shared = true;
    kunaiGuardGeo.userData.shared = true;
    kunaiTailGeo.userData.shared = true;
    starArrowShaftGeo.userData.shared = true;
    starArrowHeadGeo.userData.shared = true;
    starArrowCoreGeo.userData.shared = true;
    starArrowCrescentGeo.userData.shared = true;
    starArrowFletchGeo.userData.shared = true;
    starArrowTailGeo.userData.shared = true;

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

        // 3D Arrow visual group (hidden for non-arrow projectiles)
        const arrowGroup = new THREE.Group();
        const arrowShaftMat = new THREE.MeshBasicMaterial({ color: 0x754251 });
        const arrowTipMat = new THREE.MeshBasicMaterial({ color: 0xf8c971 });
        const arrowFletchMat = new THREE.MeshBasicMaterial({ color: 0xec5f87 });
        const arrowShaft = addOutline(new THREE.Mesh(arrowShaftGeo, arrowShaftMat), 0.035, INK_HEX);
        const arrowTip = addOutline(new THREE.Mesh(arrowTipGeo, arrowTipMat), 0.045, INK_HEX);
        const arrowFletchH = new THREE.Mesh(arrowFletchGeo, arrowFletchMat);
        const arrowFletchV = new THREE.Mesh(arrowFletchGeo, arrowFletchMat);
        arrowFletchV.rotation.z = Math.PI / 2;
        arrowGroup.add(arrowShaft, arrowTip, arrowFletchH, arrowFletchV);
        arrowGroup.visible = false;

        // 3D Solar Comet visual group (hidden for standard projectiles — zero alloc per shot!)
        const cometGroup = new THREE.Group();
        const cometHeadMat = new THREE.MeshBasicMaterial({ color: 0xffc83d });
        const cometHead = addOutline(new THREE.Mesh(cometHeadGeo, cometHeadMat), 0.056, INK_HEX);
        const cometCore = new THREE.Mesh(
          cometInnerCoreGeo,
          new THREE.MeshBasicMaterial({ color: 0xfff6c4 })
        );
        cometCore.position.set(0, 0.14, 0.12);
        const cometFlameInner = new THREE.Mesh(
          cometFlameInnerGeo,
          new THREE.MeshBasicMaterial({
            color: 0xff9f2e,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
          })
        );
        const cometFlameOuter = new THREE.Mesh(
          cometFlameOuterGeo,
          new THREE.MeshBasicMaterial({
            color: 0xd946ef,
            transparent: true,
            opacity: 0.80,
            depthWrite: false,
          })
        );
        cometGroup.add(cometHead, cometCore, cometFlameInner, cometFlameOuter);
        cometGroup.visible = false;

        // 3D Imperial Rail-Lance visual group (Aurelius Imperial Store Skin — zero alloc per shot!)
        const lanceGroup = new THREE.Group();
        const lanceTip = addOutline(
          new THREE.Mesh(lanceTipGeo, new THREE.MeshBasicMaterial({ color: 0xffe8a3 })),
          0.046,
          INK_HEX
        );
        const lanceShaft = new THREE.Mesh(
          lanceShaftGeo,
          new THREE.MeshBasicMaterial({
            color: 0xff3855,
            transparent: true,
            opacity: 0.94,
            depthWrite: false,
          })
        );
        const lanceCore = new THREE.Mesh(
          lanceCoreGeo,
          new THREE.MeshBasicMaterial({ color: 0xfff6d1 })
        );
        const lanceRing = addOutline(
          new THREE.Mesh(lanceRingGeo, new THREE.MeshBasicMaterial({ color: 0xffe8a3 })),
          0.028,
          INK_HEX
        );
        lanceRing.position.z = 0.08;
        const lanceRingRear = new THREE.Mesh(
          lanceRingRearGeo,
          new THREE.MeshBasicMaterial({
            color: 0xff6b3d,
            transparent: true,
            opacity: 0.88,
            depthWrite: false,
          })
        );
        lanceRingRear.position.z = -0.68;
        lanceGroup.add(lanceTip, lanceShaft, lanceCore, lanceRing, lanceRingRear);
        lanceGroup.visible = false;

        // 3D Ruby Diamond Lance visual group (Aurelius P1 Porcelain & Ruby Prestige — zero alloc per shot!)
        const diamondGroup = new THREE.Group();
        const diamondHead = addOutline(
          new THREE.Mesh(diamondHeadGeo, new THREE.MeshBasicMaterial({ color: 0xff4d6d })),
          0.046,
          INK_HEX
        );
        const diamondCore = new THREE.Mesh(
          diamondCoreGeo,
          new THREE.MeshBasicMaterial({ color: 0xffeef2 })
        );
        const diamondFin = addOutline(
          new THREE.Mesh(diamondFinGeo, new THREE.MeshBasicMaterial({ color: 0xffe596 })),
          0.025,
          INK_HEX
        );
        const diamondTail = new THREE.Mesh(
          diamondTailGeo,
          new THREE.MeshBasicMaterial({
            color: 0xff8a7a,
            transparent: true,
            opacity: 0.88,
            depthWrite: false,
          })
        );
        diamondGroup.add(diamondHead, diamondCore, diamondFin, diamondTail);
        diamondGroup.visible = false;

        // 3D Black Moon Crescent Bolt visual group (Seleneira S1 Crossbow — zero alloc per shot!)
        const boltGroup = new THREE.Group();
        const boltShaft = addOutline(
          new THREE.Mesh(boltShaftGeo, new THREE.MeshBasicMaterial({ color: 0x2a1c4f })),
          0.032,
          INK_HEX
        );
        const boltHead = addOutline(
          new THREE.Mesh(boltHeadGeo, new THREE.MeshBasicMaterial({ color: 0xc084fc })),
          0.042,
          INK_HEX
        );
        const boltHeadCore = new THREE.Mesh(
          boltHeadCoreGeo,
          new THREE.MeshBasicMaterial({ color: 0xf5e9ff })
        );
        const boltCrescent = addOutline(
          new THREE.Mesh(boltCrescentGeo, new THREE.MeshBasicMaterial({ color: 0xffe38f })),
          0.024,
          INK_HEX
        );
        const boltFletch = addOutline(
          new THREE.Mesh(boltFletchGeo, new THREE.MeshBasicMaterial({ color: 0xf5c451 })),
          0.022,
          INK_HEX
        );
        const boltTail = new THREE.Mesh(
          boltTailGeo,
          new THREE.MeshBasicMaterial({
            color: 0xc084fc,
            transparent: true,
            opacity: 0.82,
            depthWrite: false,
          })
        );
        boltGroup.add(boltShaft, boltHead, boltHeadCore, boltCrescent, boltFletch, boltTail);
        boltGroup.visible = false;

        // 3D Shadow Kunai visual group (Nyxario N1 Twilight Twin Daggers — zero alloc per shot!)
        const kunaiGroup = new THREE.Group();
        const kunaiBlade = addOutline(
          new THREE.Mesh(kunaiBladeGeo, new THREE.MeshBasicMaterial({ color: 0x261540 })),
          0.036,
          INK_HEX
        );
        const kunaiCore = new THREE.Mesh(
          kunaiCoreGeo,
          new THREE.MeshBasicMaterial({ color: 0xff7bc4 })
        );
        const kunaiHandle = addOutline(
          new THREE.Mesh(kunaiHandleGeo, new THREE.MeshBasicMaterial({ color: 0x3b285c })),
          0.024,
          INK_HEX
        );
        const kunaiRing = addOutline(
          new THREE.Mesh(kunaiRingGeo, new THREE.MeshBasicMaterial({ color: 0xffe596 })),
          0.022,
          INK_HEX
        );
        const kunaiGuard = addOutline(
          new THREE.Mesh(kunaiGuardGeo, new THREE.MeshBasicMaterial({ color: 0xf5c451 })),
          0.022,
          INK_HEX
        );
        const kunaiTail = new THREE.Mesh(
          kunaiTailGeo,
          new THREE.MeshBasicMaterial({
            color: 0xec4899,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
          })
        );
        kunaiGroup.add(kunaiBlade, kunaiCore, kunaiHandle, kunaiRing, kunaiGuard, kunaiTail);
        kunaiGroup.visible = false;

        // 3D Starlight Eclipse Arrow visual group (Petalia L3 Arco del Eclipse Estelar — zero alloc per shot!)
        const starArrowGroup = new THREE.Group();
        const starArrowShaft = addOutline(
          new THREE.Mesh(starArrowShaftGeo, new THREE.MeshBasicMaterial({ color: 0x2a1448 })),
          0.030,
          INK_HEX
        );
        const starArrowHead = addOutline(
          new THREE.Mesh(starArrowHeadGeo, new THREE.MeshBasicMaterial({ color: 0xd8b4fe })),
          0.040,
          INK_HEX
        );
        const starArrowCore = new THREE.Mesh(
          starArrowCoreGeo,
          new THREE.MeshBasicMaterial({ color: 0xfff8dc })
        );
        const starArrowCrescent = addOutline(
          new THREE.Mesh(starArrowCrescentGeo, new THREE.MeshBasicMaterial({ color: 0xffe799 })),
          0.024,
          INK_HEX
        );
        const starArrowFletchH = addOutline(
          new THREE.Mesh(starArrowFletchGeo, new THREE.MeshBasicMaterial({ color: 0xf5c451 })),
          0.020,
          INK_HEX
        );
        const starArrowFletchV = new THREE.Mesh(
          starArrowFletchGeo,
          new THREE.MeshBasicMaterial({ color: 0xa855f7 })
        );
        starArrowFletchV.rotation.z = Math.PI / 2;
        const starArrowTail = new THREE.Mesh(
          starArrowTailGeo,
          new THREE.MeshBasicMaterial({
            color: 0xa855f7,
            transparent: true,
            opacity: 0.84,
            depthWrite: false,
          })
        );
        starArrowGroup.add(
          starArrowShaft,
          starArrowHead,
          starArrowCore,
          starArrowCrescent,
          starArrowFletchH,
          starArrowFletchV,
          starArrowTail
        );
        starArrowGroup.visible = false;

        g.add(core, trail, ascRing, enemyHalo, arrowGroup, cometGroup, lanceGroup, diamondGroup, boltGroup, kunaiGroup, starArrowGroup);
        g.visible = false;
        return {
          mesh: g,
          core,
          trail,
          ascRing,
          enemyHalo,
          arrowGroup,
          arrowShaftMat,
          arrowTipMat,
          arrowFletchMat,
          cometGroup,
          cometHead,
          cometFlameInner,
          cometFlameOuter,
          lanceGroup,
          lanceRing,
          lanceRingRear,
          lanceShaft,
          lanceWakeTimer: 0,
          diamondGroup,
          diamondHead,
          diamondTail,
          boltGroup,
          boltCrescent,
          boltTail,
          kunaiGroup,
          kunaiTail,
          starArrowGroup,
          starArrowCrescent,
          starArrowTail,
          ascendedFx: false,
          isArrow: false,
          skinProjStyle: null,
          onImpactFlowerSuper: null,
          flowerBurstOnHit: false,
          x: 0,
          z: 0,
          startX: 0,
          startZ: 0,
          vx: 0,
          vz: 0,
          radius: 0.25,
          life: 0,
          fromPlayer: true,
          fromClone: false,
          hitsEnemies: false,
          hitsAll: false,
          friendlyFire: false,
          shooterRef: null,
          damage: 20,
          critChance: 0.1,
          critMult: 1.8,
          pierce: 0,
          bounces: 0,
          slowDuration: 0,
          stunDuration: 0,
          knockback: 0,
          blastKnockback: 0,
          clusterKnockback: 0,
          explosiveRadius: 0,
          clusterBombs: 0,
          isRocket: false,
          isTracer: false,
          leavesEmbers: false,
          burnDuration: 0,
          frostStacks: 0,
          poisonDuration: 0,
          shockStacks: 0,
          homingTurnRate: 0,
          alchemionElem: null,
          splashRadius: 0,
          transmuteReaction: false,
          turretWrench: false,
          turretSupercharge: false,
          weaponRef: null,
          hitIds: new Set(),
          repairedTurretIds: new Set(),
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
        p.fromClone = Boolean(cfg.fromClone);
        p.hitsEnemies = Boolean(cfg.hitsEnemies);
        p.hitsAll = Boolean(cfg.hitsAll);
        p.friendlyFire = Boolean(cfg.friendlyFire);
        p.shooterRef = cfg.shooterRef || null;
        p.damage = cfg.damage ?? 20;
        p.critChance = cfg.critChance ?? 0.1;
        p.critMult = cfg.critMult ?? 1.8;
        p.pierce = cfg.pierce ?? 0;
        p.bounces = cfg.bounces ?? 0;
        p.slowDuration = cfg.slowDuration ?? 0;
        p.stunDuration = cfg.stunDuration ?? 0;
        p.knockback = cfg.knockback ?? 0;
        p.blastKnockback = cfg.blastKnockback ?? 0;
        p.clusterKnockback = cfg.clusterKnockback ?? 0;
        p.explosiveRadius = cfg.explosiveRadius ?? 0;
        p.clusterBombs = cfg.clusterBombs ?? 0;
        p.isRocket = Boolean(cfg.isRocket);
        p.isTracer = Boolean(cfg.isTracer);
        p.isArrow = Boolean(cfg.isArrow);
        p.skinProjStyle = cfg.skinProjStyle || null;
        p.onImpactFlowerSuper = cfg.onImpactFlowerSuper || null;
        p.flowerBurstOnHit = Boolean(cfg.flowerBurstOnHit);
        p.leavesEmbers = Boolean(cfg.leavesEmbers);
        p.burnDuration = cfg.burnDuration ?? 0;
        p.frostStacks = cfg.frostStacks ?? 0;
        p.poisonDuration = cfg.poisonDuration ?? 0;
        p.shockStacks = cfg.shockStacks ?? 0;
        p.homingTurnRate = cfg.homingTurnRate ?? 0;
        p.alchemionElem = cfg.alchemionElem || null;
        p.splashRadius = cfg.splashRadius ?? 0;
        p.transmuteReaction = Boolean(cfg.transmuteReaction);
        p.turretWrench = Boolean(cfg.turretWrench);
        p.turretSupercharge = Boolean(cfg.turretSupercharge);
        p.ascendedFx = Boolean(cfg.ascendedFx);
        p.weaponRef = cfg.weaponRef || null;
        p.hitIds.clear();
        p.repairedTurretIds.clear();

        const isSolarComet = p.skinProjStyle === 'solar_comet';
        const isImperialLance = p.skinProjStyle === 'imperial_lance';
        const isDiamondLance = p.skinProjStyle === 'diamond_lance';
        const isCrescentBolt = p.skinProjStyle === 'crescent_bolt';
        const isShadowKunai = p.skinProjStyle === 'shadow_kunai';
        const isStarArrow = p.skinProjStyle === 'eclipse_star_arrow';
        const isCustomSkinProj = isSolarComet || isImperialLance || isDiamondLance || isCrescentBolt || isShadowKunai || isStarArrow;
        const sc =
          (p.radius / 0.28) *
          (isStarArrow ? 1.24 : isShadowKunai ? 1.32 : isCrescentBolt ? 1.24 : isDiamondLance ? 1.22 : isImperialLance ? 1.24 : isSolarComet ? 1.18 : 1.0);
        p.mesh.scale.setScalar(sc);
        p.core.visible = !p.isArrow && !isCustomSkinProj;
        p.trail.visible = !isCustomSkinProj;
        p.arrowGroup.visible = p.isArrow && !isStarArrow;
        p.cometGroup.visible = isSolarComet;
        p.lanceGroup.visible = isImperialLance;
        p.diamondGroup.visible = isDiamondLance;
        p.boltGroup.visible = isCrescentBolt;
        p.kunaiGroup.visible = isShadowKunai;
        p.starArrowGroup.visible = isStarArrow;
        p.lanceWakeTimer = 0.04;
        if (isSolarComet) {
          p.cometHead.rotation.set(0, 0, 0);
          p.cometFlameInner.scale.set(1, 1, 1);
          p.cometFlameOuter.scale.set(1, 1, 1);
        } else if (isImperialLance) {
          p.lanceRing.rotation.set(0, 0, 0);
          p.lanceRing.scale.setScalar(1.0);
          p.lanceRingRear.rotation.set(0, 0, 0);
          p.lanceRingRear.scale.setScalar(1.0);
        } else if (isDiamondLance) {
          p.diamondHead.rotation.set(0, 0, 0);
          p.diamondTail.scale.set(1, 1, 1);
        } else if (isCrescentBolt) {
          p.boltCrescent.rotation.set(0, 0, 0);
          p.boltTail.scale.set(1, 1, 1);
        } else if (isShadowKunai) {
          p.kunaiGroup.rotation.set(0, 0, 0);
          p.kunaiTail.scale.set(1, 1, 1);
        } else if (isStarArrow) {
          p.starArrowCrescent.rotation.set(0, 0, 0);
          p.starArrowTail.scale.set(1, 1, 1);
        }
        if (p.isArrow && !isStarArrow) {
          p.arrowShaftMat.color.setHex(cfg.arrowShaftColor ?? 0x754251);
          p.arrowTipMat.color.setHex(cfg.arrowTipColor ?? cfg.color ?? 0xf8c971);
          p.arrowFletchMat.color.setHex(cfg.arrowFletchingColor ?? cfg.trailColor ?? 0xec5f87);
        }
        p.core.material.color.setHex(p.fromPlayer || p.hitsAll ? (cfg.color ?? 0xffd15c) : 0xfff0f3);
        p.trail.material.color.setHex(p.fromPlayer || p.hitsAll ? (cfg.trailColor ?? cfg.color ?? 0xffffff) : (cfg.color ?? 0xff3b54));
        const trailLen = p.isArrow ? 1.55 : p.isTracer ? 2.65 : p.isRocket ? 2.15 : p.ascendedFx ? 1.48 : 1.0;
        const trailRad = p.isArrow ? 0.62 : p.isRocket ? 1.38 : p.ascendedFx ? 1.28 : p.isTracer ? 0.85 : 1.0;
        p.trail.scale.set(trailRad, trailRad, trailLen);
        p.ascRing.visible = p.ascendedFx && !isCustomSkinProj;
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
        if (!p.mesh.parent) this.scene.add(p.mesh);
      },
      (p) => {
        p.mesh.visible = false;
        if (p.mesh.parent) this.scene.remove(p.mesh);
        p.core.visible = true;
        p.trail.visible = true;
        p.arrowGroup.visible = false;
        p.cometGroup.visible = false;
        p.lanceGroup.visible = false;
        p.diamondGroup.visible = false;
        p.boltGroup.visible = false;
        p.kunaiGroup.visible = false;
        p.starArrowGroup.visible = false;
        p.lanceWakeTimer = 0;
        p.ascRing.visible = false;
        p.enemyHalo.visible = false;
        p.ascendedFx = false;
        p.isArrow = false;
        p.skinProjStyle = null;
        p.onImpactFlowerSuper = null;
        p.flowerBurstOnHit = false;
        p.fromClone = false;
        p.hitsEnemies = false;
        p.hitsAll = false;
        p.friendlyFire = false;
        p.shooterRef = null;
        p.stunDuration = 0;
        p.knockback = 0;
        p.blastKnockback = 0;
        p.clusterKnockback = 0;
        p.explosiveRadius = 0;
        p.clusterBombs = 0;
        p.isRocket = false;
        p.isTracer = false;
        p.leavesEmbers = false;
        p.burnDuration = 0;
        p.frostStacks = 0;
        p.poisonDuration = 0;
        p.shockStacks = 0;
        p.homingTurnRate = 0;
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
        if (!pt.mesh.parent) this.scene.add(pt.mesh);
      },
      (pt) => {
        pt.mesh.visible = false;
        if (pt.mesh.parent) this.scene.remove(pt.mesh);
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
        if (!sw.mesh.parent) this.scene.add(sw.mesh);
      },
      (sw) => {
        sw.mesh.visible = false;
        if (sw.mesh.parent) this.scene.remove(sw.mesh);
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
        if (!pk.mesh.parent) this.scene.add(pk.mesh);
      },
      (pk) => {
        pk.mesh.visible = false;
        if (pk.mesh.parent) this.scene.remove(pk.mesh);
      },
      84
    );
  }

  clearAll({ keepClones = false } = {}) {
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

    for (const hz of this.hazardZones) {
      this.scene.remove(hz.mesh);
      this._disposeObject(hz.mesh);
    }
    this.hazardZones.length = 0;

    for (const pr of this.pendingRuneBlasts) {
      this.scene.remove(pr.mesh);
      this._disposeObject(pr.mesh);
    }
    this.pendingRuneBlasts.length = 0;

    for (const fr of this.flyingAlchemionRunes) {
      this.scene.remove(fr.mesh);
      this._disposeObject(fr.mesh);
      this.scene.remove(fr.marker);
      this._disposeObject(fr.marker);
    }
    this.flyingAlchemionRunes.length = 0;

    for (const ar of this.alchemionRunes) {
      ar.alive = false;
      this.scene.remove(ar.mesh);
      this._disposeObject(ar.mesh);
    }
    this.alchemionRunes.length = 0;

    for (const tr of this.trees) {
      this.scene.remove(tr.mesh);
      this._disposeObject(tr.mesh);
    }
    this.trees.length = 0;

    for (const fz of this.flowerZones) {
      this.scene.remove(fz.mesh);
      this._disposeObject(fz.mesh);
    }
    this.flowerZones.length = 0;

    for (const re of this.bossRootEruptions) {
      this.scene.remove(re.mesh);
      this._disposeObject(re.mesh);
    }
    this.bossRootEruptions.length = 0;

    for (const ef of this.bossExplodingFlowers) {
      this.scene.remove(ef.mesh);
      this._disposeObject(ef.mesh);
    }
    this.bossExplodingFlowers.length = 0;

    for (const vf of this.vfxTransient) {
      this._releaseTransient(vf);
    }
    this.vfxTransient.length = 0;

    if (!keepClones) {
      this.clearClones();
    }
    this.clearTurrets();
  }

  getActiveAlchemionRuneCount() {
    let n = this.flyingAlchemionRunes.length;
    for (const ar of this.alchemionRunes) if (ar.alive) n++;
    return n;
  }

  clearClones() {
    for (const c of this.clones) {
      c.alive = false;
      if (c.statusRig) {
        disposeStatusVfxRig(c.statusRig);
        c.statusRig = null;
      }
      this.scene.remove(c.model.root);
      this._disposeObject(c.model.root);
    }
    this.clones.length = 0;
  }

  getLivingClones() {
    return this.clones.filter((c) => c.alive);
  }

  getActiveCloneCount() {
    let count = 0;
    for (const c of this.clones) {
      if (c.alive) count += 1;
    }
    return count;
  }

  clearTurrets() {
    for (const tr of this.turrets) {
      tr.alive = false;
      this.scene.remove(tr.model.root);
      this._disposeObject(tr.model.root);
    }
    this.turrets.length = 0;
  }

  getLivingTurrets() {
    return this.turrets.filter((t) => t.alive);
  }

  getActiveTurretCount() {
    let count = 0;
    for (const t of this.turrets) {
      if (t.alive) count += 1;
    }
    return count;
  }

  spawnParticles(x, y, z, color, count = 8, speed = 5, scale = 1) {
    const activeCount = this.particlePool.active.length;
    if (activeCount >= this.maxActiveParticles) return;
    const scaledCount = this.particleScale < 0.99 ? Math.max(1, Math.round(count * this.particleScale)) : count;
    const n = Math.min(scaledCount, this.maxActiveParticles - activeCount);
    for (let i = 0; i < n; i++) {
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
    const activeCount = this.particlePool.active.length;
    if (activeCount >= this.maxActiveParticles) return;
    const n = this.particleScale < 0.5 ? 1 : this.particleScale < 0.85 ? 2 : 3;
    for (let i = 0; i < n; i++) {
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
  firePlayerWeapon(player, weapon, aimAngle, targetPos, opts = null) {
    if (!weapon) return false;

    // Base starter weapons cost 0 mana; Lv.5 forged & chest weapons cost manaCost.
    // Soul Knight-style fallback: attempting to fire without enough mana triggers a free close-range Emergency Melee Strike!
    if (weapon.manaCost > 0) {
      if (player.mana < weapon.manaCost) {
        this._performEmergencyMelee(player, aimAngle);
        return 'emergency_melee';
      }
      player.mana -= weapon.manaCost;
    }

    // Optional per-hand lateral firing origin (used by Aurelius "Furia Dual" so shots visibly emit from BOTH hands!)
    const origX = player.x;
    const origZ = player.z;
    if (opts && opts.handSide) {
      const side = opts.handSide > 0 ? 1 : -1;
      const arena = this.game.getActiveArena ? this.game.getActiveArena() : null;
      const fullOff = 0.68 * side;
      let ox = origX + Math.sin(aimAngle) * fullOff;
      let oz = origZ - Math.cos(aimAngle) * fullOff;
      if (arena && arena.checkProjectileWallHit && arena.checkProjectileWallHit(ox, oz, 0.22)) {
        const halfOff = 0.28 * side;
        ox = origX + Math.sin(aimAngle) * halfOff;
        oz = origZ - Math.cos(aimAngle) * halfOff;
        if (arena.checkProjectileWallHit(ox, oz, 0.2)) {
          ox = origX;
          oz = origZ;
        }
      }
      player.x = ox;
      player.z = oz;
    }

    try {
    const totalCrit = weapon.critChance + player.godConfig.stats.critBonus + player.getCritBonus();
    const dmgMult = player.getDamageMult();
    const scaledDmg = Math.round(weapon.damage * dmgMult);
    const bonusBounces = player.hasBlessing('ricochet_bless') ? 1 : 0;
    const ascFx = Boolean(player.ascended && weapon.isStarter);
    const wSkinId = player._resolveWeaponSkinId ? player._resolveWeaponSkinId(weapon.id) : null;
    const wSkinVfx = wSkinId ? getSkinById(WEAPON_SKINS_DATA[wSkinId]?.skinId)?.vfx || null : null;
    const effWeapon = wSkinVfx
      ? {
          ...weapon,
          weaponSkinId: wSkinId,
          color: wSkinVfx.primaryHex ?? wSkinVfx.primary,
          trailColor: wSkinVfx.trailHex ?? wSkinVfx.trail ?? wSkinVfx.secondaryHex ?? wSkinVfx.secondary,
          arrowTipColor: wSkinVfx.secondaryHex ?? wSkinVfx.secondary,
          arrowFletchingColor: wSkinVfx.primaryHex ?? wSkinVfx.primary,
        }
      : weapon;
    const playerPoisoned = (player.poisonTimer || 0) > 0;
    const muzzleX = player.x + Math.cos(aimAngle) * 0.85;
    const muzzleZ = player.z + Math.sin(aimAngle) * 0.85;

    if (this._isFirearmType(effWeapon.type)) {
      this._fireFirearmWeapon(player, effWeapon, aimAngle, totalCrit, scaledDmg, bonusBounces, ascFx, false);
    } else if (effWeapon.type === 'bow') {
      const bowCharge = Math.max(0, Math.min(1, opts?.bowCharge ?? 0));
      this._fireBowWeapon(player, effWeapon, aimAngle, totalCrit, scaledDmg, bonusBounces, ascFx, bowCharge, false);
    } else if (effWeapon.type === 'melee_cone' || effWeapon.type === 'melee_fan') {
      this._performMeleeSwing(player, effWeapon, aimAngle, totalCrit, ascFx, dmgMult, bonusBounces);
    } else if (effWeapon.type === 'lightning_strike') {
      // Aetherion Orbe del Relámpago: marks the chosen ground point & calls down a sky lightning bolt (ignoring walls!)
      this.spawnMuzzleFlash(muzzleX, muzzleZ, wSkinVfx ? wSkinVfx.primary : ascFx ? 0xffe57f : effWeapon.color);
      this.launchLightningStrike({
        targetX: targetPos.x,
        targetZ: targetPos.z,
        damage: scaledDmg,
        radius: effWeapon.blastRadius || 2.15,
        knockback: effWeapon.blastKnockback || 0.35,
        delay: effWeapon.strikeDelay || 0.22,
        chainTargets: (effWeapon.chainTargets || 0) + (effWeapon.chainTargets > 0 ? bonusBounces : 0),
        chainRadius: effWeapon.chainRadius || 6.4,
        chainDmgRatio: effWeapon.chainDmgRatio || 0.65,
        shockStacks: effWeapon.shockStacks || 1,
        color: wSkinVfx ? wSkinVfx.primary : ascFx ? 0xffe57f : effWeapon.color,
        ascendedFx: ascFx,
        critChance: totalCrit,
        critMult: effWeapon.critMult,
        weaponRef: effWeapon,
      });
      this.game.sound.playTrapWarning();
    } else if (effWeapon.type === 'parabolic_bomb') {
      const isSolarCorona = wSkinVfx?.bombStyle === 'solar_corona';
      const wPrim = wSkinVfx ? wSkinVfx.primaryHex ?? wSkinVfx.primary : null;
      const wSec = wSkinVfx ? wSkinVfx.secondaryHex ?? wSkinVfx.secondary : null;
      this.spawnMuzzleFlash(muzzleX, muzzleZ, wPrim ?? (ascFx ? 0xffe57f : effWeapon.color));
      if (isSolarCorona) {
        this.spawnParticles(muzzleX, 0.96, muzzleZ, 0xa855f7, 6, 4.4, 0.84);
      }
      this.launchParabolicBomb({
        startX: player.x,
        startZ: player.z,
        targetX: targetPos.x,
        targetZ: targetPos.z,
        damage: scaledDmg,
        radius: effWeapon.blastRadius,
        knockback: effWeapon.blastKnockback || 2.5,
        clusterKnockback: effWeapon.clusterKnockback || 1.6,
        flightTime: effWeapon.flightTime,
        color: wPrim ?? (ascFx ? 0xffa630 : effWeapon.color),
        telegraphColor: wSec ?? undefined,
        skinVfx: wSkinVfx,
        ascendedFx: ascFx,
        leavesEmbers: effWeapon.leavesEmbers || player.godId === 'vulkanox',
        emberDuration: ascFx ? 4.4 : 3.5,
        clusterBombs: effWeapon.clusterBombs || 0,
        critChance: totalCrit,
        critMult: effWeapon.critMult,
        weaponRef: effWeapon,
      });
      if (isSolarCorona) {
        this.game.sound.playSolarCoronaMortarLaunch?.(false);
      } else {
        this.game.sound.playBombLaunch();
      }
    } else if (effWeapon.type === 'beam') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, wSkinVfx ? wSkinVfx.primary : ascFx ? 0xffe57f : effWeapon.color);
      this.fireAstralBeam(player.x, player.z, aimAngle, effWeapon.range, effWeapon.beamWidth || 0.9, scaledDmg, false, effWeapon, totalCrit, ascFx, false, wSkinVfx);
      this.game.sound.playBeam();
      this.game.addShake(0.22);
    } else if (effWeapon.type === 'spread') {
      const skinProjStyle = wSkinVfx?.projectileStyle || null;
      this.spawnMuzzleFlash(muzzleX, muzzleZ, effWeapon.color);
      if (skinProjStyle === 'solar_comet') {
        this.spawnMuzzleFlash(muzzleX, muzzleZ, wSkinVfx.secondary || 0xd946ef);
      } else if (skinProjStyle === 'imperial_lance') {
        this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xffe8a3);
        this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xff3855);
      } else if (skinProjStyle === 'diamond_lance') {
        this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xffe596);
        this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xff4d6d);
      } else if (skinProjStyle === 'shadow_kunai') {
        this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xec4899);
        this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xffe596);
      }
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
          friendlyFire: playerPoisoned,
          damage: scaledDmg,
          critChance: totalCrit,
          critMult: weapon.critMult,
          pierce: weapon.pierce || 0,
          bounces: bonusBounces,
          slowDuration: weapon.slowDuration || 0,
          leavesEmbers: weapon.leavesEmbers || false,
          frostStacks: weapon.frostStacks || 0,
          poisonDuration: weapon.poisonDuration || 0,
          shockStacks: weapon.shockStacks || 0,
          turretWrench: Boolean(weapon.turretWrench),
          turretSupercharge: Boolean(weapon.turretSupercharge),
          color: effWeapon.color,
          trailColor: effWeapon.trailColor,
          ascendedFx: ascFx || Boolean(wSkinVfx),
          ascendedRingColor: wSkinVfx ? wSkinVfx.secondary : 0xffe57f,
          skinProjStyle,
          weaponRef: weapon,
        });
      }
      if (skinProjStyle === 'shadow_kunai') {
        this.game.sound.playUmbralKunai?.(ascFx);
      } else if (skinProjStyle === 'diamond_lance') {
        this.game.sound.playPorcelainRubyShot?.(ascFx);
      } else if (skinProjStyle === 'imperial_lance') {
        this.game.sound.playImperialRailShot?.(ascFx);
      } else if (skinProjStyle === 'solar_comet') {
        this.game.sound.playTwilightShot?.(ascFx);
      } else {
        this.game.sound.playBow();
      }
    } else {
      // Standard projectile or spore_bounce (with bespoke Ascended, Skin & Alchemion elemental visuals!)
      const skinProjStyle = wSkinVfx?.projectileStyle || null;
      const isSeleneiraAsc = ascFx && player.godId === 'seleneira';
      const isSylvanaAsc = ascFx && player.godId === 'sylvana';
      const isAlchVial = Boolean(weapon.alchemionElemental);
      const getAlchPal = (el) =>
        el === 'ice'
          ? { core: 0x7ef5ff, trail: 0xd9fbff }
          : el === 'poison'
          ? { core: 0x56f07a, trail: 0xc77dff }
          : el === 'thunder'
          ? { core: 0x38d9ff, trail: 0xffe57f }
          : { core: 0xff5400, trail: 0xffe066 };

      const isDualAlch =
        isAlchVial &&
        Boolean(weapon.dualStraight) &&
        (player.godId !== 'alchemion' || (player.godConfig?.stats?.runeCount || 1) >= 2);
      const primarySize = (weapon.projectileSize || 0.25) * (ascFx ? 1.18 : 1.0);
      const ALCH_ELEMS = ['fire', 'ice', 'poison', 'thunder'];

      if (isDualAlch) {
        // Crisol Filosofal +★: straight parallel twin flasks — left flask carries Shoulder Rune #1, right carries Shoulder Rune #2!
        const elemPair =
          player.godId === 'alchemion'
            ? [player.alchemionNextRune || 'fire', player.alchemionNextRune2 || 'ice']
            : [ALCH_ELEMS[Math.floor(Math.random() * 4)], ALCH_ELEMS[Math.floor(Math.random() * 4)]];
        const perpX = -Math.sin(aimAngle);
        const perpZ = Math.cos(aimAngle);
        const latOffsets = [-0.34, 0.34];
        const pal0 = getAlchPal(elemPair[0]);
        this.spawnMuzzleFlash(muzzleX, muzzleZ, ascFx ? 0xffe57f : pal0.core);

        for (let i = 0; i < 2; i++) {
          const el = elemPair[i];
          const pal = getAlchPal(el);
          const off = latOffsets[i];
          this.spawnProjectile({
            x: player.x + Math.cos(aimAngle) * 0.72 + perpX * off,
            z: player.z + Math.sin(aimAngle) * 0.72 + perpZ * off,
            vx: Math.cos(aimAngle) * weapon.speed,
            vz: Math.sin(aimAngle) * weapon.speed,
            radius: primarySize,
            life: weapon.range / weapon.speed,
            fromPlayer: true,
            friendlyFire: playerPoisoned,
            damage: scaledDmg,
            critChance: totalCrit,
            critMult: weapon.critMult,
            pierce: weapon.pierce || 0,
            bounces: (weapon.bounces || 0) + bonusBounces,
            slowDuration: weapon.slowDuration || 0,
            leavesEmbers: weapon.leavesEmbers || false,
            frostStacks: weapon.frostStacks || 0,
            poisonDuration: weapon.poisonDuration || 0,
            shockStacks: weapon.shockStacks || 0,
            alchemionElem: el,
            splashRadius: weapon.splashRadius || 1.55,
            transmuteReaction: Boolean(weapon.transmuteReaction),
            color: pal.core,
            trailColor: ascFx ? 0xffe57f : pal.trail,
            ascendedFx: ascFx,
            ascendedRingColor: 0xffe57f,
            weaponRef: weapon,
          });
        }
      } else {
        const alchElem = isAlchVial
          ? player.godId === 'alchemion'
            ? player.alchemionNextRune || 'fire'
            : ALCH_ELEMS[Math.floor(Math.random() * 4)]
          : null;
        const alchPal = getAlchPal(alchElem);
        const primaryColor = isAlchVial
          ? alchPal.core
          : wSkinVfx
          ? wSkinVfx.primary
          : isSeleneiraAsc
          ? 0x9cfcff
          : isSylvanaAsc
          ? 0xffa6d4
          : effWeapon.color;
        const primaryTrail = isAlchVial
          ? ascFx
            ? 0xffe57f
            : alchPal.trail
          : wSkinVfx
          ? wSkinVfx.trail || wSkinVfx.secondary
          : isSeleneiraAsc
          ? 0xffe57f
          : isSylvanaAsc
          ? 0xffe57f
          : effWeapon.trailColor;
        this.spawnMuzzleFlash(muzzleX, muzzleZ, wSkinVfx ? wSkinVfx.primary : ascFx ? 0xffe57f : primaryColor);
        if (skinProjStyle === 'solar_comet') {
          this.spawnMuzzleFlash(muzzleX, muzzleZ, wSkinVfx.secondary || 0xd946ef);
        } else if (skinProjStyle === 'imperial_lance') {
          this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xffe8a3);
          this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xff3855);
        } else if (skinProjStyle === 'diamond_lance') {
          this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xffe596);
          this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xff4d6d);
        } else if (skinProjStyle === 'crescent_bolt') {
          this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xc084fc);
          this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xffe38f);
        } else if (skinProjStyle === 'shadow_kunai') {
          this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xec4899);
          this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xffe596);
        }

        this.spawnProjectile({
          x: player.x + Math.cos(aimAngle) * 0.7,
          z: player.z + Math.sin(aimAngle) * 0.7,
          vx: Math.cos(aimAngle) * weapon.speed,
          vz: Math.sin(aimAngle) * weapon.speed,
          radius: primarySize,
          life: weapon.range / weapon.speed,
          fromPlayer: true,
          friendlyFire: playerPoisoned,
          damage: scaledDmg,
          critChance: totalCrit,
          critMult: weapon.critMult,
          pierce: weapon.pierce || 0,
          bounces: (weapon.bounces || 0) + bonusBounces,
          slowDuration: weapon.slowDuration || 0,
          leavesEmbers: weapon.leavesEmbers || false,
          frostStacks: weapon.frostStacks || 0,
          poisonDuration: weapon.poisonDuration || 0,
          shockStacks: weapon.shockStacks || 0,
          alchemionElem: alchElem,
          splashRadius: isAlchVial ? (weapon.splashRadius || 1.25) : 0,
          transmuteReaction: Boolean(weapon.transmuteReaction),
          color: primaryColor,
          trailColor: primaryTrail,
          ascendedFx: ascFx || Boolean(wSkinVfx),
          ascendedRingColor: wSkinVfx ? wSkinVfx.secondary : isSeleneiraAsc ? 0xffe57f : isSylvanaAsc ? 0xffe57f : 0xffe57f,
          skinProjStyle,
          weaponRef: weapon,
        });
      }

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
            radius: skinProjStyle === 'crescent_bolt' ? (ascFx ? 0.21 : 0.18) : ascFx ? 0.22 : 0.18,
            life: (weapon.range * 0.75) / weapon.speed,
            fromPlayer: true,
            friendlyFire: playerPoisoned,
            damage: Math.round(scaledDmg * 0.55),
            critChance: totalCrit,
            critMult: weapon.critMult,
            bounces: shardBounces,
            frostStacks: weapon.frostStacks || 0,
            poisonDuration: weapon.poisonDuration || 0,
            shockStacks: weapon.shockStacks || 0,
            color: skinProjStyle === 'crescent_bolt' ? 0xc084fc : ascFx ? 0xffe57f : weapon.trailColor,
            trailColor: skinProjStyle === 'crescent_bolt' ? 0xffe38f : ascFx ? 0xc59bff : weapon.color,
            ascendedFx: ascFx || skinProjStyle === 'crescent_bolt',
            ascendedRingColor: skinProjStyle === 'crescent_bolt' ? 0xffe38f : 0x9cfcff,
            skinProjStyle: skinProjStyle === 'crescent_bolt' ? 'crescent_bolt' : null,
            weaponRef: weapon,
          });
        }
      }

      if (skinProjStyle === 'shadow_kunai') this.game.sound.playUmbralKunai?.(ascFx);
      else if (skinProjStyle === 'crescent_bolt') this.game.sound.playBlackMoonBolt?.(ascFx);
      else if (skinProjStyle === 'diamond_lance') this.game.sound.playPorcelainRubyShot?.(ascFx);
      else if (skinProjStyle === 'imperial_lance') this.game.sound.playImperialRailShot?.(ascFx);
      else if (skinProjStyle === 'solar_comet') this.game.sound.playTwilightShot?.(ascFx);
      else if (weapon.type === 'spore_bounce') this.game.sound.playSpore();
      else this.game.sound.playBow();
    }

    return 'weapon';
    } finally {
      player.x = origX;
      player.z = origZ;
    }
  }

  /**
   * Free 0-Mana close-range melee strike (Soul Knight-style fallback) triggered automatically
   * whenever the player tries to fire a mana-costing weapon without enough mana.
   * Damages enemies, bosses, crates, destructible traps, and Mana/Gold structures so the run never softlocks.
   */
  _performEmergencyMelee(player, aimAngle) {
    this.game.sound.playMelee(false);
    this.game.addShake(0.06);

    if (player.emergencyNoticeTimer <= 0) {
      this.game.spawnFloatingText(player.x, 2.05, player.z, '¡Sin Maná! 👊', 'mana');
      player.emergencyNoticeTimer = 1.15;
    }

    const range = 2.45;
    const halfArc = (115 * Math.PI) / 360;
    const dmg = Math.max(12, Math.round(16 * player.getDamageMult()));
    const totalCrit = 0.08 + player.godConfig.stats.critBonus + player.getCritBonus();
    const knockback = 4.2;

    // Crisp ivory-cream close slash crescent VFX (reuses cached unit arc geometry & pooled material!)
    const arcGeo = this._getMeleeArcGeo(0.42, halfArc, 14);
    const arcMat = this._acquireMeleeArcMat(0xf7f2e4, 0.82);
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    arcMesh.scale.setScalar(range);
    arcMesh.position.set(player.x, 0.9, player.z);
    arcMesh.rotation.y = -aimAngle;
    this.scene.add(arcMesh);
    this.vfxTransient.push({ mesh: arcMesh, life: 0.13, maxLife: 0.13, type: 'arc', pooledArc: true });

    this.spawnParticles(
      player.x + Math.cos(aimAngle) * (range * 0.72),
      0.95,
      player.z + Math.sin(aimAngle) * (range * 0.72),
      0xf7f2e4,
      4,
      3.8,
      0.7
    );

    const targets = this._getAllLivingTargets();
    for (const t of targets) {
      if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, t.x, t.z, t.radius)) {
        this.damageTarget(t, dmg, totalCrit, 1.5, null, 1.0, false);
        if (!t.isBoss) {
          const ang = angleBetween(player.x, player.z, t.x, t.z);
          if (t.applyKnockback) {
            t.applyKnockback(Math.cos(ang), Math.sin(ang), knockback * 0.16, this._getArena(), this.game);
          } else {
            t.x += Math.cos(ang) * knockback * 0.16;
            t.z += Math.sin(ang) * knockback * 0.16;
            this._getArena().resolveEntityCollision(t, t.radius);
          }
        }
      }
    }

    // Poisoned Player Friendly Fire: emergency melee can hit own Shadow Clones!
    if ((player.poisonTimer || 0) > 0) {
      for (const c of this.getLivingClones()) {
        if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, c.x, c.z, c.radius)) {
          if (this.damageClone(c, 1)) {
            this.game.spawnFloatingText(c.x, 2.0, c.z, '☠️ ¡FUEGO AMIGO!', 'heal');
          }
        }
      }
    }

    for (const cr of this._getArena().crates) {
      if (!cr.alive) continue;
      if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, cr.x, cr.z, cr.radius)) {
        this.damageCrate(cr, dmg);
      }
    }

    for (const tr of this._getArena().trapManager.getDestructibleTraps()) {
      if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, tr.x, tr.z, tr.radius)) {
        this._getArena().trapManager.damageTrap(tr, dmg, this.game);
      }
    }
    this.hitAlchemionRunesInCone(player.x, player.z, aimAngle, range, halfArc, true);

    const st = this._getArena().destructibleStructure;
    if (st && st.alive && isPointInCone(player.x, player.z, aimAngle, range, halfArc, st.x, st.z, st.radius)) {
      this.damageStructure(st, dmg);
    }
  }

  _performMeleeSwing(player, weapon, aimAngle, totalCrit, ascendedFx = false, dmgMult = 1.0, bonusBounces = 0, fromClone = false) {
    const isHeavy = weapon.type === 'melee_cone';
    this.game.sound.playMelee(isHeavy);
    if (!fromClone) {
      this.game.addShake(isHeavy ? (ascendedFx ? 0.24 : 0.18) : (ascendedFx ? 0.12 : 0.08));
    }

    const halfArc = ((weapon.arcDeg || 110) * Math.PI) / 360;
    const range = weapon.range || 3.5;

    // Visual slash arc (Dual-Layer Golden Radiant Crescent when Ascended — reuses cached geometries & pooled materials!)
    if (ascendedFx) {
      const arcGroup = new THREE.Group();
      const outerColor = isHeavy ? 0xffb740 : 0x68f0c2;
      const outerGeo = this._getMeleeArcGeo(0.36, halfArc, 18);
      const outerMat = this._acquireMeleeArcMat(outerColor, 0.78);
      const outerMesh = new THREE.Mesh(outerGeo, outerMat);
      outerMesh.scale.setScalar(range * 1.06);

      const innerGeo = this._getMeleeArcGeo(0.64, halfArc * 0.92, 18);
      const innerMat = this._acquireMeleeArcMat(0xfff0a0, 0.95);
      const innerMesh = new THREE.Mesh(innerGeo, innerMat);
      innerMesh.scale.setScalar(range);
      innerMesh.position.y = 0.06;

      arcGroup.add(outerMesh, innerMesh);
      arcGroup.position.set(player.x, 0.9, player.z);
      arcGroup.rotation.y = -aimAngle;
      this.scene.add(arcGroup);
      this.vfxTransient.push({ mesh: arcGroup, life: 0.22, maxLife: 0.22, type: 'arc', pooledArc: true });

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
      const arcGeo = this._getMeleeArcGeo(0.45, halfArc, 18);
      const arcMat = this._acquireMeleeArcMat(weapon.trailColor || weapon.color, 0.78);
      const arcMesh = new THREE.Mesh(arcGeo, arcMat);
      arcMesh.scale.setScalar(range);
      arcMesh.position.set(player.x, 0.9, player.z);
      arcMesh.rotation.y = -aimAngle;
      this.scene.add(arcMesh);
      this.vfxTransient.push({ mesh: arcMesh, life: 0.16, maxLife: 0.16, type: 'arc', pooledArc: true });
    }

    const baseMeleeDmg = Math.max(1, Math.round(weapon.damage * dmgMult));
    const playerPoisoned = !fromClone && (this.game.player?.poisonTimer || 0) > 0;

    // Hit enemies & boss inside cone
    const targets = this._getAllLivingTargets();
    for (const t of targets) {
      if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, t.x, t.z, t.radius)) {
        const dmg = weapon.type === 'melee_fan' ? baseMeleeDmg * (weapon.pellets === 3 ? 1.15 : 1.0) : baseMeleeDmg;
        this.damageTarget(t, dmg, totalCrit, weapon.critMult, weapon, 1.0, fromClone);
        if (weapon.stunDuration && t.applyStun) t.applyStun(weapon.stunDuration);
        if (weapon.slowDuration && t.applySlow) t.applySlow(weapon.slowDuration);
        if (weapon.leavesEmbers && t.applyBurn) t.applyBurn(3.5, this.game);
        if (weapon.frostStacks && t.applyFrost) t.applyFrost(weapon.frostStacks, {}, this.game);
        if (weapon.poisonDuration && t.applyPoison) t.applyPoison(weapon.poisonDuration, this.game);
        if (weapon.shockStacks && t.applyShock) t.applyShock(weapon.shockStacks, {}, this.game);
        if (weapon.knockback && !t.isBoss) {
          const ang = angleBetween(player.x, player.z, t.x, t.z);
          const distKb = weapon.knockback * 0.18 * (fromClone ? 0.65 : 1.0);
          if (t.applyKnockback) {
            t.applyKnockback(Math.cos(ang), Math.sin(ang), distKb, this._getArena(), this.game);
          } else {
            t.x += Math.cos(ang) * distKb;
            t.z += Math.sin(ang) * distKb;
            this._getArena().resolveEntityCollision(t, t.radius);
          }
        }
      }
    }

    // Poisoned Player Friendly Fire against own Shadow Clones inside melee arc!
    if (playerPoisoned) {
      for (const c of this.getLivingClones()) {
        if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, c.x, c.z, c.radius)) {
          if (this.damageClone(c, 1)) {
            this.game.spawnFloatingText(c.x, 2.0, c.z, '☠️ ¡FUEGO AMIGO!', 'heal');
          }
          if (weapon.leavesEmbers && c.applyBurn) c.applyBurn(3.5, this.game);
          if (weapon.frostStacks && c.applyFrost) c.applyFrost(weapon.frostStacks, {}, this.game);
          if (weapon.poisonDuration && c.applyPoison) c.applyPoison(weapon.poisonDuration, this.game);
          if (weapon.shockStacks && c.applyShock) c.applyShock(weapon.shockStacks, {}, this.game);
        }
      }
    }

    // Hit crates inside cone
    for (const cr of this._getArena().crates) {
      if (!cr.alive) continue;
      if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, cr.x, cr.z, cr.radius)) {
        this.damageCrate(cr, baseMeleeDmg);
      }
    }

    // Hit destructible traps inside cone
    for (const tr of this._getArena().trapManager.getDestructibleTraps()) {
      if (isPointInCone(player.x, player.z, aimAngle, range, halfArc, tr.x, tr.z, tr.radius)) {
        this._getArena().trapManager.damageTrap(tr, baseMeleeDmg, this.game);
      }
    }
    this.hitAlchemionRunesInCone(player.x, player.z, aimAngle, range, halfArc, !fromClone);

    // Hit destructible Mana Crystal / Gold Statue structure inside cone
    const st = this._getArena().destructibleStructure;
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
        fromClone,
        friendlyFire: playerPoisoned,
        damage: Math.max(1, Math.round(baseMeleeDmg * 0.72)),
        critChance: totalCrit,
        critMult: weapon.critMult,
        pierce: 4,
        bounces: bonusBounces,
        shockStacks: weapon.shockStacks || 0,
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
          fromClone,
          friendlyFire: playerPoisoned,
          damage: Math.max(1, Math.round(baseMeleeDmg * 0.75)),
          critChance: totalCrit,
          critMult: weapon.critMult,
          pierce: 1,
          bounces: bonusBounces,
          slowDuration: weapon.slowDuration || 0,
          frostStacks: weapon.frostStacks || 0,
          shockStacks: weapon.shockStacks || 0,
          color: ascendedFx ? 0xffe57f : weapon.color,
          trailColor: ascendedFx ? 0x72ffd0 : weapon.trailColor,
          ascendedFx,
          ascendedRingColor: 0x72ffd0,
          weaponRef: weapon,
        });
      }
    }
  }

  fireAstralBeam(ox, oz, angle, length, width, damage, guaranteedFirstCrit = false, weaponRef = null, critChance = 0.28, ascendedFx = false, fromClone = false, skinVfx = null) {
    // Raymarch against solid walls so beam stops cleanly at walls
    let finalLen = length;
    const steps = Math.ceil(length / 0.5);
    for (let i = 1; i <= steps; i++) {
      const d = (i / steps) * length;
      const px = ox + Math.cos(angle) * d;
      const pz = oz + Math.sin(angle) * d;
      if (this._getArena().projectileHitsWall(px, pz, 0.2)) {
        finalLen = d;
        break;
      }
    }

    const endX = ox + Math.cos(angle) * finalLen;
    const endZ = oz + Math.sin(angle) * finalLen;

    // Beam visual (Bespoke Black Moon Beam for Seleneira S1, Tri-Layer Eclipse Beam, or Tri-Layer Gilded Empress Beam)
    const unitBeamGeo = this._getUnitBeamGeo();
    const isBlackMoonBeam = skinVfx?.beamStyle === 'black_moon';
    if (isBlackMoonBeam) {
      // ==================== SELENEIRA S1: IMPOSING 3D "CONVERGENCIA DE LA LUNA NEGRA" RAILBEAM ====================
      const beamGroup = new THREE.Group();

      // 1) Volumetric Crossed Scrolling High-Contrast Celestial Plasma Beam (NO boxy outer rectangle — feathered texture edges!)
      const beamCoreTex = getBlackMoonBeamCoreTexture().clone();
      beamCoreTex.needsUpdate = true;
      beamCoreTex.wrapS = THREE.RepeatWrapping;
      beamCoreTex.wrapT = THREE.ClampToEdgeWrapping;
      beamCoreTex.repeat.set(Math.max(1.8, finalLen / 4.0), 1);

      const coreBandGroup = new THREE.Group();
      const coreMatH = new THREE.MeshBasicMaterial({
        map: beamCoreTex,
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      coreMatH.userData.baseOpacity = 0.98;
      const coreMeshH = new THREE.Mesh(unitBeamGeo, coreMatH);
      coreMeshH.scale.set(finalLen, 1, width * 1.95);
      coreMeshH.position.y = 0.0;

      // Crossed Vertical Beam Plane for rich 3D volume from angled isometric camera!
      const coreMatV = new THREE.MeshBasicMaterial({
        map: beamCoreTex,
        transparent: true,
        opacity: 0.90,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      coreMatV.userData.baseOpacity = 0.90;
      const vertBeamGeo = cachedGeometry('s1_unit_beam_vert', () => {
        const g = new THREE.PlaneGeometry(1, 1);
        g.translate(0.5, 0, 0);
        return g;
      });
      const coreMeshV = new THREE.Mesh(vertBeamGeo, coreMatV);
      coreMeshV.scale.set(finalLen, width * 1.24, 1);
      coreMeshV.position.y = 0.0;

      coreBandGroup.add(coreMeshH, coreMeshV);
      beamGroup.add(coreBandGroup);

      // 2) Twin 3D Spiraling Double-Helix Astral Energy Strands (Lunar Gold + Royal Amethyst, cleanly above floor!)
      const helixGroup = new THREE.Group();
      const hSegs = Math.max(20, Math.min(52, Math.round(finalLen * 2.5)));
      const turns = Math.max(2.4, finalLen / 3.0);
      const hRad = 0.44;
      for (let s = 0; s < 2; s++) {
        const pts = [];
        for (let k = 0; k <= hSegs; k++) {
          const u = k / hSegs;
          const th = u * Math.PI * 2 * turns + s * Math.PI;
          const env = Math.sin(Math.min(1, u * 6) * (Math.PI / 2)) * (1.0 - Math.max(0, (u - 0.92) / 0.08) * 0.65);
          pts.push(new THREE.Vector3(u * finalLen, Math.sin(th) * hRad * env, Math.cos(th) * hRad * env));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = new THREE.TubeGeometry(curve, hSegs, s === 0 ? 0.084 : 0.074, 6, false);
        const tubeMat = new THREE.MeshBasicMaterial({
          color: s === 0 ? 0xffe38f : 0xc084fc,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        });
        tubeMat.userData.baseOpacity = 0.96;
        helixGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
      }
      beamGroup.add(helixGroup);

      // 3) Celestial Astrolabe Muzzle Firing Gate (100% transparent fade-safe, sized cleanly above floor!)
      const muzzleGate = new THREE.Group();
      muzzleGate.position.set(0.95, 0.0, 0);
      const mMandalaMat = new THREE.MeshBasicMaterial({
        map: getBlackMoonMandalaTexture(true),
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mMandalaMat.userData.baseOpacity = 0.96;
      const mMandala = new THREE.Mesh(
        cachedGeometry('s1_muzzle_mandala_v2', () => new THREE.PlaneGeometry(1.92, 1.92)),
        mMandalaMat
      );
      mMandala.rotation.y = Math.PI / 2;

      const mRingDarkMat = new THREE.MeshBasicMaterial({ color: 0x1a0734, transparent: true, opacity: 0.85, depthWrite: false });
      mRingDarkMat.userData.baseOpacity = 0.85;
      const mRingOuterMat = new THREE.MeshBasicMaterial({ color: 0xffe38f, transparent: true, opacity: 0.98, depthWrite: false });
      mRingOuterMat.userData.baseOpacity = 0.98;
      const mRingOuterBack = new THREE.Mesh(
        cachedGeometry('s1_muzzle_ring_out_bg', () => new THREE.TorusGeometry(0.84, 0.088, 8, 28)),
        mRingDarkMat
      );
      mRingOuterBack.rotation.y = Math.PI / 2;
      const mRingOuter = new THREE.Mesh(
        cachedGeometry('s1_muzzle_ring_out_v2', () => new THREE.TorusGeometry(0.84, 0.058, 8, 28)),
        mRingOuterMat
      );
      mRingOuter.rotation.y = Math.PI / 2;

      const mRingInnerMat = new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.96, depthWrite: false });
      mRingInnerMat.userData.baseOpacity = 0.96;
      const mRingInner = new THREE.Mesh(
        cachedGeometry('s1_muzzle_ring_in_v2', () => new THREE.TorusGeometry(0.56, 0.048, 8, 24)),
        mRingInnerMat
      );
      mRingInner.rotation.y = Math.PI / 2;

      // 4 Sculpted Golden-Amethyst Focus Spikes framing the muzzle gate crosswise (all transparent, zero black ghosts!)
      const mBladeGeo = cachedGeometry('s1_muzzle_blade_v2', () => new THREE.ConeGeometry(0.11, 0.48, 4));
      for (let b = 0; b < 4; b++) {
        const ba = (b / 4) * Math.PI * 2 + Math.PI / 4;
        const bm = new THREE.MeshBasicMaterial({
          color: b % 2 === 0 ? 0xffe38f : 0xd8b4fe,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        });
        bm.userData.baseOpacity = 0.96;
        const blade = new THREE.Mesh(mBladeGeo, bm);
        blade.position.set(0.05, Math.cos(ba) * 0.94, Math.sin(ba) * 0.94);
        blade.rotation.x = ba + Math.PI;
        muzzleGate.add(blade);
      }
      muzzleGate.add(mMandala, mRingOuterBack, mRingOuter, mRingInner);
      beamGroup.add(muzzleGate);

      // 4) Forward-Surging Phased Lunar Accelerator Rings (100% above floor, dual-layer transparent contrast!)
      const beamRings = [];
      const ringCount = Math.max(4, Math.min(8, Math.floor(finalLen / 2.4)));
      const ringBackGeo = cachedGeometry('s1_beam_ring_bg_v2', () => new THREE.TorusGeometry(0.62, 0.082, 8, 24));
      const ringGeo = cachedGeometry('s1_beam_ring_v3', () => new THREE.TorusGeometry(0.62, 0.052, 8, 24));
      for (let r = 0; r < ringCount; r++) {
        const frac = (r + 0.45) / ringCount;
        const isGold = r % 2 === 0;
        const rGrp = new THREE.Group();
        const rBgMat = new THREE.MeshBasicMaterial({ color: 0x1c0836, transparent: true, opacity: 0.80, depthWrite: false });
        rBgMat.userData.baseOpacity = 0.80;
        const rMat = new THREE.MeshBasicMaterial({
          color: isGold ? 0xffe38f : 0xc084fc,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        });
        rMat.userData.baseOpacity = 0.96;
        const rBg = new THREE.Mesh(ringBackGeo, rBgMat);
        rBg.rotation.y = Math.PI / 2;
        const rMain = new THREE.Mesh(ringGeo, rMat);
        rMain.rotation.y = Math.PI / 2;
        rGrp.add(rBg, rMain);
        const startX = Math.max(1.8, finalLen * frac);
        rGrp.position.set(startX, 0.0, 0);
        const rSc = 0.82 + Math.sin(frac * Math.PI) * 0.24;
        rGrp.scale.setScalar(rSc);
        beamGroup.add(rGrp);
        beamRings.push({ mesh: rGrp, startX, baseScale: rSc, speed: 3.4 + (r % 3) * 0.9 });
      }

      // 5) Erupting Faceted Amethyst & Lunar-Gold 3D Crystal Shards bursting outward along the beam (transparent fade-safe!)
      const beamShards = [];
      const bShardGeo = cachedGeometry('s1_beam_shard', () => new THREE.OctahedronGeometry(0.18, 0));
      const shardCount = Math.max(6, Math.min(12, Math.floor(finalLen / 1.7)));
      for (let k = 0; k < shardCount; k++) {
        const frac = (k + 0.5) / shardCount;
        const side = k % 2 === 0 ? 1 : -1;
        const isGold = k % 3 === 0;
        const shGrp = new THREE.Group();
        const smOuter = new THREE.MeshBasicMaterial({
          color: isGold ? 0xffe38f : 0xd8b4fe,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        });
        smOuter.userData.baseOpacity = 0.96;
        const smCore = new THREE.MeshBasicMaterial({
          color: isGold ? 0xffffff : 0x9333ea,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
        });
        smCore.userData.baseOpacity = 0.92;
        const shOut = new THREE.Mesh(bShardGeo, smOuter);
        shOut.scale.set(0.68, 1.55, 0.68);
        const shIn = new THREE.Mesh(bShardGeo, smCore);
        shIn.scale.set(0.42, 1.15, 0.42);
        shGrp.add(shOut, shIn);
        const bx = Math.max(1.5, finalLen * frac);
        const bz = side * (width * 0.54 + 0.24);
        shGrp.position.set(bx, 0.04 + (k % 3) * 0.14, bz);
        shGrp.rotation.z = -0.45;
        beamGroup.add(shGrp);
        beamShards.push({ mesh: shGrp, startZ: bz, dirZ: side, startY: shGrp.position.y });
      }

      // 6) Cataclysmic Black Moon Singularity Impact Detonation Crown at beam terminus (transparent fade-safe!)
      const impactCrown = new THREE.Group();
      impactCrown.position.set(finalLen, 0.0, 0);
      const voidSphereMat = new THREE.MeshBasicMaterial({ color: 0x070212, transparent: true, opacity: 0.98, depthWrite: false });
      voidSphereMat.userData.baseOpacity = 0.98;
      const voidSphere = new THREE.Mesh(
        cachedGeometry('s1_impact_blackmoon', () => new THREE.IcosahedronGeometry(0.56, 1)),
        voidSphereMat
      );
      const voidAuraMat = new THREE.MeshBasicMaterial({
        color: 0xffe38f,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      voidAuraMat.userData.baseOpacity = 0.72;
      const voidAura = new THREE.Mesh(
        cachedGeometry('s1_impact_blackmoon_aura', () => new THREE.IcosahedronGeometry(0.68, 1)),
        voidAuraMat
      );
      const impRingGMat = new THREE.MeshBasicMaterial({ color: 0xffe38f, transparent: true, opacity: 0.96, depthWrite: false });
      impRingGMat.userData.baseOpacity = 0.96;
      const impRingG = new THREE.Mesh(
        cachedGeometry('s1_impact_ringG', () => new THREE.TorusGeometry(0.84, 0.072, 8, 28)),
        impRingGMat
      );
      impRingG.rotation.x = Math.PI * 0.35;
      const impRingVMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.94, depthWrite: false });
      impRingVMat.userData.baseOpacity = 0.94;
      const impRingV = new THREE.Mesh(
        cachedGeometry('s1_impact_ringV', () => new THREE.TorusGeometry(1.02, 0.058, 8, 28)),
        impRingVMat
      );
      impRingV.rotation.x = -Math.PI * 0.35;
      impRingV.rotation.y = 0.65;
      impactCrown.add(voidSphere, voidAura, impRingG, impRingV);

      // 6 Erupting Faceted Amethyst & Gold Impact Spikes bursting out of the Black Moon singularity!
      const impSpikeGeo = cachedGeometry('s1_impact_spike', () => new THREE.ConeGeometry(0.16, 1.28, 4));
      for (let sp = 0; sp < 6; sp++) {
        const sa = (sp / 6) * Math.PI * 2;
        const sm = new THREE.MeshBasicMaterial({
          color: sp % 2 === 0 ? 0xd8b4fe : 0xffe38f,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        });
        sm.userData.baseOpacity = 0.95;
        const spike = new THREE.Mesh(impSpikeGeo, sm);
        spike.position.set(Math.cos(sa) * 0.80, Math.sin(sa) * 0.56, Math.sin(sa) * 0.80);
        spike.rotation.z = sa - Math.PI / 2;
        spike.rotation.y = sa * 0.5;
        impactCrown.add(spike);
      }
      beamGroup.add(impactCrown);

      beamGroup.position.set(ox, 1.04, oz);
      beamGroup.rotation.y = -angle;
      this.scene.add(beamGroup);
      this.vfxTransient.push({
        mesh: beamGroup,
        life: 1.18,
        maxLife: 1.18,
        type: 'black_moon_beam',
        baseScaleZ: 1,
        beamTex: beamCoreTex,
        coreBandGroup,
        helixGroup,
        muzzleGate,
        mRingOuter,
        mRingInner,
        beamRings,
        beamShards,
        impactCrown,
        finalLen,
      });

      // 7) Grand Expanding 7-Phase Lunar Ritual Floor Seal beneath Seleneira + Lingering Astral Rift Floor Scar!
      const scorchRoot = new THREE.Group();
      scorchRoot.position.set(ox, 0.082, oz);
      scorchRoot.rotation.y = -angle;

      const scorchMat = new THREE.MeshBasicMaterial({
        map: getBlackMoonScorchTrailTexture(),
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      scorchMat.userData.baseOpacity = 0.94;
      const scorchPlane = new THREE.Mesh(unitBeamGeo, scorchMat);
      scorchPlane.scale.set(finalLen, 1, width * 2.15);
      scorchRoot.add(scorchPlane);

      const sealMat = new THREE.MeshBasicMaterial({
        map: getBlackMoonMandalaTexture(true),
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      sealMat.userData.baseOpacity = 0.96;
      const originSeal = new THREE.Mesh(
        cachedGeometry('s1_beam_floor_seal_v2', () => new THREE.PlaneGeometry(5.1, 5.1)),
        sealMat
      );
      originSeal.rotation.x = -Math.PI / 2;
      originSeal.position.y = 0.012;
      scorchRoot.add(originSeal);

      const impactSealMat = new THREE.MeshBasicMaterial({
        map: getBlackMoonMandalaTexture(true),
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      impactSealMat.userData.baseOpacity = 0.94;
      const impactSeal = new THREE.Mesh(
        cachedGeometry('s1_beam_impact_seal', () => new THREE.PlaneGeometry(4.0, 4.0)),
        impactSealMat
      );
      impactSeal.rotation.x = -Math.PI / 2;
      impactSeal.position.set(finalLen, 0.014, 0);
      scorchRoot.add(impactSeal);

      this.scene.add(scorchRoot);
      this.vfxTransient.push({
        mesh: scorchRoot,
        life: 1.85,
        maxLife: 1.85,
        type: 'black_moon_scorch',
        originSeal,
        impactSeal,
        ox,
        oz,
        angle,
        finalLen,
      });

      this.spawnShockwave(ox, oz, 3.2, 0xa855f7, 0.36);
      this.spawnShockwave(ox, oz, 2.2, 0xffe38f, 0.28);
      this.spawnShockwave(endX, endZ, 3.0, 0x9333ea, 0.38);
      this.spawnShockwave(endX, endZ, 2.0, 0xffe38f, 0.30);
      for (const frac of [0.14, 0.32, 0.50, 0.68, 0.86, 0.98]) {
        const bx = ox + Math.cos(angle) * (finalLen * frac);
        const bz = oz + Math.sin(angle) * (finalLen * frac);
        this.spawnParticles(bx, 1.0, bz, 0xc084fc, 5, 5.8, 1.05);
        this.spawnParticles(bx, 1.05, bz, 0xffe38f, 4, 5.2, 0.98);
      }
    } else if (ascendedFx || skinVfx) {
      const beamGroup = new THREE.Group();
      const makeBand = (bandW, col, op, yOff) => {
        const m = new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: op,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        m.userData.baseOpacity = op;
        const bMesh = new THREE.Mesh(unitBeamGeo, m);
        bMesh.scale.set(finalLen, 1, bandW);
        bMesh.position.y = yOff;
        return bMesh;
      };
      const outerCol = skinVfx ? skinVfx.primary : 0xc48cff;
      const midCol = skinVfx ? skinVfx.secondary : 0xffe27a;
      const coreCol = skinVfx ? (ascendedFx ? 0xfff0b3 : 0x160e2e) : 0xe8ffff;
      beamGroup.add(
        makeBand(width * 1.32, outerCol, 0.56, 0.0),
        makeBand(width * 0.84, midCol, 0.90, 0.03),
        makeBand(width * 0.36, coreCol, 0.98, 0.06)
      );
      beamGroup.position.set(ox, 0.95, oz);
      beamGroup.rotation.y = -angle;
      this.scene.add(beamGroup);
      this.vfxTransient.push({ mesh: beamGroup, life: 0.38, maxLife: 0.38, type: 'beam', baseScaleZ: 1 });

      this.spawnShockwave(ox, oz, 2.3, midCol, 0.26);
      for (const frac of [0.25, 0.55, 0.85]) {
        const bx = ox + Math.cos(angle) * (finalLen * frac);
        const bz = oz + Math.sin(angle) * (finalLen * frac);
        this.spawnParticles(bx, 1.0, bz, midCol, 4, 4.5, 1.0);
      }
    } else {
      const beamMat = new THREE.MeshBasicMaterial({
        color: weaponRef ? weaponRef.color : 0x62efff,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      beamMat.userData.baseOpacity = 0.92;
      const mesh = new THREE.Mesh(unitBeamGeo, beamMat);
      mesh.scale.set(finalLen, 1, width);
      mesh.position.set(ox, 0.95, oz);
      mesh.rotation.y = -angle;
      this.scene.add(mesh);
      this.vfxTransient.push({ mesh, life: 0.28, maxLife: 0.28, type: 'beam', baseScaleZ: width });
    }

    let firstHit = true;
    for (const t of this._getAllLivingTargets()) {
      const d2 = pointToSegmentDistSq(t.x, t.z, ox, oz, endX, endZ);
      const hitRad = width * 0.55 + t.radius;
      if (d2 <= hitRad * hitRad) {
        const effCrit = guaranteedFirstCrit && firstHit ? 1.0 : critChance;
        firstHit = false;
        this.damageTarget(t, damage, effCrit, 2.05, weaponRef, 1.0, fromClone);
        if (weaponRef?.slowDuration && t.applySlow) t.applySlow(weaponRef.slowDuration);
        if (weaponRef?.stunDuration && t.applyStun) t.applyStun(weaponRef.stunDuration);
        if (weaponRef?.leavesEmbers && t.applyBurn) t.applyBurn(3.5, this.game);
        if (weaponRef?.frostStacks && t.applyFrost) t.applyFrost(weaponRef.frostStacks, {}, this.game);
        if (weaponRef?.poisonDuration && t.applyPoison) t.applyPoison(weaponRef.poisonDuration, this.game);
        if (weaponRef?.shockStacks && t.applyShock) t.applyShock(weaponRef.shockStacks, {}, this.game);
        if (isBlackMoonBeam) {
          this.spawnParticles(t.x, 1.05, t.z, 0xc084fc, 12, 6.0);
          this.spawnParticles(t.x, 1.05, t.z, 0xffe38f, 8, 5.4);
          this.spawnShockwave(t.x, t.z, 2.1, 0xc084fc, 0.26);
        } else {
          this.spawnParticles(t.x, 1.0, t.z, ascendedFx ? 0xffe57f : 0x8ef7ff, ascendedFx ? 14 : 10, 5.5);
          if (ascendedFx) {
            this.spawnShockwave(t.x, t.z, 1.7, 0x9cfcff, 0.22);
          }
        }
      }
    }

    // Poisoned Player Friendly Fire against own Shadow Clones along beam!
    if (!fromClone && (this.game.player?.poisonTimer || 0) > 0) {
      for (const c of this.getLivingClones()) {
        const d2 = pointToSegmentDistSq(c.x, c.z, ox, oz, endX, endZ);
        if (d2 <= (width * 0.55 + c.radius) ** 2) {
          if (this.damageClone(c, 1)) {
            this.game.spawnFloatingText(c.x, 2.0, c.z, '☠️ ¡FUEGO AMIGO!', 'heal');
          }
          if (weaponRef?.frostStacks && c.applyFrost) c.applyFrost(weaponRef.frostStacks, {}, this.game);
          if (weaponRef?.shockStacks && c.applyShock) c.applyShock(weaponRef.shockStacks, {}, this.game);
        }
      }
    }

    for (const cr of this._getArena().crates) {
      if (!cr.alive) continue;
      const d2 = pointToSegmentDistSq(cr.x, cr.z, ox, oz, endX, endZ);
      if (d2 <= (width * 0.5 + cr.radius) ** 2) {
        this.damageCrate(cr, damage);
      }
    }

    for (const tr of this._getArena().trapManager.getDestructibleTraps()) {
      const d2 = pointToSegmentDistSq(tr.x, tr.z, ox, oz, endX, endZ);
      if (d2 <= (width * 0.5 + tr.radius) ** 2) {
        this._getArena().trapManager.damageTrap(tr, damage, this.game);
      }
    }
    this.hitAlchemionRunesOnSegment(ox, oz, endX, endZ, width * 0.5, !fromClone);

    const beamSt = this._getArena().destructibleStructure;
    if (beamSt && beamSt.alive) {
      const d2 = pointToSegmentDistSq(beamSt.x, beamSt.z, ox, oz, endX, endZ);
      if (d2 <= (width * 0.5 + beamSt.radius) ** 2) {
        this.damageStructure(beamSt, damage);
      }
    }
  }

  /**
   * Dedicated Bow Weapon Handler (Option A — Charge & Release):
   * - Quick tap (bowCharge < 0.45): fires 1 agile arrow.
   * - Held charged shot (bowCharge >= 0.45, full at >= 0.72): boosted damage, speed, crit, pierce & status effects;
   *   multi-arrow bows (Petalia's Petal Bow, Petal Storm Bow, Celestial Flower Bow) launch 1 LARGE main arrow + 2 smaller side arrows!
   */
  _fireBowWeapon(shooter, weapon, aimAngle, totalCrit, scaledDmg, bonusBounces, ascFx = false, bowCharge = 0, fromClone = false) {
    const ch = Math.max(0, Math.min(1, bowCharge));
    const isCharged = ch >= 0.70;
    const muzzleX = shooter.x + Math.cos(aimAngle) * 0.85;
    const muzzleZ = shooter.z + Math.sin(aimAngle) * 0.85;
    const playerPoisoned = !fromClone && (this.game.player?.poisonTimer || 0) > 0;

    const dmgScale = isCharged
      ? (weapon.chargeDamageMult || 1.9)
      : 0.88 + ch * ((weapon.chargeDamageMult || 1.9) - 0.88);
    const spdScale = isCharged
      ? (weapon.chargeSpeedMult || 1.4)
      : 0.96 + ch * ((weapon.chargeSpeedMult || 1.4) - 0.96);
    const mainDmg = Math.max(1, Math.round(scaledDmg * dmgScale));
    const mainSpd = (weapon.speed || 25) * spdScale;
    const effCrit = totalCrit + (weapon.chargeCritBonus || 0.20) * ch;
    const effPierce = (weapon.pierce || 0) + (isCharged ? (weapon.chargePierceBonus || 1) : 0);
    const slowDur = (weapon.slowDuration || 0) + (isCharged ? (weapon.chargedSlowDuration || 0) : 0);
    const poisonDur = (weapon.poisonDuration || 0) + (isCharged ? (weapon.chargedPoisonDuration || 0) : 0);

    const isEclipseBow = weapon.weaponSkinId === 'wskin_petalia_eclipse';
    const flashCol = isEclipseBow
      ? isCharged
        ? 0xffe799
        : 0xa855f7
      : isCharged
      ? weapon.arrowTipColor || 0xf8c971
      : weapon.color || 0xff70a6;
    this.spawnMuzzleFlash(muzzleX, muzzleZ, ascFx ? 0xffe485 : flashCol);
    if (isEclipseBow) {
      this.spawnParticles(muzzleX, 0.98, muzzleZ, 0xffe799, isCharged ? 8 : 4, 4.4, 0.82);
      this.spawnParticles(muzzleX, 0.98, muzzleZ, 0xa855f7, isCharged ? 6 : 3, 3.8, 0.74);
    }

    const baseArrowSize = (weapon.projectileSize || 0.26) * (isCharged ? 1.24 : 0.96);
    const multiCount = isCharged && (weapon.chargedMultiArrows || 1) >= 3 ? weapon.chargedMultiArrows : 1;

    // 1) Main central arrow (larger & piercing when charged!)
    this.spawnProjectile({
      x: shooter.x + Math.cos(aimAngle) * 0.76,
      z: shooter.z + Math.sin(aimAngle) * 0.76,
      vx: Math.cos(aimAngle) * mainSpd,
      vz: Math.sin(aimAngle) * mainSpd,
      radius: baseArrowSize,
      life: ((weapon.range || 18) * (isCharged ? 1.15 : 0.95)) / mainSpd,
      fromPlayer: true,
      fromClone,
      friendlyFire: playerPoisoned,
      damage: mainDmg,
      critChance: effCrit,
      critMult: weapon.critMult || 2.0,
      pierce: effPierce,
      bounces: (weapon.bounces || 0) + bonusBounces,
      slowDuration: slowDur,
      poisonDuration: poisonDur,
      isArrow: true,
      skinProjStyle: isEclipseBow ? 'eclipse_star_arrow' : null,
      flowerBurstOnHit: Boolean(isCharged && weapon.chargedFlowerBurst),
      arrowShaftColor: weapon.arrowShaftColor ?? 0x754251,
      arrowTipColor: isCharged ? (ascFx ? 0xffe485 : weapon.arrowTipColor ?? 0xf8c971) : (weapon.arrowTipColor ?? 0xf8c971),
      arrowFletchingColor: weapon.arrowFletchingColor ?? 0xec5f87,
      color: weapon.color || 0xe83f55,
      trailColor: isCharged ? (weapon.arrowTipColor || 0xf8c971) : (weapon.trailColor || 0xff8fab),
      ascendedFx: ascFx && isCharged,
      ascendedRingColor: isEclipseBow ? 0xffe799 : 0xffe485,
      weaponRef: weapon,
    });

    // 2) Secondary side arrows when fully charged on multi-arrow bows (1 large central + 2 smaller side arrows!)
    if (multiCount >= 3) {
      const spreadRad = ((weapon.chargedSpreadDeg || 14) * Math.PI) / 180;
      const sideAngles = [aimAngle - spreadRad, aimAngle + spreadRad];
      const sideDmg = Math.max(1, Math.round(mainDmg * 0.58));
      const sideSpd = mainSpd * 0.92;
      for (const ang of sideAngles) {
        this.spawnProjectile({
          x: shooter.x + Math.cos(ang) * 0.68,
          z: shooter.z + Math.sin(ang) * 0.68,
          vx: Math.cos(ang) * sideSpd,
          vz: Math.sin(ang) * sideSpd,
          radius: baseArrowSize * 0.72,
          life: ((weapon.range || 18) * 0.92) / sideSpd,
          fromPlayer: true,
          fromClone,
          friendlyFire: playerPoisoned,
          damage: sideDmg,
          critChance: effCrit,
          critMult: weapon.critMult || 2.0,
          pierce: Math.max(0, effPierce - 1),
          bounces: bonusBounces,
          slowDuration: slowDur * 0.75,
          poisonDuration: poisonDur * 0.75,
          homingTurnRate: weapon.chargedHomingSecondary ? 5.6 : 0,
          isArrow: true,
          skinProjStyle: isEclipseBow ? 'eclipse_star_arrow' : null,
          arrowShaftColor: weapon.arrowShaftColor ?? 0x754251,
          arrowTipColor: weapon.arrowTipColor ?? 0xf8c971,
          arrowFletchingColor: weapon.arrowFletchingColor ?? 0xec5f87,
          color: weapon.trailColor || 0xff70a6,
          trailColor: weapon.arrowFletchingColor || 0xec5f87,
          ascendedFx: false,
          weaponRef: weapon,
        });
      }
    }

    if (isEclipseBow && this.game.sound.playEclipseStarBowRelease) {
      this.game.sound.playEclipseStarBowRelease(isCharged);
    } else if (this.game.sound.playBowRelease) {
      this.game.sound.playBowRelease(isCharged);
    } else {
      this.game.sound.playBow();
    }
    if (!fromClone && isCharged) {
      this.game.addShake(0.11);
    }
  }

  /**
   * Petalia Divine Ability ("Flecha de Floración" / "Prado del Eclipse Estelar"):
   * Fires a grand magical arrow that slows on impact, releases 2–8 homing secondary arrows,
   * and blooms a persistent magical flower/eclipse garden on the ground dealing periodic magic damage + slow!
   */
  firePetaliaSuperArrow(player, angle, cfg) {
    const spd = cfg.ascended ? 27.5 : 24.5;
    const asc = Boolean(cfg.ascended);
    const sv = cfg.skinVfx || null;
    const isEclipseSkin = sv?.zoneStyle === 'eclipse_starlight' || sv?.projectileStyle === 'eclipse_star_arrow';
    const mainCol = sv ? sv.primaryHex ?? sv.primary : 0xff70a6;
    const secCol = sv ? sv.secondaryHex ?? sv.secondary : asc ? 0xffe485 : 0xf8c971;
    const trailCol = sv ? sv.trailHex ?? sv.trail ?? secCol : asc ? 0xffe485 : 0xff9ec4;
    const desiredDist = Number.isFinite(cfg.targetDist) ? Math.min(13.5, Math.max(1.8, cfg.targetDist)) : null;
    const arrowLife = desiredDist !== null ? Math.min(1.05, Math.max(0.06, (desiredDist - 0.8) / spd)) : 1.05;
    this.spawnMuzzleFlash(player.x + Math.cos(angle) * 0.9, player.z + Math.sin(angle) * 0.9, mainCol);
    this.spawnProjectile({
      x: player.x + Math.cos(angle) * 0.85,
      z: player.z + Math.sin(angle) * 0.85,
      vx: Math.cos(angle) * spd,
      vz: Math.sin(angle) * spd,
      radius: asc ? 0.44 : 0.38,
      life: arrowLife,
      fromPlayer: true,
      friendlyFire: (player.poisonTimer || 0) > 0,
      damage: cfg.damage || 65,
      critChance: cfg.critChance ?? 0.28,
      critMult: cfg.critMult ?? 2.0,
      pierce: 0,
      slowDuration: 2.8,
      isArrow: true,
      skinProjStyle: isEclipseSkin ? 'eclipse_star_arrow' : null,
      arrowShaftColor: sv ? 0x2a1448 : 0x754251,
      arrowTipColor: secCol,
      arrowFletchingColor: mainCol,
      color: mainCol,
      trailColor: trailCol,
      ascendedFx: true,
      ascendedRingColor: secCol,
      onImpactFlowerSuper: {
        seekerCount: cfg.seekerCount || 2,
        seekerDmg: cfg.seekerDmg || 26,
        zoneRadius: cfg.zoneRadius || 3.4,
        zoneDuration: cfg.zoneDuration || 4.8,
        zoneTickDmg: cfg.zoneTickDmg || 12,
        critChance: cfg.critChance ?? 0.28,
        critMult: cfg.critMult ?? 2.0,
        ascended: asc,
        skinVfx: sv,
        playerRef: player,
        triggered: false,
      },
    });
  }

  _detonatePetaliaSuperArrow(p, hitX, hitZ, directTarget = null) {
    const info = p.onImpactFlowerSuper;
    if (!info || info.triggered) return;
    info.triggered = true;

    const asc = Boolean(info.ascended);
    const sv = info.skinVfx || null;
    const isEclipseSkin = sv?.zoneStyle === 'eclipse_starlight' || sv?.projectileStyle === 'eclipse_star_arrow';
    const mainCol = sv ? sv.primaryHex ?? sv.primary : 0xff70a6;
    const secCol = sv ? sv.secondaryHex ?? sv.secondary : asc ? 0xffe066 : 0xf8c971;
    const trailCol = sv ? sv.trailHex ?? sv.trail ?? secCol : 0xff9ec4;

    // 1) Bloom persistent magic flower / Lunar Eclipse Starlight garden on the floor!
    this.spawnFlowerZone(hitX, hitZ, {
      radius: info.zoneRadius,
      duration: info.zoneDuration,
      tickDmg: info.zoneTickDmg,
      critChance: info.critChance,
      ascended: asc,
      skinVfx: sv,
    });

    // Ascended bonus: +10 ✦ Mana restored on Blossom Arrow bloom!
    if (asc && info.playerRef && info.playerRef.alive && this.game.state !== 'LOBBY') {
      info.playerRef.addMana(10);
      this.game.spawnFloatingText?.(hitX, 2.0, hitZ, '+10 ✦', 'mana');
    }

    // 2) Immediate burst shockwaves & stardust/petal eruption!
    this.spawnShockwave(hitX, hitZ, info.zoneRadius * (isEclipseSkin ? 1.08 : 1.0), mainCol, 0.42);
    this.spawnShockwave(hitX, hitZ, info.zoneRadius * 0.68, secCol, 0.30);
    if (isEclipseSkin) {
      this.spawnShockwave(hitX, hitZ, info.zoneRadius * 0.36, 0xfff6cc, 0.24);
      this.spawnParticles(hitX, 1.05, hitZ, 0xffe799, asc ? 20 : 14, 6.2, 1.06);
      this.spawnParticles(hitX, 0.95, hitZ, 0xa855f7, asc ? 18 : 14, 5.8, 1.0);
      this.spawnParticles(hitX, 1.25, hitZ, 0xe9d5ff, 10, 5.0, 0.92);
    } else {
      this.spawnParticles(hitX, 0.9, hitZ, mainCol, 14, 5.8, 1.0);
      this.spawnParticles(hitX, 1.0, hitZ, secCol, asc ? 14 : 9, 5.2, 0.92);
    }
    for (const t of this._getAllLivingTargets()) {
      if (t.alive && dist2D(hitX, hitZ, t.x, t.z) <= info.zoneRadius + t.radius) {
        if (t.applySlow) t.applySlow(2.6);
      }
    }

    // 3) Spawn 2–8 homing secondary arrows in a clean floral / celestial star rosette!
    const count = info.seekerCount || 2;
    const baseAng = Math.atan2(p.vz, p.vx);
    const livingOthers = this._getAllLivingTargets().filter((t) => t.alive && t !== directTarget);
    for (let k = 0; k < count; k++) {
      let launchAng;
      if (livingOthers.length > 0 && count <= 4) {
        const tgt = livingOthers[k % livingOthers.length];
        launchAng = angleBetween(hitX, hitZ, tgt.x, tgt.z) + (k - (count - 1) / 2) * 0.35;
      } else {
        launchAng = baseAng + ((k / Math.max(1, count)) * Math.PI * 2) + 0.35;
      }
      const seekerSpd = asc ? 18.8 : 16.5;
      const isGoldenSeeker = asc && k % 2 === 1;
      this.spawnProjectile({
        x: hitX + Math.cos(launchAng) * 0.58,
        z: hitZ + Math.sin(launchAng) * 0.58,
        vx: Math.cos(launchAng) * seekerSpd,
        vz: Math.sin(launchAng) * seekerSpd,
        radius: 0.24,
        life: asc ? 1.75 : 1.55,
        fromPlayer: true,
        damage: info.seekerDmg || 26,
        critChance: info.critChance ?? 0.25,
        critMult: info.critMult ?? 1.9,
        slowDuration: 2.0,
        homingTurnRate: 9.2,
        isArrow: true,
        skinProjStyle: isEclipseSkin ? 'eclipse_star_arrow' : null,
        arrowShaftColor: sv ? 0x2a1448 : 0x754251,
        arrowTipColor: isGoldenSeeker ? 0xffe799 : secCol,
        arrowFletchingColor: isGoldenSeeker ? 0xf5c451 : mainCol,
        color: isGoldenSeeker ? 0xffe066 : mainCol,
        trailColor: isGoldenSeeker ? 0xffe799 : trailCol,
        ascendedFx: asc || Boolean(sv),
        ascendedRingColor: isGoldenSeeker ? 0xffe799 : secCol,
      });
    }
    if (isEclipseSkin && this.game.sound.playEclipseMeadowBloom) {
      this.game.sound.playEclipseMeadowBloom(asc);
    } else {
      this.game.sound.playHeal?.();
    }
  }

  /**
   * Spawns Petalia's persistent Magic Flower Garden on the dungeon floor:
   * - Classic: lush rose-pink & leafy 3D garden blossoms (+ golden blossoms/glints when Ascended)
   * - Petalia L3 Eclipse (`zoneStyle === 'eclipse_starlight'`): "Prado del Eclipse Estelar" —
   *   Rotating 512x512 Lunar-Eclipse Astrolabe Mandala, hovering 3D Total Lunar Eclipse Sphere with
   *   orbiting sculpted 3D Golden Crescent Moons & 4-Point Stars, ring of nocturnal dark-purple & gold
   *   moon-blossoms, and rising celestial eclipse stardust!
   */
  spawnFlowerZone(x, z, { radius = 3.4, duration = 4.8, tickDmg = 12, critChance = 0.22, ascended = false, skinVfx = null } = {}) {
    const g = new THREE.Group();
    const isEclipse = Boolean(skinVfx);
    const isEclipseStarlight = skinVfx?.zoneStyle === 'eclipse_starlight';
    const svPrim = skinVfx ? skinVfx.primaryHex ?? skinVfx.primary : 0xa855f7;
    const svSec = skinVfx ? skinVfx.secondaryHex ?? skinVfx.secondary : 0xf5c451;

    const fillMat = new THREE.MeshBasicMaterial({
      color: isEclipseStarlight ? 0x1e093a : isEclipse ? 0x3c1659 : 0xff70a6,
      transparent: true,
      opacity: isEclipseStarlight ? 0.56 : isEclipse ? 0.34 : ascended ? 0.27 : 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    fillMat.userData.baseOpacity = fillMat.opacity;
    const fill = new THREE.Mesh(new THREE.CircleGeometry(radius, 32), fillMat);
    fill.rotation.x = -Math.PI / 2;

    const meadowMat = new THREE.MeshBasicMaterial({
      color: isEclipseStarlight ? 0x4c1d95 : isEclipse ? 0x5c247a : 0x6ea858,
      transparent: true,
      opacity: isEclipseStarlight ? 0.32 : isEclipse ? 0.24 : 0.19,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    meadowMat.userData.baseOpacity = meadowMat.opacity;
    const meadow = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.80, 28), meadowMat);
    meadow.rotation.x = -Math.PI / 2;
    meadow.position.y = 0.012;

    const rimMat = new THREE.MeshBasicMaterial({
      color: isEclipse ? svSec : ascended ? 0xffe066 : 0xf8c971,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    rimMat.userData.baseOpacity = 0.90;
    const rim = new THREE.Mesh(new THREE.RingGeometry(radius * 0.90, radius, 32), rimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.024;

    const innerRimMat = new THREE.MeshBasicMaterial({
      color: isEclipse ? svPrim : 0xff6fa1,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    innerRimMat.userData.baseOpacity = 0.72;
    const innerRim = new THREE.Mesh(new THREE.RingGeometry(radius * 0.44, radius * 0.51, 20), innerRimMat);
    innerRim.rotation.x = -Math.PI / 2;
    innerRim.position.y = 0.032;

    g.add(fill, meadow, rim, innerRim);

    // Petalia L3 Eclipse Celestial Astrolabe Mandala + Hovering 3D Total Lunar Eclipse Centerpiece!
    let eclipseMandala = null;
    let eclipseCenter = null;
    let eclipseOrbitRing = null;
    let star4Geo = null;
    let miniCresGeo = null;
    if (isEclipseStarlight) {
      const mandMat = new THREE.MeshBasicMaterial({
        map: getPetaliaEclipseMandalaTexture(true),
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mandMat.userData.baseOpacity = 0.94;
      eclipseMandala = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.14, radius * 2.14), mandMat);
      eclipseMandala.rotation.x = -Math.PI / 2;
      eclipseMandala.position.y = 0.042;
      g.add(eclipseMandala);

      // Cached 4-point star & golden crescent moon 3D geometries for the zone!
      star4Geo = cachedGeometry('combat_petalia_zone_star4', () => {
        const sh = new THREE.Shape();
        sh.moveTo(0, 0.24);
        sh.lineTo(0.06, 0.06);
        sh.lineTo(0.24, 0);
        sh.lineTo(0.06, -0.06);
        sh.lineTo(0, -0.24);
        sh.lineTo(-0.06, -0.06);
        sh.lineTo(-0.24, 0);
        sh.lineTo(-0.06, 0.06);
        sh.closePath();
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1 });
        geo.translate(0, 0, -0.02);
        return geo;
      });
      miniCresGeo = cachedGeometry('combat_petalia_zone_crescent', () => {
        const sh = new THREE.Shape();
        const steps = 14;
        for (let s = 0; s <= steps; s++) {
          const a = 0.44 + (s / steps) * (Math.PI * 2 - 0.88);
          const px = Math.cos(a) * 0.22;
          const py = Math.sin(a) * 0.22;
          if (s === 0) sh.moveTo(px, py);
          else sh.lineTo(px, py);
        }
        for (let s = steps; s >= 0; s--) {
          const a = 0.66 + (s / steps) * (Math.PI * 2 - 1.32);
          sh.lineTo(0.09 + Math.cos(a) * 0.168, Math.sin(a) * 0.168);
        }
        sh.closePath();
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1 });
        geo.translate(0, 0, -0.0225);
        return geo;
      });

      // Hovering 3D Total Lunar Eclipse centerpiece right above the center of the meadow!
      eclipseCenter = new THREE.Group();
      eclipseCenter.position.y = 0.92;
      const darkMoonMat = new THREE.MeshBasicMaterial({ color: 0x0b0318, transparent: true, opacity: 0.96 });
      darkMoonMat.userData.baseOpacity = 0.96;
      const darkMoon = new THREE.Mesh(
        cachedGeometry('combat_petalia_zone_moon', () => new THREE.IcosahedronGeometry(0.42, 1)),
        darkMoonMat
      );
      const coronaGoldMat = new THREE.MeshBasicMaterial({
        color: 0xffe799,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      coronaGoldMat.userData.baseOpacity = 0.95;
      const coronaVioletMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      coronaVioletMat.userData.baseOpacity = 0.85;
      const ringA = new THREE.Mesh(
        cachedGeometry('combat_petalia_zone_ringA', () => new THREE.TorusGeometry(0.50, 0.055, 8, 28)),
        coronaGoldMat
      );
      ringA.rotation.x = Math.PI * 0.34;
      const ringB = new THREE.Mesh(
        cachedGeometry('combat_petalia_zone_ringB', () => new THREE.TorusGeometry(0.62, 0.042, 8, 28)),
        coronaVioletMat
      );
      ringB.rotation.x = -Math.PI * 0.38;
      ringB.rotation.y = 0.45;
      const crownStar = new THREE.Mesh(star4Geo, coronaGoldMat);
      crownStar.position.y = 0.56;
      crownStar.scale.setScalar(1.05);
      eclipseCenter.add(darkMoon, ringA, ringB, crownStar);

      // Orbiting 3D Golden Crescent Moons & Radiant 4-Point Stars circling the Total Eclipse!
      eclipseOrbitRing = new THREE.Group();
      for (let m = 0; m < 3; m++) {
        const ma = (m / 3) * Math.PI * 2;
        const cMat = new THREE.MeshBasicMaterial({ color: 0xffe38a, transparent: true, opacity: 0.95 });
        cMat.userData.baseOpacity = 0.95;
        const cm = new THREE.Mesh(miniCresGeo, cMat);
        cm.position.set(Math.cos(ma) * 1.18, 0.10 * Math.sin(ma * 2), Math.sin(ma) * 1.18);
        cm.rotation.y = -ma;
        cm.scale.setScalar(1.18);
        eclipseOrbitRing.add(cm);

        const sa = ma + Math.PI / 3;
        const sMat = new THREE.MeshBasicMaterial({ color: m % 2 === 0 ? 0xfff6cc : 0xd8b4fe, transparent: true, opacity: 0.94 });
        sMat.userData.baseOpacity = 0.94;
        const sm = new THREE.Mesh(star4Geo, sMat);
        sm.position.set(Math.cos(sa) * 1.24, -0.08, Math.sin(sa) * 1.24);
        sm.rotation.y = -sa;
        sm.scale.setScalar(0.92);
        eclipseOrbitRing.add(sm);
      }
      eclipseCenter.add(eclipseOrbitRing);
      g.add(eclipseCenter);
    }

    // Lush blooming miniature 3D flowers growing out of the magic garden (Nocturnal dark-purple/amethyst/gold moonblossoms for Petalia L3!)
    const flowers = [];
    const flowerCount = ascended ? 11 : 8;
    const basePalette = isEclipseStarlight
      ? [0x5b21b6, 0xa855f7, 0xf5c451, 0x7c3aed, 0xd8b4fe, 0x4c1d95, 0xffe799, 0x9333ea]
      : isEclipse
      ? [0xff5ca8, 0x9b5de5, 0xf5c451, 0xd946ef, 0xff5ca8, 0xc084fc, 0xf5c451, 0xe879f9]
      : [0xd92e68, 0xff70a6, 0xf0783e, 0xe83f8c, 0xd92e68, 0xff85b8, 0xf0783e, 0xe83f8c];
    const ascPalette = isEclipseStarlight
      ? [0x6d28d9, 0xffe799, 0xa855f7, 0xf5c451, 0x4c1d95, 0xd8b4fe, 0xffe38a, 0x9333ea, 0xf5c451, 0xc084fc, 0xffe799]
      : isEclipse
      ? [0xff5ca8, 0xffe066, 0x9b5de5, 0xff6fc4, 0xffd15c, 0xd946ef, 0xff5ca8, 0xffe47a, 0xc084fc, 0xff70a6, 0xffd84d]
      : [
          0xd92e68,
          0xffe066,
          0xff70a6,
          0xe83f8c,
          0xffd15c,
          0xf0783e,
          0xff70a6,
          0xffe47a,
          0xd92e68,
          0xff85b8,
          0xffd84d,
        ];
    const stemGeo = new THREE.BoxGeometry(0.11, 0.24, 0.11);
    const leafGeo = new THREE.BoxGeometry(0.28, 0.05, 0.14);
    const petalGeo = new THREE.BoxGeometry(0.24, 0.08, 0.14);
    const coreGeo = new THREE.IcosahedronGeometry(0.105, 0);
    for (let i = 0; i < flowerCount; i++) {
      const fg = new THREE.Group();
      const ang = (i / flowerCount) * Math.PI * 2 + 0.32;
      // Keep center clear for the hovering 3D Total Eclipse Sphere when using Petalia L3!
      const dist = isEclipseStarlight
        ? radius * (0.48 + (i % 3) * 0.18)
        : i === 0
        ? 0.0
        : radius * (0.42 + (i % 3) * 0.20);
      const leafMat = new THREE.MeshBasicMaterial({
        color: isEclipseStarlight
          ? i % 2 === 0
            ? 0x261045
            : 0x3b1969
          : isEclipse
          ? i % 2 === 0
            ? 0x3b235c
            : 0x4f3078
          : i % 2 === 0
          ? 0x638c62
          : 0x7ea842,
      });
      const stem = new THREE.Mesh(stemGeo, leafMat);
      stem.position.y = 0.11;
      const lf1 = new THREE.Mesh(leafGeo, leafMat);
      lf1.position.set(0.12, 0.07, 0);
      lf1.rotation.y = 0.5;
      const lf2 = new THREE.Mesh(leafGeo, leafMat);
      lf2.position.set(-0.12, 0.07, 0.05);
      lf2.rotation.y = -0.6;
      fg.add(stem, lf1, lf2);

      const pCol = ascended ? ascPalette[i % ascPalette.length] : basePalette[i % basePalette.length];
      const isGoldFlower = pCol === 0xffe066 || pCol === 0xffd15c || pCol === 0xffe47a || pCol === 0xffd84d || pCol === 0xffe799 || pCol === 0xffe38a || pCol === 0xf5c451;
      for (let pt = 0; pt < 5; pt++) {
        const pa = (pt / 5) * Math.PI * 2;
        const pm = new THREE.Mesh(petalGeo, new THREE.MeshBasicMaterial({ color: pCol }));
        pm.position.set(Math.cos(pa) * 0.145, 0.23, Math.sin(pa) * 0.145);
        pm.rotation.y = -pa;
        fg.add(pm);
      }
      const fc = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: isGoldFlower ? 0xfff8dc : 0xffe799 }));
      fc.position.y = 0.27;
      fg.add(fc);
      fg.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      fg.scale.setScalar(0.1);
      g.add(fg);
      flowers.push({ group: fg, phase: i * 0.85, baseScale: !isEclipseStarlight && i === 0 ? 1.28 : 0.96 + (i % 2) * 0.18 });
    }

    // Floating twinkling 3D Golden 4-Point Stars & Crescent Charms (always active on Eclipse Starlight, or Ascended Classic!)
    const glints = [];
    if (ascended || isEclipseStarlight) {
      const glintCount = isEclipseStarlight ? (ascended ? 12 : 8) : 8;
      const glintGeo = isEclipseStarlight && star4Geo ? star4Geo : new THREE.OctahedronGeometry(0.13, 0);
      for (let k = 0; k < glintCount; k++) {
        const ga = (k / glintCount) * Math.PI * 2 + 0.4;
        const gd = radius * (0.34 + (k % 3) * 0.24);
        const useCres = isEclipseStarlight && miniCresGeo && k % 3 === 2;
        const gmMat = new THREE.MeshBasicMaterial({
          color: isEclipseStarlight
            ? k % 3 === 0
              ? 0xffe799
              : k % 3 === 1
              ? 0xd8b4fe
              : 0xf5c451
            : k % 2 === 0
            ? 0xffe46b
            : 0xfff6b0,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        gmMat.userData.baseOpacity = 0.92;
        const gm = new THREE.Mesh(useCres ? miniCresGeo : glintGeo, gmMat);
        gm.position.set(Math.cos(ga) * gd, 0.52 + (k % 3) * 0.28, Math.sin(ga) * gd);
        g.add(gm);
        glints.push({ mesh: gm, baseY: 0.50 + (k % 3) * 0.28, phase: k * 0.95 });
      }
    }

    g.position.set(x, 0.08, z);
    this.scene.add(g);
    this.flowerZones.push({
      x,
      z,
      radius,
      life: duration,
      maxLife: duration,
      tickTimer: 0.12,
      tickDmg,
      critChance,
      ascended,
      isEclipseStarlight,
      animTime: 0,
      mesh: g,
      rim,
      innerRim,
      eclipseMandala,
      eclipseCenter,
      eclipseOrbitRing,
      flowers,
      glints,
    });
  }

  _updateFlowerZones(dt) {
    if (this.flowerZones.length === 0) return;
    const targets = this._getAllLivingTargets();
    for (let i = this.flowerZones.length - 1; i >= 0; i--) {
      const fz = this.flowerZones[i];
      fz.life -= dt;
      fz.animTime += dt;
      fz.tickTimer -= dt;

      fz.rim.rotation.z += dt * 1.4;
      fz.innerRim.rotation.z -= dt * 2.1;

      const bloomIn = Math.min(1, fz.animTime / 0.28);
      const fadeOut = Math.min(1, Math.max(0, fz.life / 0.65));
      const vis = bloomIn * fadeOut;

      if (fz.eclipseMandala) {
        fz.eclipseMandala.rotation.z += dt * 0.62;
      }
      if (fz.eclipseCenter) {
        fz.eclipseCenter.position.y = 0.90 + Math.sin(fz.animTime * 2.8) * 0.14;
        fz.eclipseCenter.rotation.y += dt * 1.35;
        const ecSc = bloomIn * (0.94 + Math.sin(fz.animTime * 5.2) * 0.06) * Math.max(0.15, fadeOut);
        fz.eclipseCenter.scale.setScalar(ecSc);
      }
      if (fz.eclipseOrbitRing) {
        fz.eclipseOrbitRing.rotation.y -= dt * 2.65;
        fz.eclipseOrbitRing.rotation.x = Math.sin(fz.animTime * 1.8) * 0.24;
      }

      fz.mesh.traverse((child) => {
        if (child.isMesh && child.material && child.material.transparent) {
          const baseOp = child.material.userData?.baseOpacity ?? 0.4;
          child.material.opacity = baseOp * vis;
        }
      });
      for (const fl of fz.flowers) {
        const sc = fl.baseScale * bloomIn * (0.94 + Math.sin(fz.animTime * 4.5 + fl.phase) * 0.08) * Math.max(0.2, fadeOut);
        fl.group.scale.setScalar(sc);
        fl.group.rotation.y += dt * 1.1;
      }
      if (fz.glints && fz.glints.length > 0) {
        for (const gl of fz.glints) {
          gl.mesh.position.y = gl.baseY + Math.sin(fz.animTime * 3.8 + gl.phase) * 0.24;
          gl.mesh.rotation.y += dt * 3.2;
          gl.mesh.rotation.z += dt * 1.8;
          const tw = 0.68 + 0.52 * Math.abs(Math.sin(fz.animTime * 5.2 + gl.phase));
          gl.mesh.scale.setScalar(tw * bloomIn);
        }
      }

      if (Math.random() < dt * (fz.isEclipseStarlight ? 20 : fz.ascended ? 16 : 11)) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * fz.radius * 0.88;
        const pCol = fz.isEclipseStarlight
          ? Math.random() < 0.48
            ? 0xffe799 // golden eclipse starlight!
            : Math.random() < 0.65
            ? 0xa855f7 // royal eclipse amethyst!
            : 0xe9d5ff // pale lavender stardust!
          : fz.ascended
          ? Math.random() < 0.58
            ? 0xffe46b
            : 0xff70a6
          : Math.random() < 0.62
          ? 0xff70a6
          : 0xf8c971;
        this.particlePool.acquire(
          fz.x + Math.cos(a) * r,
          0.32,
          fz.z + Math.sin(a) * r,
          randRange(-0.5, 0.5),
          randRange(1.2, 3.0),
          randRange(-0.5, 0.5),
          pCol,
          fz.ascended || fz.isEclipseStarlight ? 0.46 : 0.40,
          0.84,
          0
        );
      }

      if (fz.tickTimer <= 0 && fz.life > 0.1) {
        fz.tickTimer = 0.52;
        for (const t of targets) {
          if (!t.alive) continue;
          if (dist2D(fz.x, fz.z, t.x, t.z) <= fz.radius + t.radius) {
            this.damageTarget(t, fz.tickDmg, fz.critChance, 1.7, null, 1.0, false);
            if (t.alive && t.applySlow) t.applySlow(1.4);
          }
        }
      }

      if (fz.life <= 0) {
        this.scene.remove(fz.mesh);
        this._disposeObject(fz.mesh);
        this.flowerZones.splice(i, 1);
      }
    }
  }

  /**
   * Caballero de la Flor Marchita Signature Attack: Emerging Rectangular Thorny Roots from the ground!
   */
  spawnRootEruption(x, z, { delay = 0.65, radius = 1.65, holdTime = 0.72 } = {}) {
    const g = new THREE.Group();
    const teleMat = new THREE.MeshBasicMaterial({
      color: 0x8876b4,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const teleFill = new THREE.Mesh(new THREE.CircleGeometry(radius, 20), teleMat);
    teleFill.rotation.x = -Math.PI / 2;
    teleFill.position.y = 0.06;

    const teleRimMat = new THREE.MeshBasicMaterial({
      color: 0xe83f55,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const teleRim = new THREE.Mesh(new THREE.RingGeometry(radius * 0.84, radius, 20), teleRimMat);
    teleRim.rotation.x = -Math.PI / 2;
    teleRim.position.y = 0.08;

    // Cluster of geometric rectangular thorny wine-red roots emerging straight up!
    const rootCluster = new THREE.Group();
    const rootMat = new THREE.MeshBasicMaterial({ color: 0x5c2345 });
    const thornMat = new THREE.MeshBasicMaterial({ color: 0xf5c85b });
    const vineMat = new THREE.MeshBasicMaterial({ color: 0x638c62 });
    const specs = [
      { x: 0, z: 0, h: 2.35, w: 0.44, tiltX: 0.08, tiltZ: -0.06 },
      { x: 0.58, z: 0.35, h: 1.75, w: 0.34, tiltX: -0.18, tiltZ: -0.22 },
      { x: -0.56, z: 0.40, h: 1.85, w: 0.36, tiltX: -0.16, tiltZ: 0.24 },
      { x: 0.32, z: -0.58, h: 1.65, w: 0.32, tiltX: 0.22, tiltZ: -0.14 },
      { x: -0.42, z: -0.48, h: 1.55, w: 0.30, tiltX: 0.18, tiltZ: 0.20 },
    ];
    for (const sp of specs) {
      const shaft = addOutline(new THREE.Mesh(new THREE.BoxGeometry(sp.w, sp.h, sp.w), rootMat), 0.04, INK_HEX);
      shaft.position.set(sp.x, sp.h * 0.5, sp.z);
      shaft.rotation.set(sp.tiltX, 0, sp.tiltZ);
      rootCluster.add(shaft);
      const thorn = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 1.45, 0.14, 0.12), thornMat);
      thorn.position.set(sp.x, sp.h * 0.65, sp.z);
      thorn.rotation.y = sp.x * 2.1;
      rootCluster.add(thorn);
    }
    const vineRing = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.25, 0.14, 0.24), vineMat);
    vineRing.position.y = 0.28;
    rootCluster.add(vineRing);
    rootCluster.position.y = -2.6;
    rootCluster.visible = false;

    g.add(teleFill, teleRim, rootCluster);
    g.position.set(x, 0, z);
    this.scene.add(g);

    this.bossRootEruptions.push({
      x,
      z,
      radius,
      phase: 'telegraph',
      timer: delay,
      maxDelay: delay,
      holdTime,
      hitPlayer: false,
      mesh: g,
      teleFill,
      teleMat,
      teleRim,
      teleRimMat,
      rootCluster,
    });
  }

  _updateBossRootEruptions(dt) {
    if (this.bossRootEruptions.length === 0) return;
    const player = this.game.player;
    for (let i = this.bossRootEruptions.length - 1; i >= 0; i--) {
      const re = this.bossRootEruptions[i];
      re.timer -= dt;
      if (re.phase === 'telegraph') {
        const p = Math.min(1, Math.max(0, 1 - re.timer / re.maxDelay));
        re.teleFill.scale.setScalar(0.25 + p * 0.75);
        re.teleMat.opacity = 0.25 + p * 0.42;
        re.teleRim.rotation.z += dt * 3.8;
        if (re.timer <= 0) {
          re.phase = 'erupt';
          re.timer = re.holdTime;
          re.rootCluster.visible = true;
          re.rootCluster.position.y = 0;
          this.spawnShockwave(re.x, re.z, re.radius * 1.15, 0xe83f55, 0.30);
          this.spawnParticles(re.x, 0.8, re.z, 0x762b55, 10, 5.2, 0.95);
          this.spawnParticles(re.x, 1.1, re.z, 0xf5c85b, 6, 4.5, 0.8);
          this.game.sound.playExplosion?.(false);
          if (player && player.alive && !re.hitPlayer && dist2D(re.x, re.z, player.x, player.z) <= re.radius + player.radius * 0.6) {
            re.hitPlayer = true;
            const res = player.takeHit(this.game, true);
            if (res.type !== 'ignored') player.applySlow?.(2.0);
          }
        }
      } else if (re.phase === 'erupt') {
        if (player && player.alive && !re.hitPlayer && dist2D(re.x, re.z, player.x, player.z) <= re.radius + player.radius * 0.55) {
          re.hitPlayer = true;
          const res = player.takeHit(this.game, true);
          if (res.type !== 'ignored') player.applySlow?.(2.0);
        }
        if (re.timer < 0.25) {
          re.rootCluster.position.y = -2.4 * (1 - re.timer / 0.25);
          re.teleMat.opacity = Math.max(0, (re.timer / 0.25) * 0.4);
          re.teleRimMat.opacity = Math.max(0, (re.timer / 0.25) * 0.85);
        }
        if (re.timer <= 0) {
          this.scene.remove(re.mesh);
          this._disposeObject(re.mesh);
          this.bossRootEruptions.splice(i, 1);
        }
      }
    }
  }

  /**
   * Planted Exploding Poison Bloom Flower (used by Caballero de la Flor Marchita & Soberano Micelio):
   * Swells on the floor with a pulsing warning halo, then detonates in a toxic blast + 6 radial petal-thorns!
   */
  spawnExplodingBloomFlower(x, z, { fuse = 1.35, radius = 2.65, petalSpikes = 6, bulletSpeed = 9.2 } = {}) {
    const g = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x5ef07a,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.88, radius, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;

    const fillMat = new THREE.MeshBasicMaterial({
      color: 0xc83e83,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fill = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = 0.06;
    fill.scale.setScalar(0.15);

    const bud = new THREE.Group();
    const stem = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.28), new THREE.MeshBasicMaterial({ color: 0x506239 })), 0.04, INK_HEX);
    stem.position.y = 0.28;
    bud.add(stem);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const pm = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? 0xc83e83 : 0x762b55 })), 0.035, INK_HEX);
      pm.position.set(Math.cos(a) * 0.34, 0.56, Math.sin(a) * 0.34);
      pm.rotation.y = -a;
      pm.rotation.z = 0.28;
      bud.add(pm);
    }
    const core = addOutline(new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: 0x5ef07a })), 0.04, INK_HEX);
    core.position.y = 0.68;
    bud.add(core);

    g.add(fill, ring, bud);
    g.position.set(x, 0, z);
    this.scene.add(g);

    this.bossExplodingFlowers.push({
      x,
      z,
      radius,
      fuse,
      maxFuse: fuse,
      petalSpikes,
      bulletSpeed,
      mesh: g,
      fill,
      fillMat,
      ring,
      ringMat,
      bud,
      core,
    });
  }

  _updateBossExplodingFlowers(dt) {
    if (this.bossExplodingFlowers.length === 0) return;
    const player = this.game.player;
    for (let i = this.bossExplodingFlowers.length - 1; i >= 0; i--) {
      const ef = this.bossExplodingFlowers[i];
      ef.fuse -= dt;
      const p = Math.min(1, Math.max(0, 1 - ef.fuse / ef.maxFuse));
      ef.fill.scale.setScalar(0.18 + p * 0.82);
      ef.fillMat.opacity = 0.16 + p * 0.36;
      ef.ring.rotation.z += dt * (2.5 + p * 6.0);
      const throb = 1.0 + Math.sin(p * Math.PI * 10) * (0.08 + p * 0.16);
      ef.bud.scale.setScalar(0.9 + p * 0.45 * throb);
      ef.core.rotation.y += dt * 6.0;

      if (ef.fuse <= 0) {
        this.spawnShockwave(ef.x, ef.z, ef.radius, 0x5ef07a, 0.36);
        this.spawnShockwave(ef.x, ef.z, ef.radius * 0.65, 0xc83e83, 0.28);
        this.spawnParticles(ef.x, 0.85, ef.z, 0x5ef07a, 14, 6.0, 0.95);
        this.spawnParticles(ef.x, 0.95, ef.z, 0xc83e83, 10, 5.2, 0.9);
        this.game.sound.playExplosion?.(false);

        if (player && player.alive && dist2D(ef.x, ef.z, player.x, player.z) <= ef.radius + player.radius * 0.6) {
          const res = player.takeHit(this.game, true);
          if (res.type !== 'ignored') player.applyPoison?.(5.0, this.game);
        }
        // Burst 6 radial poisonous petal-thorns!
        for (let k = 0; k < ef.petalSpikes; k++) {
          const a = (k / ef.petalSpikes) * Math.PI * 2 + 0.26;
          this.spawnProjectile({
            x: ef.x + Math.cos(a) * 0.45,
            z: ef.z + Math.sin(a) * 0.45,
            vx: Math.cos(a) * ef.bulletSpeed,
            vz: Math.sin(a) * ef.bulletSpeed,
            radius: 0.24,
            life: 1.9,
            fromPlayer: false,
            poisonDuration: 4.5,
            color: k % 2 === 0 ? 0x5ef07a : 0xe83f55,
            trailColor: 0xf5c85b,
          });
        }
        this.scene.remove(ef.mesh);
        this._disposeObject(ef.mesh);
        this.bossExplodingFlowers.splice(i, 1);
      }
    }
  }

  _isFirearmType(type) {
    return (
      type === 'pistol' ||
      type === 'smg' ||
      type === 'rifle' ||
      type === 'sniper' ||
      type === 'shotgun' ||
      type === 'rocket_launcher' ||
      type === 'laser_gun' ||
      type === 'railgun'
    );
  }

  _fireFirearmWeapon(shooter, weapon, aimAngle, totalCrit, scaledDmg, bonusBounces, ascFx = false, fromClone = false) {
    const muzzleX = shooter.x + Math.cos(aimAngle) * 0.85;
    const muzzleZ = shooter.z + Math.sin(aimAngle) * 0.85;
    const t = weapon.type;
    const playerPoisoned = !fromClone && (this.game.player?.poisonTimer || 0) > 0;

    if (t === 'laser_gun') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, weapon.color || 0x00d9ff);
      this.fireLaserBounceBeam(
        shooter.x,
        shooter.z,
        aimAngle,
        weapon.range || 18,
        weapon.beamWidth || 0.48,
        (weapon.beamBounces || 1) + bonusBounces,
        scaledDmg,
        weapon,
        totalCrit,
        fromClone
      );
      this.game.sound.playGunshot('laser');
      if (!fromClone) this.game.addShake(0.10);
      return;
    }

    if (t === 'railgun') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, weapon.color || 0x72efdd);
      this.fireRailgunShot(
        shooter.x,
        shooter.z,
        aimAngle,
        weapon.range || 22,
        weapon.beamWidth || 0.85,
        scaledDmg,
        weapon,
        totalCrit,
        fromClone
      );
      this.game.sound.playGunshot('railgun');
      if (!fromClone) this.game.addShake(0.32);
      return;
    }

    if (t === 'rocket_launcher') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, weapon.trailColor || 0xffa630);
      const count = weapon.pellets || 1;
      const spreadRad = ((weapon.spreadDeg || 0) * Math.PI) / 180;
      for (let i = 0; i < count; i++) {
        const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * spreadRad;
        const ang = aimAngle + offset;
        this.spawnProjectile({
          x: shooter.x + Math.cos(ang) * 0.78,
          z: shooter.z + Math.sin(ang) * 0.78,
          vx: Math.cos(ang) * (weapon.speed || 20),
          vz: Math.sin(ang) * (weapon.speed || 20),
          radius: weapon.projectileSize || 0.30,
          life: (weapon.range || 17) / (weapon.speed || 20),
          fromPlayer: true,
          fromClone,
          friendlyFire: playerPoisoned,
          damage: scaledDmg,
          critChance: totalCrit,
          critMult: weapon.critMult || 1.9,
          explosiveRadius: weapon.blastRadius || 2.75,
          blastKnockback: weapon.blastKnockback || 3.6,
          clusterKnockback: weapon.clusterKnockback || 2.2,
          clusterBombs: weapon.clusterBombs || 0,
          isRocket: true,
          stunDuration: weapon.stunDuration || 0,
          knockback: weapon.knockback || 6.0,
          leavesEmbers: Boolean(weapon.leavesEmbers),
          color: weapon.color || 0xff6b35,
          trailColor: weapon.trailColor || 0xffbe0b,
          ascendedFx: ascFx,
          weaponRef: weapon,
        });
      }
      this.game.sound.playGunshot('rocket');
      if (!fromClone) this.game.addShake(0.24);
      return;
    }

    if (t === 'shotgun') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xffd166);
      const count = weapon.pellets || 5;
      const spreadRad = ((weapon.spreadDeg || 28) * Math.PI) / 180;
      const jitterRad = (1.8 * Math.PI) / 180;
      for (let i = 0; i < count; i++) {
        const baseOff = count === 1 ? 0 : (i / (count - 1) - 0.5) * spreadRad;
        const ang = aimAngle + baseOff + randRange(-jitterRad, jitterRad);
        const spd = (weapon.speed || 24) * randRange(0.94, 1.06);
        this.spawnProjectile({
          x: shooter.x + Math.cos(ang) * 0.68,
          z: shooter.z + Math.sin(ang) * 0.68,
          vx: Math.cos(ang) * spd,
          vz: Math.sin(ang) * spd,
          radius: weapon.projectileSize || 0.18,
          life: (weapon.range || 10.5) / spd,
          fromPlayer: true,
          fromClone,
          friendlyFire: playerPoisoned,
          damage: scaledDmg,
          critChance: totalCrit,
          critMult: weapon.critMult || 1.9,
          pierce: weapon.pierce || 0,
          bounces: bonusBounces,
          knockback: weapon.knockback || 4.5,
          leavesEmbers: Boolean(weapon.leavesEmbers),
          frostStacks: weapon.frostStacks || 0,
          poisonDuration: weapon.poisonDuration || 0,
          shockStacks: weapon.shockStacks || 0,
          color: weapon.color,
          trailColor: weapon.trailColor || 0xffe599,
          ascendedFx: ascFx,
          weaponRef: weapon,
        });
      }
      this.game.sound.playGunshot('shotgun');
      if (!fromClone) this.game.addShake(0.20);
      return;
    }

    // Ballistic firearms: pistol, smg, rifle, sniper
    this.spawnMuzzleFlash(muzzleX, muzzleZ, t === 'sniper' ? (weapon.trailColor || 0xfff3b0) : 0xffe57f);
    const count = weapon.pellets || 1;
    const spreadRad = ((weapon.spreadDeg || 0) * Math.PI) / 180;
    const jitterRad = ((weapon.spreadJitterDeg || 0) * Math.PI) / 180;
    const isTracer = t === 'sniper' || t === 'rifle';
    const spd = weapon.speed || 28;

    for (let i = 0; i < count; i++) {
      const baseOff = count === 1 ? 0 : (i / (count - 1) - 0.5) * spreadRad;
      const jitter = jitterRad > 0 ? randRange(-jitterRad, jitterRad) : 0;
      const ang = aimAngle + baseOff + jitter;
      this.spawnProjectile({
        x: shooter.x + Math.cos(ang) * 0.72,
        z: shooter.z + Math.sin(ang) * 0.72,
        vx: Math.cos(ang) * spd,
        vz: Math.sin(ang) * spd,
        radius: weapon.projectileSize || 0.20,
        life: (weapon.range || 16) / spd,
        fromPlayer: true,
        fromClone,
        friendlyFire: playerPoisoned,
        damage: scaledDmg,
        critChance: totalCrit,
        critMult: weapon.critMult || 2.0,
        pierce: weapon.pierce || 0,
        bounces: (weapon.bounces || 0) + bonusBounces,
        slowDuration: weapon.slowDuration || 0,
        stunDuration: weapon.stunDuration || 0,
        knockback: weapon.knockback || 0,
        leavesEmbers: Boolean(weapon.leavesEmbers),
        frostStacks: weapon.frostStacks || 0,
        poisonDuration: weapon.poisonDuration || 0,
        shockStacks: weapon.shockStacks || 0,
        isTracer,
        color: weapon.color,
        trailColor: weapon.trailColor || 0xffe599,
        ascendedFx: ascFx,
        weaponRef: weapon,
      });
    }

    this.game.sound.playGunshot(t);
    if (!fromClone) {
      const shake = t === 'sniper' ? 0.22 : t === 'rifle' ? 0.08 : t === 'pistol' ? 0.05 : 0.03;
      this.game.addShake(shake);
    }
  }

  /**
   * Tactical Laser Rifle (`laser_gun`): fires a sleek dual-layer instant laser beam that reflects cleanly
   * off dungeon walls up to `maxBounces` times, piercing enemies, crates, traps & structures along every bounce!
   */
  fireLaserBounceBeam(ox, oz, angle, totalRange, width, maxBounces = 1, damage = 40, weaponRef = null, critChance = 0.22, fromClone = false) {
    const dungeon = this._getArena();
    const beamHex = weaponRef?.color || 0x00d9ff;
    const critMult = weaponRef?.critMult || 2.0;
    const step = 0.35;
    let curX = ox;
    let curZ = oz;
    let dirX = Math.cos(angle);
    let dirZ = Math.sin(angle);
    let remaining = totalRange;
    const segments = [];

    for (let seg = 0; seg <= maxBounces && remaining > 0.8; seg++) {
      const segBudget = seg === 0 ? remaining : Math.max(remaining, totalRange * 0.65);
      const steps = Math.max(2, Math.ceil(segBudget / step));
      let prevX = curX;
      let prevZ = curZ;
      let hitWall = false;
      let traveled = 0;

      for (let s = 1; s <= steps; s++) {
        const d = (s / steps) * segBudget;
        const nx = curX + dirX * d;
        const nz = curZ + dirZ * d;
        if (dungeon.projectileHitsWall(nx, nz, 0.18)) {
          hitWall = true;
          traveled = ((s - 1) / steps) * segBudget;
          break;
        }
        prevX = nx;
        prevZ = nz;
        traveled = d;
      }

      const endX = prevX;
      const endZ = prevZ;
      const segLen = Math.hypot(endX - curX, endZ - curZ);
      if (segLen < 0.25) break;

      const segAng = Math.atan2(endZ - curZ, endX - curX);
      segments.push({ startX: curX, startZ: curZ, endX, endZ, len: segLen, angle: segAng });

      // Crisp dual-layer tactical laser visual (outer colored glow + white pinpoint core — shared unit beam!)
      const grp = new THREE.Group();
      const unitBeamGeo = this._getUnitBeamGeo();
      const makeBand = (bw, col, op, yOff) => {
        const m = new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: op,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        m.userData.baseOpacity = op;
        const bMesh = new THREE.Mesh(unitBeamGeo, m);
        bMesh.scale.set(segLen, 1, bw);
        bMesh.position.y = yOff;
        return bMesh;
      };
      grp.add(makeBand(width, beamHex, 0.72, 0.0), makeBand(width * 0.36, 0xffffff, 0.96, 0.03));
      grp.position.set(curX, 0.95, curZ);
      grp.rotation.y = -segAng;
      this.scene.add(grp);
      this.vfxTransient.push({ mesh: grp, life: 0.22, maxLife: 0.22, type: 'beam', baseScaleZ: 1 });

      // Segment hit detection (each wall bounce deals 85% compounding damage so ricochet shots feel rewarding!)
      const segDmg = Math.max(4, Math.round(damage * Math.pow(0.85, seg)));
      for (const t of this._getAllLivingTargets()) {
        const d2 = pointToSegmentDistSq(t.x, t.z, curX, curZ, endX, endZ);
        const hitRad = width * 0.55 + t.radius;
        if (d2 <= hitRad * hitRad) {
          this.damageTarget(t, segDmg, critChance, critMult, weaponRef, 1.0, fromClone);
          if (weaponRef?.slowDuration && t.applySlow) t.applySlow(weaponRef.slowDuration);
          if (weaponRef?.stunDuration && t.applyStun) t.applyStun(weaponRef.stunDuration);
          if (weaponRef?.leavesEmbers && t.applyBurn) t.applyBurn(3.5, this.game);
          if (weaponRef?.frostStacks && t.applyFrost) t.applyFrost(weaponRef.frostStacks, {}, this.game);
          if (weaponRef?.shockStacks && t.applyShock) t.applyShock(weaponRef.shockStacks, {}, this.game);
          this.spawnParticles(t.x, 1.0, t.z, beamHex, 7, 4.8, 0.85);
        }
      }
      // Poisoned Player Friendly Fire against own Shadow Clones along bouncing laser!
      if (!fromClone && (this.game.player?.poisonTimer || 0) > 0) {
        for (const c of this.getLivingClones()) {
          if (pointToSegmentDistSq(c.x, c.z, curX, curZ, endX, endZ) <= (width * 0.55 + c.radius) ** 2) {
            if (this.damageClone(c, 1)) {
              this.game.spawnFloatingText(c.x, 2.0, c.z, '☠️ ¡FUEGO AMIGO!', 'heal');
            }
            if (weaponRef?.leavesEmbers && c.applyBurn) c.applyBurn(3.5, this.game);
            if (weaponRef?.frostStacks && c.applyFrost) c.applyFrost(weaponRef.frostStacks, {}, this.game);
          }
        }
      }
      for (const cr of dungeon.crates) {
        if (cr.alive && pointToSegmentDistSq(cr.x, cr.z, curX, curZ, endX, endZ) <= (width * 0.5 + cr.radius) ** 2) {
          this.damageCrate(cr, segDmg);
        }
      }
      for (const tr of dungeon.trapManager.getDestructibleTraps()) {
        if (pointToSegmentDistSq(tr.x, tr.z, curX, curZ, endX, endZ) <= (width * 0.5 + tr.radius) ** 2) {
          dungeon.trapManager.damageTrap(tr, segDmg, this.game);
        }
      }
      this.hitAlchemionRunesOnSegment(curX, curZ, endX, endZ, width * 0.5, !fromClone);
      const st = dungeon.destructibleStructure;
      if (st && st.alive && pointToSegmentDistSq(st.x, st.z, curX, curZ, endX, endZ) <= (width * 0.5 + st.radius) ** 2) {
        this.damageStructure(st, segDmg);
      }

      if (!hitWall || seg >= maxBounces) break;

      // Reflect velocity across impacted wall axis
      const probe = 0.42;
      const hitX = dungeon.projectileHitsWall(endX + dirX * probe, endZ, 0.18);
      const hitZ = dungeon.projectileHitsWall(endX, endZ + dirZ * probe, 0.18);
      if (hitX && !hitZ) {
        dirX = -dirX;
      } else if (hitZ && !hitX) {
        dirZ = -dirZ;
      } else {
        dirX = -dirX;
        dirZ = -dirZ;
      }

      // Bright reflection flash at bounce point
      this.spawnShockwave(endX, endZ, 0.95, beamHex, 0.16);
      this.spawnParticles(endX, 0.95, endZ, 0xffffff, 5, 4.4, 0.75);

      curX = endX + dirX * 0.12;
      curZ = endZ + dirZ * 0.12;
      remaining = Math.max(0, remaining - traveled);
    }

    this._lastLaserSegments = segments.length;
    return segments;
  }

  /**
   * Electromagnetic Railgun (`railgun`): massive room-piercing hypervelocity shot with tri-layer energy beam,
   * crackling lightning filament, stun, shock stacks, knockback, and optional terminal electromagnetic blast!
   */
  fireRailgunShot(ox, oz, angle, length, width, damage, weaponRef = null, critChance = 0.30, fromClone = false) {
    const dungeon = this._getArena();
    const railHex = weaponRef?.color || 0x72efdd;
    const trailHex = weaponRef?.trailColor || 0xffffff;
    const critMult = weaponRef?.critMult || 2.25;

    let finalLen = length;
    const steps = Math.max(2, Math.ceil(length / 0.4));
    for (let i = 1; i <= steps; i++) {
      const d = (i / steps) * length;
      const px = ox + Math.cos(angle) * d;
      const pz = oz + Math.sin(angle) * d;
      if (dungeon.projectileHitsWall(px, pz, 0.2)) {
        finalLen = d;
        break;
      }
    }

    const endX = ox + Math.cos(angle) * finalLen;
    const endZ = oz + Math.sin(angle) * finalLen;

    // Dramatic 3-layer electromagnetic rail beam (shared unit beam geometry!)
    const grp = new THREE.Group();
    const unitBeamGeo = this._getUnitBeamGeo();
    const makeBand = (bw, col, op, yOff) => {
      const m = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: op,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      m.userData.baseOpacity = op;
      const bMesh = new THREE.Mesh(unitBeamGeo, m);
      bMesh.scale.set(finalLen, 1, bw);
      bMesh.position.y = yOff;
      return bMesh;
    };
    grp.add(
      makeBand(width * 1.45, railHex, 0.44, 0.0),
      makeBand(width * 0.82, trailHex, 0.85, 0.03),
      makeBand(width * 0.34, 0xffffff, 0.98, 0.06)
    );
    grp.position.set(ox, 0.95, oz);
    grp.rotation.y = -angle;
    this.scene.add(grp);
    this.vfxTransient.push({ mesh: grp, life: 0.36, maxLife: 0.36, type: 'beam', baseScaleZ: 1 });

    // Crackling electromagnetic lightning arc running straight down the rail shot!
    this._spawnLightningBolt3D(
      { x: ox, y: 1.0, z: oz },
      { x: endX, y: 1.0, z: endZ },
      {
        segments: Math.max(5, Math.min(12, Math.ceil(finalLen / 2.2))),
        jitter: 0.26,
        coreWidth: 0.11,
        glowWidth: 0.28,
        coreHex: 0xffffff,
        glowHex: railHex,
        life: 0.28,
      }
    );

    this.spawnShockwave(ox + Math.cos(angle) * 0.8, oz + Math.sin(angle) * 0.8, 1.8, railHex, 0.22);

    // Hit all enemies, crates, traps & structures in the path
    for (const t of this._getAllLivingTargets()) {
      const d2 = pointToSegmentDistSq(t.x, t.z, ox, oz, endX, endZ);
      const hitRad = width * 0.6 + t.radius;
      if (d2 <= hitRad * hitRad) {
        this.damageTarget(t, damage, critChance, critMult, weaponRef, 1.0, fromClone);
        if (weaponRef?.stunDuration && t.applyStun) t.applyStun(weaponRef.stunDuration);
        if (t.applyShock) t.applyShock(weaponRef?.shockStacks || 1, {}, this.game);
        if (!t.isBoss) {
          const linearKb = (weaponRef?.knockback || 0.45) * (fromClone ? 0.65 : 1.0);
          if (t.applyKnockback) {
            t.applyKnockback(Math.cos(angle), Math.sin(angle), linearKb, dungeon, this.game);
          } else {
            t.x += Math.cos(angle) * linearKb;
            t.z += Math.sin(angle) * linearKb;
            dungeon.resolveEntityCollision(t, t.radius);
          }
        }
        this.spawnParticles(t.x, 1.05, t.z, railHex, 12, 6.2, 1.05);
        this.spawnShockwave(t.x, t.z, 1.5, trailHex, 0.20);
      }
    }
    // Poisoned Player Friendly Fire against own Shadow Clones along railgun shot!
    if (!fromClone && (this.game.player?.poisonTimer || 0) > 0) {
      for (const c of this.getLivingClones()) {
        if (pointToSegmentDistSq(c.x, c.z, ox, oz, endX, endZ) <= (width * 0.6 + c.radius) ** 2) {
          if (this.damageClone(c, 1)) {
            this.game.spawnFloatingText(c.x, 2.0, c.z, '☠️ ¡FUEGO AMIGO!', 'heal');
          }
          if (c.applyShock) c.applyShock(weaponRef?.shockStacks || 1, {}, this.game);
        }
      }
    }
    for (const cr of dungeon.crates) {
      if (cr.alive && pointToSegmentDistSq(cr.x, cr.z, ox, oz, endX, endZ) <= (width * 0.55 + cr.radius) ** 2) {
        this.damageCrate(cr, damage);
      }
    }
    for (const tr of dungeon.trapManager.getDestructibleTraps()) {
      if (pointToSegmentDistSq(tr.x, tr.z, ox, oz, endX, endZ) <= (width * 0.55 + tr.radius) ** 2) {
        dungeon.trapManager.damageTrap(tr, damage, this.game);
      }
    }
    this.hitAlchemionRunesOnSegment(ox, oz, endX, endZ, width * 0.55, !fromClone);
    const st = dungeon.destructibleStructure;
    if (st && st.alive && pointToSegmentDistSq(st.x, st.z, ox, oz, endX, endZ) <= (width * 0.55 + st.radius) ** 2) {
      this.damageStructure(st, damage);
    }

    // Wall impact kinetic shockwave (+ electromagnetic blast on MK-III Gauss & MK-IV Égida!)
    const impX = endX - Math.cos(angle) * 0.35;
    const impZ = endZ - Math.sin(angle) * 0.35;
    this.spawnShockwave(impX, impZ, 1.9, railHex, 0.28);
    this.spawnParticles(impX, 1.0, impZ, railHex, 14, 7.0, 1.1);
    if (weaponRef?.blastRadius && weaponRef.blastRadius > 0) {
      this.explodeArea({
        x: impX,
        z: impZ,
        radius: weaponRef.blastRadius,
        damage: Math.max(10, Math.round(damage * 0.55)),
        stunDuration: 0.45,
        applyShockStacks: weaponRef.shockStacks || 1,
        knockback: weaponRef.blastKnockback || 0.65,
        impactDirX: Math.cos(angle),
        impactDirZ: Math.sin(angle),
        color: railHex,
        destroyCrates: true,
        critChance: critChance * 0.75,
        critMult,
        weaponRef,
        fromClone,
      });
    }
  }

  /**
   * Detonates a straight-flying rocket (`rocket_launcher`) upon hitting any enemy, crate, trap, structure or wall.
   */
  _detonateRocket(p) {
    const color = p.weaponRef?.trailColor || p.core.material.color.getHex();
    const radius = p.explosiveRadius || 2.75;
    const blastKb = p.blastKnockback || p.weaponRef?.blastKnockback || 3.6;
    const spd = Math.hypot(p.vx, p.vz);
    const impactDirX = spd > 0.01 ? p.vx / spd : 0;
    const impactDirZ = spd > 0.01 ? p.vz / spd : 0;
    this.explodeArea({
      x: p.x,
      z: p.z,
      radius,
      damage: p.damage,
      stunDuration: p.stunDuration || 0,
      knockback: blastKb,
      impactDirX,
      impactDirZ,
      color,
      destroyCrates: true,
      leavesEmbers: Boolean(p.leavesEmbers),
      applyBurnDuration: p.burnDuration > 0 ? p.burnDuration : p.leavesEmbers ? 3.5 : 0,
      emberDuration: 3.4,
      critChance: p.critChance,
      critMult: p.critMult,
      weaponRef: p.weaponRef,
      ascendedFx: p.ascendedFx,
      fromClone: Boolean(p.fromClone),
    });
    if (blastKb >= 3.5) {
      // Extra crisp kinetic pressure ring signaling heavy rocket knockback wave!
      this.spawnShockwave(p.x, p.z, radius * 1.16, 0xfff3d1, 0.26);
    }
    this.game.sound.playExplosion(radius >= 3.5);
    if (!p.fromClone) this.game.addShake(radius >= 3.5 ? 0.44 : 0.30);

    // Hellfire cluster submunitions fanning outward from rocket impact!
    if (p.clusterBombs > 0) {
      const halfW = ((this._getArena().cols || 15) * TILE_SIZE) * 0.5 - TILE_SIZE * 0.85;
      const halfH = ((this._getArena().rows || 11) * TILE_SIZE) * 0.5 - TILE_SIZE * 0.85;
      const clusterKb = p.clusterKnockback || p.weaponRef?.clusterKnockback || 2.2;
      for (let c = 0; c < p.clusterBombs; c++) {
        const ang = (c / p.clusterBombs) * Math.PI * 2 + randRange(-0.25, 0.25);
        const dist = randRange(1.8, 3.0);
        const tx = Math.max(-halfW, Math.min(halfW, p.x + Math.cos(ang) * dist));
        const tz = Math.max(-halfH, Math.min(halfH, p.z + Math.sin(ang) * dist));
        this.launchParabolicBomb({
          startX: p.x,
          startZ: p.z,
          targetX: tx,
          targetZ: tz,
          damage: Math.max(12, Math.round(p.damage * 0.45)),
          radius: 1.9,
          knockback: clusterKb,
          flightTime: 0.34,
          color: 0xff6b2b,
          leavesEmbers: Boolean(p.leavesEmbers),
          emberDuration: 2.8,
          clusterBombs: 0,
          critChance: p.critChance * 0.75,
          critMult: p.critMult,
          weaponRef: p.weaponRef,
          fromClone: Boolean(p.fromClone),
        });
      }
    }
  }

  launchParabolicBomb(cfg) {
    const ascFx = Boolean(cfg.ascendedFx);
    const sv = cfg.skinVfx || null;
    const isSolarCorona = sv?.bombStyle === 'solar_corona';
    const svPrimary = sv ? sv.primaryHex ?? sv.primary ?? 0xff9224 : null;
    const svSecondary = sv ? sv.secondaryHex ?? sv.secondary ?? 0xa855f7 : null;
    const coreRad = cfg.isMega ? (ascFx ? 0.66 : 0.58) : (ascFx ? 0.42 : 0.37);

    let mesh;
    if (isSolarCorona) {
      // V1 "SOLAR METEOR BOMB": Pitch-dark eclipsed Black-Sun core ringed in blazing solar-amber & violet corona rings!
      const g = new THREE.Group();
      const darkCore = addOutline(
        new THREE.Mesh(this._getUnitBombIcoGeo(), new THREE.MeshBasicMaterial({ color: sv.coreHex ?? 0x160a24 })),
        0.048 / coreRad,
        0xffa62b
      );
      darkCore.scale.setScalar(coreRad * 0.88);

      const amberRing = addOutline(
        new THREE.Mesh(this._getUnitBombRingGeo(), new THREE.MeshBasicMaterial({ color: svPrimary || 0xff9224 })),
        0.040 / coreRad,
        INK_HEX
      );
      amberRing.scale.setScalar(coreRad * 1.06);
      amberRing.rotation.x = Math.PI / 3;

      const violetRing = new THREE.Mesh(
        this._getUnitBombRingGeo(),
        new THREE.MeshBasicMaterial({ color: svSecondary || 0xa855f7 })
      );
      violetRing.scale.setScalar(coreRad * (cfg.isMega ? 1.24 : 1.14));
      violetRing.rotation.x = -Math.PI / 3.2;
      violetRing.rotation.y = Math.PI / 4;

      g.add(darkCore, amberRing, violetRing);
      if (cfg.isMega) {
        const goldCrown = new THREE.Mesh(
          this._getUnitBombRingGeo(),
          new THREE.MeshBasicMaterial({ color: 0xffe596 })
        );
        goldCrown.scale.setScalar(coreRad * 1.38);
        goldCrown.rotation.x = Math.PI / 2;
        g.add(goldCrown);
      }
      mesh = g;
    } else {
      const mat = new THREE.MeshBasicMaterial({ color: cfg.color || 0xff6b35 });
      const core = addOutline(
        new THREE.Mesh(this._getUnitBombIcoGeo(), mat),
        0.052 / coreRad,
        INK_HEX
      );
      core.scale.setScalar(coreRad);

      mesh = core;
      if (ascFx || sv) {
        // Crowned Solar-Magma or Eclipse Plasma Meteor with spinning golden/violet ring
        const g = new THREE.Group();
        const ringMat = new THREE.MeshBasicMaterial({ color: sv ? svSecondary : 0xffe57f });
        const ring = addOutline(
          new THREE.Mesh(this._getUnitBombRingGeo(), ringMat),
          0.04 / coreRad,
          INK_HEX
        );
        ring.scale.setScalar(coreRad);
        ring.rotation.x = Math.PI / 3;
        g.add(core, ring);
        mesh = g;
      }
    }

    mesh.position.set(cfg.startX, 1.2, cfg.startZ);
    this.scene.add(mesh);

    // Telegraph landing circle shadow on the ground (shared unit ring & circle geometries!)
    const shadow = new THREE.Group();
    const teleCol = cfg.isEnemy
      ? cfg.telegraphColor || 0xff2244
      : sv
      ? svSecondary
      : ascFx
      ? 0xffc83b
      : 0xff7b1c;
    const shadowMat = new THREE.MeshBasicMaterial({
      color: teleCol,
      transparent: true,
      opacity: cfg.isEnemy ? 0.82 : isSolarCorona ? 0.56 : ascFx ? 0.48 : 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bmPreviewMult = !cfg.isEnemy && this.game.player?.hasBlessing('blast_mastery') ? 1.25 : 1.0;
    const visualRad = cfg.radius * bmPreviewMult;
    const outerRing = new THREE.Mesh(this._getUnitRing84Geo(), shadowMat);
    shadow.add(outerRing);

    if (isSolarCorona && !cfg.isEnemy) {
      const innerGoldRing = new THREE.Mesh(
        this._getUnitRing84Geo(),
        new THREE.MeshBasicMaterial({
          color: 0xffcf54,
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      innerGoldRing.scale.setScalar(0.68);
      innerGoldRing.position.y = 0.01;
      shadow.add(innerGoldRing);
    }

    let innerFill = null;
    if (cfg.isEnemy) {
      const fillMat = new THREE.MeshBasicMaterial({
        color: cfg.color || 0xff3b54,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      innerFill = new THREE.Mesh(this._getUnitCircleGeo(), fillMat);
      innerFill.position.y = -0.01;
      innerFill.scale.setScalar(0.12);
      shadow.add(innerFill);
    }

    shadow.scale.setScalar(visualRad);
    shadow.position.set(cfg.targetX, 0.09, cfg.targetZ);
    this.scene.add(shadow);

    this.bombs.push({
      ...cfg,
      ascendedFx: ascFx,
      mesh,
      shadow,
      shadowMat,
      innerFill,
      t: 0,
      arcHeight: cfg.arcHeight ?? (cfg.isMega ? 5.6 : 3.8),
    });
  }

  explodeArea({
    x,
    z,
    radius,
    damage,
    stunDuration = 0,
    color = 0xff6b2b,
    destroyCrates = true,
    leavesEmbers = false,
    emberDuration = 3.5,
    applyBurnDuration = 0,
    applyFrostStacks = 0,
    forceFreeze = false,
    applyPoisonDuration = 0,
    applyShockStacks = 0,
    knockback = 0,
    knockbackFalloff = true,
    impactDirX = 0,
    impactDirZ = 0,
    critChance = 0.15,
    critMult = 1.8,
    isEnemy = false,
    hitsAll = false,
    shooterRef = null,
    weaponRef = null,
    ascendedFx = false,
    fromClone = false,
    triggerAlchemionRunes = true,
    skinVfx = null,
    isMega = false,
  }) {
    const player = this.game.player;
    // Blessing: Pólvora Divina (blast_mastery) — +25% radius & damage, +20% explosive knockback on player/clone blasts!
    if (!isEnemy && !hitsAll && player?.hasBlessing('blast_mastery')) {
      radius *= 1.25;
      damage = Math.max(1, Math.round(damage * 1.25));
      if (knockback > 0) knockback *= 1.2;
    }

    const isSolarCorona = skinVfx?.bombStyle === 'solar_corona';
    if (isSolarCorona) {
      // V1 "ECLIPSE MEGABOMB" Triple-Layered Violet-Amber-Gold Solar Corona Detonation!
      this.spawnShockwave(x, z, radius * 1.06, 0xa855f7, isMega ? 0.46 : 0.36);
      this.spawnShockwave(x, z, radius * 0.88, 0xff9224, isMega ? 0.40 : 0.32);
      this.spawnShockwave(x, z, radius * 0.56, 0xffe596, isMega ? 0.34 : 0.26);
      this.spawnParticles(x, 0.75, z, 0xa855f7, isMega ? 24 : 16, isMega ? 9.2 : 7.4, isMega ? 1.45 : 1.25);
      this.spawnParticles(x, 0.65, z, 0xff9224, isMega ? 22 : 16, isMega ? 8.2 : 6.8, isMega ? 1.38 : 1.22);
      this.spawnParticles(x, 0.90, z, 0xffe596, isMega ? 16 : 10, isMega ? 9.6 : 7.8, 1.15);
    } else {
      this.spawnShockwave(x, z, radius, color, 0.38);
      this.spawnParticles(x, 0.6, z, color, ascendedFx ? 22 : 18, 7.5, ascendedFx ? 1.4 : 1.3);
      if (ascendedFx) {
        this.spawnShockwave(x, z, radius * 0.72, 0xffe57f, 0.32);
        this.spawnParticles(x, 0.8, z, 0xfff2a6, 12, 8.8, 1.2);
      }
    }
    this.game.addShake(fromClone ? 0.14 : radius > 3.5 ? 0.52 : 0.28);

    const effBurn = applyBurnDuration > 0 ? applyBurnDuration : leavesEmbers ? 3.5 : 0;
    const dungeon = this._getArena();
    const playerPoisoned = !isEnemy && !hitsAll && !fromClone && (player?.poisonTimer || 0) > 0;

    if (isEnemy || hitsAll) {
      if (player.alive && dist2D(x, z, player.x, player.z) <= radius + player.radius * 0.75) {
        if (damage > 0) player.takeHit(this.game, hitsAll);
        if (knockback > 0 && !player.leapState && !player.dashState) {
          const ang = dist2D(x, z, player.x, player.z) > 0.05 ? angleBetween(x, z, player.x, player.z) : 0;
          player.x += Math.cos(ang) * knockback;
          player.z += Math.sin(ang) * knockback;
          dungeon.resolveEntityCollision(player, player.radius);
        }
        if (effBurn > 0) player.applyBurn(effBurn, this.game);
        if (forceFreeze || applyFrostStacks > 0) {
          player.applyFrost(applyFrostStacks || 1, { forceFreeze }, this.game);
        }
        if (applyPoisonDuration > 0) player.applyPoison(applyPoisonDuration, this.game);
        if (applyShockStacks > 0) player.applyShock(applyShockStacks, {}, this.game);
      }
      for (const c of this.getLivingClones()) {
        if (dist2D(x, z, c.x, c.z) <= radius + c.radius * 0.8) {
          if (damage > 0) this.damageClone(c, 1);
          if (knockback > 0 && c.alive) {
            const ang = dist2D(x, z, c.x, c.z) > 0.05 ? angleBetween(x, z, c.x, c.z) : 0;
            c.x += Math.cos(ang) * knockback;
            c.z += Math.sin(ang) * knockback;
            dungeon.resolveEntityCollision(c, c.radius);
          }
          if (c.alive) {
            if (effBurn > 0 && c.applyBurn) c.applyBurn(effBurn, this.game);
            if ((forceFreeze || applyFrostStacks > 0) && c.applyFrost) {
              c.applyFrost(applyFrostStacks || 1, { forceFreeze }, this.game);
            }
            if (applyPoisonDuration > 0 && c.applyPoison) c.applyPoison(applyPoisonDuration, this.game);
            if (applyShockStacks > 0 && c.applyShock) c.applyShock(applyShockStacks, {}, this.game);
          }
        }
      }
      if (this.turrets && this.turrets.length > 0 && damage > 0) {
        for (const tr of this.getLivingTurrets()) {
          if (dist2D(x, z, tr.x, tr.z) <= radius + tr.radius * 0.85) {
            this.damageTurret(tr, 1);
          }
        }
      }
      const pet = this.game.pet;
      if (pet && pet.isTargetable() && damage > 0 && dist2D(x, z, pet.x, pet.z) <= radius + pet.radius * 0.85) {
        pet.takeHit(this.game, 1);
      }
      if (isEnemy && !hitsAll) {
        if (leavesEmbers) {
          this._spawnEmberPatch(x, z, Math.max(1.65, radius * 0.75), emberDuration, ascendedFx, true, false);
        }
        return;
      }
    } else if (playerPoisoned) {
      // Poisoned Player Friendly Fire: player explosions hurt own Shadow Clones!
      for (const c of this.getLivingClones()) {
        if (dist2D(x, z, c.x, c.z) <= radius + c.radius * 0.8) {
          if (this.damageClone(c, 1)) {
            this.game.spawnFloatingText(c.x, 2.0, c.z, '☠️ ¡FUEGO AMIGO!', 'heal');
          }
          if (c.alive && effBurn > 0 && c.applyBurn) c.applyBurn(effBurn, this.game);
          if (c.alive && applyShockStacks > 0 && c.applyShock) c.applyShock(applyShockStacks, {}, this.game);
        }
      }
    }

    let killedCount = 0;
    const hasImpactDir = Math.hypot(impactDirX, impactDirZ) > 0.05;
    for (const t of this._getAllLivingTargets()) {
      if (shooterRef && t === shooterRef) continue;
      const dist = dist2D(x, z, t.x, t.z);
      if (dist <= radius + t.radius) {
        if (damage > 0) {
          const effDmg = isEnemy && t.isBoss ? Math.max(1, Math.round(damage * 0.5)) : damage;
          if (this.damageTarget(t, effDmg, isEnemy ? 0 : critChance, critMult, weaponRef, 1.0, fromClone)) {
            killedCount++;
          }
        }
        if (t.alive) {
          if (stunDuration > 0 && t.applyStun) t.applyStun(stunDuration);
          if (effBurn > 0 && t.applyBurn) t.applyBurn(effBurn, this.game);
          if ((forceFreeze || applyFrostStacks > 0) && t.applyFrost) {
            t.applyFrost(applyFrostStacks || 1, { forceFreeze }, this.game);
          }
          if (applyPoisonDuration > 0 && t.applyPoison) t.applyPoison(applyPoisonDuration, this.game);
          if (applyShockStacks > 0 && t.applyShock) t.applyShock(applyShockStacks, {}, this.game);
          if (knockback > 0) {
            // Compute radial outward push; on dead-center rocket hits, bias toward rocket travel vector!
            let dirX = t.x - x;
            let dirZ = t.z - z;
            const dLen = Math.hypot(dirX, dirZ);
            if (dLen > 0.05) {
              dirX /= dLen;
              dirZ /= dLen;
              if (hasImpactDir && dLen < 0.45) {
                const w = 1 - dLen / 0.45;
                dirX = dirX * (1 - w) + impactDirX * w;
                dirZ = dirZ * (1 - w) + impactDirZ * w;
              }
            } else if (hasImpactDir) {
              dirX = impactDirX;
              dirZ = impactDirZ;
            } else {
              dirX = 1;
              dirZ = 0;
            }
            const falloff = knockbackFalloff
              ? Math.max(0.58, 1 - (dist / Math.max(0.5, radius + t.radius)) * 0.42)
              : 1.0;
            const effKb = knockback * falloff * (fromClone ? 0.65 : 1.0);
            if (t.applyKnockback) {
              t.applyKnockback(dirX, dirZ, effKb, dungeon, this.game);
            } else if (!t.isBoss) {
              const norm = Math.hypot(dirX, dirZ) || 1;
              t.x += (dirX / norm) * effKb;
              t.z += (dirZ / norm) * effKb;
              dungeon.resolveEntityCollision(t, t.radius);
            }
          }
        }
      }
    }

    if (destroyCrates) {
      for (const cr of dungeon.crates) {
        if (cr.alive && dist2D(x, z, cr.x, cr.z) <= radius + cr.radius) {
          this.damageCrate(cr, Math.max(20, damage));
        }
      }
      for (const tr of dungeon.trapManager.getDestructibleTraps()) {
        if (tr.alive && dist2D(x, z, tr.x, tr.z) <= radius + tr.radius) {
          dungeon.trapManager.damageTrap(tr, Math.max(20, damage), this.game);
        }
      }
      const expSt = dungeon.destructibleStructure;
      if (expSt && expSt.alive && dist2D(x, z, expSt.x, expSt.z) <= radius + expSt.radius) {
        this.damageStructure(expSt, Math.max(20, damage));
      }
    }

    if (triggerAlchemionRunes) {
      this.hitAlchemionRunesInRadius(x, z, radius, !isEnemy && !fromClone);
    }

    if (leavesEmbers) {
      this._spawnEmberPatch(
        x,
        z,
        isMega ? radius : Math.max(1.8, radius * 0.72),
        emberDuration,
        ascendedFx,
        Boolean(isEnemy),
        Boolean(hitsAll),
        skinVfx,
        Boolean(isMega)
      );
    }

    return killedCount;
  }

  /**
   * Unified detonation effect for ALL 4 Unstable Runes (floor Traps, Rune-Bearer Leapers, Overcharged Elites, & Alchemion's Forged Runes!):
   * - 'fire':    knockback + Burn blast (3.1m / 3.7m OC) + Fire Pool (3.0m 6.0s / 3.6m 7.0s OC)
   * - 'ice':     instant close Freeze blast (2.85m / 3.4m OC) + 6 Ice Shards (60°) or 8 Ice Shards (45° OC)
   * - 'poison':  instant Poison (3.6m / 4.2m OC, 6.0s) + Poison Cloud (3.5m 5.5s / 4.2m 6.5s OC)
   * - 'thunder': Thunder Storm (4.6m 4.2s @ 0.38s / 5.4m 5.0s @ 0.28s OC) calling sky-lightning bolts (+1 Shock, 4 = Rooted!)
   * When `opts.safeForPlayer === true` (Alchemion's Forged Runes), player & clones are 100% immune!
   */
  detonateUnstableRuneEffect(element, x, z, biomeIdx = 0, overcharged = false, opts = {}) {
    const g = this.game;
    const {
      safeForPlayer = false,
      dmgMult = 1.0,
      radiusMult = 1.0,
      critChance = 0.12,
      ascended = false,
    } = opts;

    // Alchemion Passive ("Catalizador Rúnico"): ANY Unstable Rune detonation (own, dungeon trap, or Rune-Bearer)
    // restores +15 Mana & grants +18% movement speed for 2.5s!
    if (g.player && g.player.alive && g.player.godId === 'alchemion') {
      g.player.onUnstableRuneDetonated(g);
    }

    let killedCount = 0;

    if (element === 'fire') {
      g.sound.playExplosion(true);
      g.spawnFloatingText(
        x,
        2.2,
        z,
        safeForPlayer
          ? overcharged
            ? '⚗️🔥 ¡RUNA SUPREMA DE FUEGO!'
            : '⚗️🔥 ¡RUNA DE FUEGO!'
          : overcharged
          ? '🔥 ¡RUNA SUPREMA DE FUEGO!'
          : '🔥 ¡RUNA DE FUEGO!',
        'player-dmg'
      );
      killedCount += this.explodeArea({
        x,
        z,
        radius: (overcharged ? 3.7 : 3.1) * radiusMult,
        damage: Math.round(((overcharged ? 56 : 46) + biomeIdx * (overcharged ? 16 : 14)) * dmgMult),
        color: 0xff5400,
        destroyCrates: true,
        hitsAll: !safeForPlayer,
        isEnemy: false,
        ascendedFx: ascended,
        triggerAlchemionRunes: Boolean(ascended),
        applyBurnDuration: overcharged ? 4.2 : 3.5,
        knockback: overcharged ? 2.55 : 2.15,
        critChance,
        critMult: 1.55,
      });
      this.spawnHazardZone('fire', x, z, (overcharged ? 3.6 : 3.0) * radiusMult, overcharged ? 7.0 : 6.0, {
        safeForPlayer,
        ascendedFx: ascended,
        dmgMult,
      });
    } else if (element === 'ice') {
      g.sound.playFreeze();
      g.spawnFloatingText(
        x,
        2.2,
        z,
        safeForPlayer
          ? overcharged
            ? '⚗️❄️ ¡RUNA SUPREMA DE HIELO!'
            : '⚗️❄️ ¡RUNA DE HIELO!'
          : overcharged
          ? '❄️ ¡RUNA SUPREMA DE HIELO!'
          : '❄️ ¡RUNA DE HIELO!',
        'shield'
      );
      killedCount += this.explodeArea({
        x,
        z,
        radius: (overcharged ? 3.4 : 2.85) * radiusMult,
        damage: Math.round(((overcharged ? 36 : 28) + biomeIdx * (overcharged ? 12 : 10)) * dmgMult),
        color: 0x7ef5ff,
        destroyCrates: true,
        hitsAll: !safeForPlayer,
        isEnemy: false,
        ascendedFx: ascended,
        triggerAlchemionRunes: Boolean(ascended),
        forceFreeze: true,
        critChance,
        critMult: 1.55,
      });
      const shardCount = overcharged ? 8 : 6;
      const shardSpeed = overcharged ? 13.8 : 12.8;
      const shardDmg = Math.round(((overcharged ? 32 : 26) + biomeIdx * 8) * dmgMult);
      for (let i = 0; i < shardCount; i++) {
        const ang = (i / shardCount) * Math.PI * 2;
        this.spawnProjectile({
          x: x + Math.cos(ang) * 0.72,
          z: z + Math.sin(ang) * 0.72,
          vx: Math.cos(ang) * shardSpeed,
          vz: Math.sin(ang) * shardSpeed,
          radius: overcharged ? 0.29 : 0.27,
          life: overcharged ? 2.1 : 1.9,
          fromPlayer: safeForPlayer,
          hitsAll: !safeForPlayer,
          hitsEnemies: true,
          damage: shardDmg,
          critChance: safeForPlayer ? critChance : 0,
          slowDuration: 2.6,
          frostStacks: 1,
          color: 0x7ef5ff,
          trailColor: ascended ? 0xffe57f : 0xd9fbff,
          ascendedFx: ascended,
        });
      }
    } else if (element === 'poison') {
      g.sound.playPoison();
      g.spawnFloatingText(
        x,
        2.2,
        z,
        safeForPlayer
          ? overcharged
            ? '⚗️☠️ ¡RUNA SUPREMA DE VENENO!'
            : '⚗️☠️ ¡RUNA DE VENENO!'
          : overcharged
          ? '☠️ ¡RUNA SUPREMA DE VENENO!'
          : '☠️ ¡RUNA DE VENENO!',
        'heal'
      );
      const blastR = (overcharged ? 4.2 : 3.6) * radiusMult;
      this.spawnShockwave(x, z, blastR, 0x56f07a, 0.44);
      this.spawnParticles(x, 0.9, z, 0x56f07a, overcharged ? 22 : 18, 6.6, 1.2);
      this.spawnParticles(x, 1.1, z, 0xb75cff, overcharged ? 16 : 12, 5.8, 1.05);
      if (!safeForPlayer) {
        const player = g.player;
        if (player && player.alive && dist2D(x, z, player.x, player.z) <= blastR) {
          player.applyPoison(6.0, g);
        }
        for (const c of this.getLivingClones()) {
          if (dist2D(x, z, c.x, c.z) <= blastR && c.applyPoison) {
            c.applyPoison(6.0, g);
          }
        }
      }
      const instantPoisonDmg = safeForPlayer ? Math.round((22 + biomeIdx * 8) * dmgMult) : 0;
      for (const e of g.enemyManager.enemies) {
        if (e.alive && dist2D(x, z, e.x, e.z) <= blastR + e.radius) {
          if (instantPoisonDmg > 0 && this.damageTarget(e, instantPoisonDmg, critChance, 1.5, null)) {
            killedCount++;
          }
          if (e.alive && e.applyPoison) e.applyPoison(6.0, g);
        }
      }
      if (g.bossController.boss && g.bossController.boss.alive) {
        const b = g.bossController.boss;
        if (dist2D(x, z, b.x, b.z) <= blastR + b.radius) {
          if (instantPoisonDmg > 0 && this.damageTarget(b, instantPoisonDmg, critChance, 1.5, null)) {
            killedCount++;
          }
          if (b.alive && b.applyPoison) b.applyPoison(6.0, g);
        }
      }
      this.spawnHazardZone('poison', x, z, (overcharged ? 4.2 : 3.5) * radiusMult, overcharged ? 6.5 : 5.5, {
        safeForPlayer,
        ascendedFx: ascended,
        dmgMult,
      });
    } else if (element === 'thunder') {
      g.sound.playThunderStrike(true);
      g.spawnFloatingText(
        x,
        2.2,
        z,
        safeForPlayer
          ? overcharged
            ? '⚗️⚡ ¡RUNA SUPREMA DE TRUENO!'
            : '⚗️⚡ ¡RUNA DE TRUENO!'
          : overcharged
          ? '⚡ ¡RUNA SUPREMA DE TRUENO!'
          : '⚡ ¡RUNA DE TRUENO!',
        'info'
      );
      const stormR = (overcharged ? 5.4 : 4.6) * radiusMult;
      this.spawnShockwave(x, z, stormR, 0x38d9ff, 0.46);
      this.spawnParticles(x, 1.0, z, 0xffe57f, overcharged ? 22 : 18, 7.2, 1.2);
      if (safeForPlayer) {
        // Immediate opening sky-bolt burst at center for crisp impact feel when Alchemion triggers a Thunder Rune!
        killedCount += this.explodeArea({
          x,
          z,
          radius: 2.6 * radiusMult,
          damage: Math.round(((overcharged ? 36 : 26) + biomeIdx * 8) * dmgMult),
          color: 0x38d9ff,
          destroyCrates: true,
          hitsAll: false,
          isEnemy: false,
          ascendedFx: ascended,
          triggerAlchemionRunes: Boolean(ascended),
          applyShockStacks: 1,
          critChance,
          critMult: 1.55,
        });
      }
      this.spawnHazardZone('thunder', x, z, stormR, overcharged ? 5.0 : 4.2, {
        strikeInterval: overcharged ? 0.28 : 0.38,
        safeForPlayer,
        ascendedFx: ascended,
        dmgMult,
      });
    }

    return killedCount;
  }

  /**
   * Spawns a 0.55s blinking warning core + expanding danger ring dropped when a Rune-Bearer Leaper dies,
   * then triggers `detonateUnstableRuneEffect` (hitsAll: hurts both Player and nearby Enemies!).
   */
  spawnPendingRuneDetonation(element, x, z, biomeIdx = 0, delay = 0.55, overcharged = false) {
    const pal =
      element === 'ice'
        ? {
            core: 0x7ef5ff,
            ring: 0xd9fbff,
            r: overcharged ? 3.4 : 2.85,
            label: overcharged ? '❄️ ¡RUNA SUPREMA!' : '❄️ ¡RUNA INESTABLE!',
            style: 'shield',
          }
        : element === 'poison'
        ? {
            core: 0x56f07a,
            ring: 0xc77dff,
            r: overcharged ? 4.2 : 3.5,
            label: overcharged ? '☠️ ¡RUNA SUPREMA!' : '☠️ ¡RUNA INESTABLE!',
            style: 'heal',
          }
        : element === 'thunder'
        ? {
            core: 0x38d9ff,
            ring: 0xffe57f,
            r: overcharged ? 5.4 : 4.2,
            label: overcharged ? '⚡ ¡RUNA SUPREMA!' : '⚡ ¡RUNA INESTABLE!',
            style: 'info',
          }
        : {
            core: 0xff5400,
            ring: 0xffe066,
            r: overcharged ? 3.7 : 3.1,
            label: overcharged ? '🔥 ¡RUNA SUPREMA!' : '🔥 ¡RUNA INESTABLE!',
            style: 'player-dmg',
          };

    const grp = new THREE.Group();
    const core = addOutline(
      new THREE.Mesh(
        new THREE.OctahedronGeometry(overcharged ? 0.52 : 0.42, 0),
        new THREE.MeshBasicMaterial({ color: pal.core })
      ),
      0.04,
      INK_HEX
    );
    core.position.y = 0.66;

    if (overcharged) {
      const goldBand = addOutline(
        new THREE.Mesh(
          new THREE.TorusGeometry(0.62, 0.055, 5, 12),
          new THREE.MeshBasicMaterial({ color: 0xffd15c })
        ),
        0.024,
        INK_HEX
      );
      goldBand.rotation.x = Math.PI / 3;
      core.add(goldBand);
    }

    const ringMat = new THREE.MeshBasicMaterial({
      color: overcharged ? 0xffd15c : pal.ring,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(pal.r * 0.88, pal.r, 28), ringMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.08;

    const fillMat = new THREE.MeshBasicMaterial({
      color: pal.core,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fill = new THREE.Mesh(new THREE.CircleGeometry(pal.r, 24), fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = 0.07;
    fill.scale.setScalar(0.15);

    grp.add(core, outerRing, fill);
    grp.position.set(x, 0, z);
    this.scene.add(grp);

    this.game.sound.playTrapWarning();
    this.game.spawnFloatingText(x, 2.1, z, pal.label, pal.style);

    this.pendingRuneBlasts.push({
      element,
      x,
      z,
      biomeIdx,
      overcharged,
      timer: delay,
      maxDelay: delay,
      mesh: grp,
      core,
      outerRing,
      fill,
      ringMat,
      fillMat,
    });
  }

  // ==================== ALCHEMION FORGED UNSTABLE RUNES (ALLIED, SAFE FOR PLAYER!) ====================

  /**
   * Lobs an allied Forged Unstable Rune through the air in a parabolic Thrower-style arc (crossing walls/pits)
   * with an allied emerald/gold landing marker ring on the floor. On touchdown it plants cleanly via spawnAlchemionRune!
   */
  launchAlchemionRune({
    element = 'fire',
    startX,
    startZ,
    targetX,
    targetZ,
    flightTime = 0.45,
    arcHeight = 3.6,
    life = 5.5,
    dmgMult = 1.0,
    catalystBoost = 1.0,
    overcharged = false,
    ascended = false,
    critChance = 0.14,
  }) {
    const dungeon = this._getArena();
    const pos = { x: targetX, z: targetZ };
    if (!dungeon.galleryBounds && dungeon.cols && dungeon.rows) {
      const halfW = (dungeon.cols * TILE_SIZE) / 2 - TILE_SIZE - 0.9;
      const halfH = (dungeon.rows * TILE_SIZE) / 2 - TILE_SIZE - 0.9;
      pos.x = Math.max(-halfW, Math.min(halfW, pos.x));
      pos.z = Math.max(-halfH, Math.min(halfH, pos.z));
    }
    dungeon.resolveEntityCollision(pos, 0.72);
    dungeon.resolveEntityCollision(pos, 0.72);

    const pal =
      element === 'ice'
        ? { core: 0x7ef5ff, ring: 0xd9fbff }
        : element === 'poison'
        ? { core: 0x56f07a, ring: 0xc77dff }
        : element === 'thunder'
        ? { core: 0x38d9ff, ring: 0xffe57f }
        : { core: 0xff5400, ring: 0xffe066 };

    // Airborne spinning Rune Crystal + orbital ring(s)
    const mesh = new THREE.Group();
    const crystalGeo =
      element === 'poison'
        ? new THREE.DodecahedronGeometry(overcharged ? 0.42 : 0.35, 0)
        : new THREE.OctahedronGeometry(overcharged ? 0.44 : 0.36, 0);
    const crystal = addOutline(
      new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: pal.core })),
      0.036,
      INK_HEX
    );
    const orbRing = addOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(overcharged ? 0.50 : 0.44, 0.044, 5, 12),
        new THREE.MeshBasicMaterial({ color: pal.ring })
      ),
      0.02,
      INK_HEX
    );
    orbRing.rotation.x = Math.PI / 3;
    mesh.add(crystal, orbRing);

    if (overcharged || ascended) {
      const goldRing = addOutline(
        new THREE.Mesh(
          new THREE.TorusGeometry(0.58, 0.04, 5, 12),
          new THREE.MeshBasicMaterial({ color: 0xffd15c })
        ),
        0.02,
        INK_HEX
      );
      goldRing.rotation.set(Math.PI / 2, Math.PI / 4, 0);
      mesh.add(goldRing);
    }

    mesh.position.set(startX, 1.25, startZ);
    this.scene.add(mesh);

    // Allied landing target marker ring on the floor (emerald-gold safety rim + filling core!)
    const marker = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: ascended ? 0xffe57f : 0x3ef0be,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.02, 24), ringMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.07;

    const fillMat = new THREE.MeshBasicMaterial({
      color: pal.core,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fill = new THREE.Mesh(new THREE.CircleGeometry(0.84, 20), fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = 0.06;
    fill.scale.setScalar(0.15);

    marker.add(outerRing, fill);
    marker.position.set(pos.x, 0, pos.z);
    this.scene.add(marker);

    this.spawnParticles(startX, 1.2, startZ, pal.core, 6, 3.8, 0.75);

    const flying = {
      element,
      startX,
      startZ,
      targetX: pos.x,
      targetZ: pos.z,
      t: 0,
      flightTime: Math.max(0.18, flightTime),
      arcHeight,
      life,
      dmgMult,
      catalystBoost,
      overcharged: Boolean(overcharged),
      ascended: Boolean(ascended),
      critChance,
      trailTimer: 0,
      color: pal.core,
      mesh,
      marker,
      fill,
    };
    this.flyingAlchemionRunes.push(flying);
    return flying;
  }

  _updateFlyingAlchemionRunes(dt) {
    if (this.flyingAlchemionRunes.length === 0) return;
    for (let i = this.flyingAlchemionRunes.length - 1; i >= 0; i--) {
      const fr = this.flyingAlchemionRunes[i];
      fr.t += dt;
      const p = Math.min(1, fr.t / fr.flightTime);

      const x = fr.startX + (fr.targetX - fr.startX) * p;
      const z = fr.startZ + (fr.targetZ - fr.startZ) * p;
      const y = 1.25 * (1 - p) + 0.65 * p + Math.sin(p * Math.PI) * fr.arcHeight;

      fr.mesh.position.set(x, y, z);
      fr.mesh.rotation.x += dt * 7.5;
      fr.mesh.rotation.y += dt * 9.0;
      fr.fill.scale.setScalar(0.18 + p * 0.82);

      fr.trailTimer -= dt;
      if (fr.trailTimer <= 0) {
        fr.trailTimer = 0.045;
        this.spawnParticles(x, y, z, fr.color, 1, 1.4, 0.55);
      }

      if (p >= 1) {
        this.scene.remove(fr.mesh);
        this._disposeObject(fr.mesh);
        this.scene.remove(fr.marker);
        this._disposeObject(fr.marker);
        this.flyingAlchemionRunes.splice(i, 1);

        // Clean touchdown planting (no landing damage — ready to shoot/Catalyze or auto-detonate!)
        this.game.sound.playManaPickup?.();
        this.spawnAlchemionRune({
          element: fr.element,
          x: fr.targetX,
          z: fr.targetZ,
          life: fr.life,
          dmgMult: fr.dmgMult,
          catalystBoost: fr.catalystBoost,
          overcharged: fr.overcharged,
          ascended: fr.ascended,
          critChance: fr.critChance,
        });
      }
    }
  }

  /**
   * Plants an allied Forged Unstable Rune created by ALCHEMION's Runa Forjada ability.
   * Detonates immediately when hit by ANY player or enemy attack, or auto-detonates after `life` seconds.
   * Always safe for the player & allied clones (wild dungeon runes still affect Alchemion normally!).
   */
  spawnAlchemionRune({
    element = 'fire',
    x,
    z,
    life = 5.5,
    dmgMult = 1.0,
    catalystBoost = 1.0,
    overcharged = false,
    ascended = false,
    critChance = 0.14,
  }) {
    const dungeon = this._getArena();
    const pos = { x, z };
    if (!dungeon.galleryBounds && dungeon.cols && dungeon.rows) {
      const halfW = (dungeon.cols * TILE_SIZE) / 2 - TILE_SIZE - 0.9;
      const halfH = (dungeon.rows * TILE_SIZE) / 2 - TILE_SIZE - 0.9;
      pos.x = Math.max(-halfW, Math.min(halfW, pos.x));
      pos.z = Math.max(-halfH, Math.min(halfH, pos.z));
    }
    dungeon.resolveEntityCollision(pos, 0.72);
    dungeon.resolveEntityCollision(pos, 0.72);

    const pal =
      element === 'ice'
        ? { core: 0x7ef5ff, ring: 0xd9fbff, icon: '❄️', name: 'Hielo', style: 'shield' }
        : element === 'poison'
        ? { core: 0x56f07a, ring: 0xc77dff, icon: '☠️', name: 'Veneno', style: 'heal' }
        : element === 'thunder'
        ? { core: 0x38d9ff, ring: 0xffe57f, icon: '⚡', name: 'Trueno', style: 'info' }
        : { core: 0xff5400, ring: 0xffe066, icon: '🔥', name: 'Fuego', style: 'player-dmg' };

    const grp = new THREE.Group();

    // Allied emerald-gold octagonal pedestal distinguishing Forged Runes from wild dungeon traps!
    const ped = addOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.80, 0.20, 8),
        new THREE.MeshBasicMaterial({ color: ascended ? 0xe8b648 : 0x1a7f6b })
      ),
      0.032,
      INK_HEX
    );
    ped.position.y = 0.10;

    // Bright allied emerald/gold outer safety halo on ground
    const safeRingMat = new THREE.MeshBasicMaterial({
      color: ascended ? 0xffe57f : 0x3ef0be,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const safeRing = new THREE.Mesh(new THREE.RingGeometry(0.90, 1.06, 24), safeRingMat);
    safeRing.rotation.x = -Math.PI / 2;
    safeRing.position.y = 0.06;

    // Shrinking fuse fill showing remaining auto-detonation time
    const fillMat = new THREE.MeshBasicMaterial({
      color: pal.core,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fill = new THREE.Mesh(new THREE.CircleGeometry(0.90, 20), fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = 0.05;

    // Floating outlined elemental rune crystal
    const crystalGeo =
      element === 'poison'
        ? new THREE.DodecahedronGeometry(overcharged ? 0.44 : 0.38, 0)
        : new THREE.OctahedronGeometry(overcharged ? 0.48 : 0.40, 0);
    const crystal = addOutline(
      new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: pal.core })),
      0.038,
      INK_HEX
    );
    crystal.position.y = 0.82;

    const ring = addOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(overcharged ? 0.54 : 0.48, 0.048, 5, 12),
        new THREE.MeshBasicMaterial({ color: pal.ring })
      ),
      0.022,
      INK_HEX
    );
    ring.position.y = 0.82;
    ring.rotation.x = Math.PI / 3;

    let ring2 = null;
    if (overcharged || ascended) {
      ring2 = addOutline(
        new THREE.Mesh(
          new THREE.TorusGeometry(0.64, 0.045, 5, 14),
          new THREE.MeshBasicMaterial({ color: 0xffd15c })
        ),
        0.022,
        INK_HEX
      );
      ring2.position.y = 0.82;
      ring2.rotation.set(Math.PI / 2, Math.PI / 4, 0);
      grp.add(ring2);
    }

    grp.add(ped, safeRing, fill, crystal, ring);
    grp.position.set(pos.x, 0, pos.z);
    this.scene.add(grp);

    this.spawnShockwave(pos.x, pos.z, 1.5, ascended ? 0xffe57f : pal.core, 0.24);
    this.spawnParticles(pos.x, 0.7, pos.z, pal.core, 10, 4.6, 0.9);
    this.game.spawnFloatingText(pos.x, 2.0, pos.z, `⚗️ ${pal.icon} Runa ${pal.name}`, pal.style);

    const rune = {
      alive: true,
      element,
      x: pos.x,
      z: pos.z,
      radius: 0.94,
      life,
      maxLife: life,
      dmgMult,
      catalystBoost,
      overcharged: Boolean(overcharged),
      ascended: Boolean(ascended),
      critChance,
      mesh: grp,
      crystal,
      ring,
      ring2,
      fill,
      safeRingMat,
      fillMat,
      animTime: 0,
    };
    this.alchemionRunes.push(rune);
    return rune;
  }

  damageAlchemionRune(rune, dmg = 1, fromPlayer = true) {
    if (!rune || !rune.alive) return false;
    rune.alive = false;
    const idx = this.alchemionRunes.indexOf(rune);
    if (idx !== -1) this.alchemionRunes.splice(idx, 1);
    this.scene.remove(rune.mesh);
    this._disposeObject(rune.mesh);
    this._detonateAlchemionRune(rune, fromPlayer);
    return true;
  }

  _detonateAlchemionRune(rune, fromPlayer = false) {
    if (rune.detonated) return;
    rune.detonated = true;
    rune.alive = false;
    const rIdx = this.alchemionRunes.indexOf(rune);
    if (rIdx !== -1) this.alchemionRunes.splice(rIdx, 1);

    const g = this.game;
    const player = g.player;
    const boosted = fromPlayer && rune.catalystBoost > 1.01;
    const effDmgMult = rune.dmgMult * (boosted ? rune.catalystBoost : 1.0);
    const effRadiusMult = boosted ? rune.catalystBoost : 1.0;

    if (boosted) {
      g.spawnFloatingText(rune.x, 2.55, rune.z, '✨ ¡CATALIZADA +35%!', 'crit');
      this.spawnShockwave(rune.x, rune.z, 2.4, 0xffe57f, 0.28);
    }

    const kills = this.detonateUnstableRuneEffect(
      rune.element,
      rune.x,
      rune.z,
      g.biomeIndex || 0,
      rune.overcharged,
      {
        safeForPlayer: true,
        dmgMult: effDmgMult,
        radiusMult: effRadiusMult,
        critChance: rune.critChance,
        ascended: rune.ascended,
      }
    );

    // Supreme Ascension: Reacción en Cadena (triggers nearby Forged & Wild Unstable Runes within 4.8m!)
    // + restores +1 Shield if the detonation slew an enemy!
    if (rune.ascended) {
      for (const other of [...this.alchemionRunes]) {
        if (other.alive && dist2D(rune.x, rune.z, other.x, other.z) <= 4.8) {
          this.damageAlchemionRune(other, 1, fromPlayer);
        }
      }
      for (const tr of g.dungeon.trapManager.getDestructibleTraps()) {
        if (tr.alive && tr.type?.startsWith('unstable_') && tr.type?.endsWith('_rune') && dist2D(rune.x, rune.z, tr.x, tr.z) <= 4.8) {
          g.dungeon.trapManager.damageTrap(tr, 999, g);
        }
      }
      if (kills > 0 && player && player.alive && player.alchemionShieldKillCd <= 0) {
        if (player.healShield(1) > 0) {
          player.alchemionShieldKillCd = 1.5;
          g.sound.playShieldRegen();
          g.spawnFloatingText(player.x, 2.35, player.z, '+1 ESCUDO ⚗️', 'shield');
        }
      }
    }
  }

  hitAlchemionRunesInCone(ox, oz, aimAngle, range, halfArc, fromPlayer = true) {
    if (this.alchemionRunes.length === 0) return;
    for (const ar of [...this.alchemionRunes]) {
      if (!ar.alive) continue;
      if (isPointInCone(ox, oz, aimAngle, range, halfArc, ar.x, ar.z, ar.radius)) {
        this.damageAlchemionRune(ar, 1, fromPlayer);
      }
    }
  }

  hitAlchemionRunesOnSegment(x1, z1, x2, z2, pad, fromPlayer = true) {
    if (this.alchemionRunes.length === 0) return;
    for (const ar of [...this.alchemionRunes]) {
      if (!ar.alive) continue;
      if (pointToSegmentDistSq(ar.x, ar.z, x1, z1, x2, z2) <= (pad + ar.radius) ** 2) {
        this.damageAlchemionRune(ar, 1, fromPlayer);
      }
    }
  }

  hitAlchemionRunesInRadius(cx, cz, radius, fromPlayer = true) {
    if (this.alchemionRunes.length === 0) return;
    for (const ar of [...this.alchemionRunes]) {
      if (!ar.alive) continue;
      if (dist2D(cx, cz, ar.x, ar.z) <= radius + ar.radius) {
        this.damageAlchemionRune(ar, 1, fromPlayer);
      }
    }
  }

  _updateAlchemionRunes(dt) {
    if (this.alchemionRunes.length === 0) return;
    for (let i = this.alchemionRunes.length - 1; i >= 0; i--) {
      const ar = this.alchemionRunes[i];
      if (!ar.alive) {
        this.alchemionRunes.splice(i, 1);
        continue;
      }
      ar.life -= dt;
      ar.animTime += dt;
      const urgent = ar.life <= 1.25;
      const spinMult = urgent ? 3.2 : 1.0;
      ar.crystal.rotation.y += dt * 3.2 * spinMult;
      ar.crystal.position.y = 0.82 + Math.sin(ar.animTime * (urgent ? 14 : 5)) * 0.10;
      ar.ring.rotation.z += dt * 4.0 * spinMult;
      if (ar.ring2) ar.ring2.rotation.x -= dt * 4.8 * spinMult;

      const ratio = Math.max(0.08, ar.life / ar.maxLife);
      ar.fill.scale.setScalar(ratio);
      ar.safeRingMat.opacity = urgent ? 0.45 + Math.abs(Math.sin(ar.animTime * 22)) * 0.55 : 0.85;

      if (ar.life <= 0) {
        ar.alive = false;
        this.alchemionRunes.splice(i, 1);
        this.scene.remove(ar.mesh);
        this._disposeObject(ar.mesh);
        // Auto-detonates at timer expiry (without Lv.4 manual-shot catalyst bonus)
        this._detonateAlchemionRune(ar, false);
      }
    }
  }

  _spawnEmberPatch(x, z, radius, duration, ascendedFx = false, isEnemy = false, hitsAll = false, skinVfx = null, isMega = false) {
    const isSolarCorona = !isEnemy && skinVfx?.bombStyle === 'solar_corona';
    const isMegaCaldera = isSolarCorona && Boolean(isMega);
    let mesh;
    let calderaDisc = null;
    let calderaInnerRim = null;
    let calderaOuterRim = null;
    let calderaCenter = null;
    let calderaOrbit = null;
    let calderaSpires = null;
    let calderaFlames = null;

    if (isMegaCaldera) {
      // ==================== VULKANOX ABILITY: IMPOSING 3D "CALDERA DEL ECLIPSE SOLAR" ====================
      const g = new THREE.Group();

      // 1) Deep Shattered Obsidian Magma Pit Base + Painted 512x512 Solar Eclipse Caldera Fissures!
      const pitFillMat = new THREE.MeshBasicMaterial({
        color: 0x160726,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      pitFillMat.userData.baseOpacity = 0.62;
      const pitFill = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.00, 36), pitFillMat);
      pitFill.rotation.x = -Math.PI / 2;

      const discMat = new THREE.MeshBasicMaterial({
        map: getSolarCalderaEclipseTexture(),
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      discMat.userData.baseOpacity = 0.96;
      calderaDisc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.22, radius * 2.22), discMat);
      calderaDisc.rotation.x = -Math.PI / 2;
      calderaDisc.position.y = 0.018;

      const outerRimMat = new THREE.MeshBasicMaterial({
        color: 0x6d28d9,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      outerRimMat.userData.baseOpacity = 0.88;
      calderaOuterRim = new THREE.Mesh(new THREE.RingGeometry(radius * 0.94, radius * 1.01, 36), outerRimMat);
      calderaOuterRim.rotation.x = -Math.PI / 2;
      calderaOuterRim.position.y = 0.026;

      const innerRimMat = new THREE.MeshBasicMaterial({
        color: 0xffa629,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      innerRimMat.userData.baseOpacity = 0.92;
      calderaInnerRim = new THREE.Mesh(new THREE.RingGeometry(radius * 0.45, radius * 0.51, 24), innerRimMat);
      calderaInnerRim.rotation.x = -Math.PI / 2;
      calderaInnerRim.position.y = 0.034;

      g.add(pitFill, calderaDisc, calderaOuterRim, calderaInnerRim);

      // 2) Hovering 3D Black-Sun Eclipse Singularity Centerpiece rising dramatically from the magma pit!
      calderaCenter = new THREE.Group();
      calderaCenter.position.y = 1.06;
      const blackSunMat = new THREE.MeshBasicMaterial({ color: 0x07020e, transparent: true, opacity: 0.99 });
      blackSunMat.userData.baseOpacity = 0.99;
      const blackSun = addOutline(
        new THREE.Mesh(
          cachedGeometry('combat_vulkanox_caldera_sun_v2', () => new THREE.IcosahedronGeometry(0.56, 1)),
          blackSunMat
        ),
        0.034,
        0xffc83d
      );
      const goldAccMat = new THREE.MeshBasicMaterial({
        color: 0xffd15c,
        transparent: true,
        opacity: 0.96,
      });
      goldAccMat.userData.baseOpacity = 0.96;
      const lavaAccMat = new THREE.MeshBasicMaterial({
        color: 0xff7b1c,
        transparent: true,
        opacity: 0.94,
      });
      lavaAccMat.userData.baseOpacity = 0.94;
      const violetAccMat = new THREE.MeshBasicMaterial({
        color: 0x9333ea,
        transparent: true,
        opacity: 0.92,
      });
      violetAccMat.userData.baseOpacity = 0.92;

      const ringGold = addOutline(
        new THREE.Mesh(
          cachedGeometry('combat_vulkanox_caldera_ringG_v2', () => new THREE.TorusGeometry(0.72, 0.082, 8, 28)),
          goldAccMat
        ),
        0.018,
        INK_HEX
      );
      ringGold.rotation.x = Math.PI * 0.34;
      const ringLava = addOutline(
        new THREE.Mesh(
          cachedGeometry('combat_vulkanox_caldera_ringL_v2', () => new THREE.TorusGeometry(0.88, 0.064, 8, 28)),
          lavaAccMat
        ),
        0.016,
        INK_HEX
      );
      ringLava.rotation.x = -Math.PI * 0.36;
      ringLava.rotation.y = 0.55;
      const ringViolet = addOutline(
        new THREE.Mesh(
          cachedGeometry('combat_vulkanox_caldera_ringV_v2', () => new THREE.TorusGeometry(1.04, 0.050, 8, 28)),
          violetAccMat
        ),
        0.015,
        INK_HEX
      );
      ringViolet.rotation.x = Math.PI * 0.52;
      ringViolet.rotation.z = 0.42;
      calderaCenter.add(blackSun, ringGold, ringLava, ringViolet);

      // 4 Orbiting Cut Solar-Gold & Astral-Amethyst Crystal Shards circling the Black-Sun core!
      calderaOrbit = new THREE.Group();
      const shardGeo = cachedGeometry('combat_vulkanox_caldera_shard', () => new THREE.OctahedronGeometry(0.22, 0));
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const isViolet = k % 2 === 1;
        const sm = new THREE.MeshBasicMaterial({
          color: isViolet ? 0xc084fc : 0xffd86b,
          transparent: true,
          opacity: 0.96,
        });
        sm.userData.baseOpacity = 0.96;
        const sh = addOutline(new THREE.Mesh(shardGeo, sm), 0.020, INK_HEX);
        sh.position.set(Math.cos(a) * 1.32, 0.16 * Math.sin(a * 2), Math.sin(a) * 1.32);
        sh.scale.set(0.74, 1.65, 0.74);
        sh.rotation.z = 0.35 * (isViolet ? 1 : -1);
        calderaOrbit.add(sh);
      }
      calderaCenter.add(calderaOrbit);
      g.add(calderaCenter);

      // 3) Ring of 8 Erupting 3D Volcanic Basalt Spires & Cut Astral Amethyst-Lava Crystals around the Caldera Rim!
      calderaSpires = [];
      const basaltGeo = cachedGeometry('combat_vulkanox_caldera_basalt_v2', () => new THREE.ConeGeometry(0.34, 1.46, 5));
      const veinGeo = cachedGeometry('combat_vulkanox_caldera_vein_v2', () => new THREE.ConeGeometry(0.22, 1.12, 4));
      const crystalOuterGeo = cachedGeometry('combat_vulkanox_caldera_crys_v2', () => new THREE.OctahedronGeometry(0.33, 0));
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.18;
        const dist = radius * (i % 2 === 0 ? 0.85 : 0.75);
        const sg = new THREE.Group();
        const isCrystal = i % 2 === 1;
        if (isCrystal) {
          // 3-layer glowing Cut Astral Amethyst Crystal Spire matching Vulkanox's V3 wings!
          const outerM = new THREE.MeshBasicMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0.96 });
          outerM.userData.baseOpacity = 0.96;
          const heartM = new THREE.MeshBasicMaterial({ color: 0x9333ea, transparent: true, opacity: 0.98 });
          heartM.userData.baseOpacity = 0.98;
          const specM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96 });
          specM.userData.baseOpacity = 0.96;
          const cOut = addOutline(new THREE.Mesh(crystalOuterGeo, outerM), 0.025, INK_HEX);
          cOut.scale.set(0.88, 2.15, 0.74);
          cOut.position.y = 0.56;
          const cHeart = new THREE.Mesh(crystalOuterGeo, heartM);
          cHeart.scale.set(0.66, 1.78, 0.86);
          cHeart.position.y = 0.52;
          const cGlint = new THREE.Mesh(crystalOuterGeo, specM);
          cGlint.scale.set(0.24, 1.22, 0.92);
          cGlint.position.set(-0.06, 0.64, 0);
          sg.add(cOut, cHeart, cGlint);
        } else {
          // Jagged Volcanic Obsidian-Basalt Spike split by a glowing molten solar-orange magma seam!
          const rockM = new THREE.MeshBasicMaterial({ color: 0x1e1330, transparent: true, opacity: 0.99 });
          rockM.userData.baseOpacity = 0.99;
          const magmaM = new THREE.MeshBasicMaterial({ color: 0xff9224, transparent: true, opacity: 0.96 });
          magmaM.userData.baseOpacity = 0.96;
          const rock = addOutline(new THREE.Mesh(basaltGeo, rockM), 0.030, INK_HEX);
          rock.position.y = 0.66;
          const vein = new THREE.Mesh(veinGeo, magmaM);
          vein.position.set(0, 0.56, 0.11);
          sg.add(rock, vein);
        }
        sg.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
        sg.rotation.y = -ang + Math.PI / 2;
        // Lean outward dramatically like a shattered volcanic crater crown!
        sg.rotation.x = -0.32;
        sg.scale.setScalar(0.08);
        g.add(sg);
        calderaSpires.push({ group: sg, baseScale: isCrystal ? (ascendedFx ? 1.24 : 1.08) : (ascendedFx ? 1.28 : 1.12), phase: i * 0.78 });
      }

      // 4) 6 Flickering Solar-Plasma Magma Flame Plumes dancing around the inner caldera cracks!
      calderaFlames = [];
      const flameGeo = cachedGeometry('combat_vulkanox_caldera_flame', () => new THREE.ConeGeometry(0.22, 0.92, 5));
      for (let f = 0; f < 6; f++) {
        const fa = (f / 6) * Math.PI * 2 + 0.52;
        const fd = radius * (0.44 + (f % 2) * 0.16);
        const fMat = new THREE.MeshBasicMaterial({
          color: f % 3 === 0 ? 0xffe596 : f % 3 === 1 ? 0xff9224 : 0xc084fc,
          transparent: true,
          opacity: 0.84,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        fMat.userData.baseOpacity = 0.84;
        const fm = new THREE.Mesh(flameGeo, fMat);
        fm.position.set(Math.cos(fa) * fd, 0.44, Math.sin(fa) * fd);
        g.add(fm);
        calderaFlames.push({ mesh: fm, baseY: 0.42, phase: f * 1.12 });
      }

      g.position.set(x, 0.074, z);
      mesh = g;
    } else if (isSolarCorona) {
      // Basic Corona Mortar Shots: keep clean, punchy rotating Solar Corona Mandala floor patch!
      const g = new THREE.Group();
      const discMat = new THREE.MeshBasicMaterial({
        map: getSolarCoronaMandalaTexture(true),
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      discMat.userData.baseOpacity = 0.88;
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.25, radius * 2.25), discMat);
      disc.rotation.x = -Math.PI / 2;

      const rimMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      rimMat.userData.baseOpacity = 0.65;
      const rim = new THREE.Mesh(new THREE.RingGeometry(radius * 0.88, radius * 1.04, 24), rimMat);
      rim.rotation.x = -Math.PI / 2;
      rim.position.y = 0.015;

      g.add(disc, rim);
      g.position.set(x, 0.072, z);
      mesh = g;
    } else if (ascendedFx) {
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
    this.embers.push({
      x,
      z,
      radius,
      life: duration,
      maxLife: duration,
      animTime: 0,
      tickTimer: 0.2,
      mesh,
      ascendedFx,
      isEnemy,
      hitsAll,
      isSolarCorona,
      isMegaCaldera,
      calderaDisc,
      calderaInnerRim,
      calderaOuterRim,
      calderaCenter,
      calderaOrbit,
      calderaSpires,
      calderaFlames,
    });
  }

  /**
   * Spawns a persistent elemental ground zone created by destroying an Unstable Rune:
   * - 'fire': 6.0s (7.0s OC) burning floor pool (refreshes Burn continuously while standing inside; ticks linger after stepping out)
   * - 'poison': 5.5s (6.5s OC) toxic cloud (applies 6.0s Poison + Friendly Fire to everyone around/entering)
   * - 'thunder': 4.2s (5.0s OC) storm field calling repeated sky-lightning bolts (+1 Shock stack per hit, 4 = Rooted!)
   */
  spawnHazardZone(kind, x, z, radius, duration, opts = {}) {
    const g = new THREE.Group();
    const safeForPlayer = Boolean(opts.safeForPlayer);
    const ascendedFx = Boolean(opts.ascendedFx);
    const fillHex = kind === 'fire' ? 0xff5400 : kind === 'poison' ? 0x3bd66a : 0x38c9ff;
    const rimHex = kind === 'fire' ? 0xffe066 : kind === 'poison' ? 0xc77dff : 0xffe57f;
    const innerHex = safeForPlayer ? (ascendedFx ? 0xffe57f : 0x3ef0be) : rimHex;
    const baseFillOp = kind === 'fire' ? 0.48 : kind === 'poison' ? 0.36 : 0.24;
    const baseRimOp = kind === 'fire' ? 0.85 : kind === 'poison' ? 0.78 : 0.82;

    const fillMat = new THREE.MeshBasicMaterial({
      color: fillHex,
      transparent: true,
      opacity: baseFillOp,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    fillMat.userData.baseOpacity = baseFillOp;
    const fill = new THREE.Mesh(new THREE.CircleGeometry(radius, 28), fillMat);
    fill.rotation.x = -Math.PI / 2;

    const rimMat = new THREE.MeshBasicMaterial({
      color: safeForPlayer ? innerHex : rimHex,
      transparent: true,
      opacity: baseRimOp,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    rimMat.userData.baseOpacity = baseRimOp;
    const rim = new THREE.Mesh(new THREE.RingGeometry(radius * 0.86, radius, 28), rimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.025;

    const innerRingMat = new THREE.MeshBasicMaterial({
      color: innerHex,
      transparent: true,
      opacity: safeForPlayer ? 0.65 : 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    innerRingMat.userData.baseOpacity = safeForPlayer ? 0.65 : 0.45;
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.42, radius * 0.50, 12), innerRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.03;

    g.add(fill, rim, innerRing);

    // Extra visual cloud puffs for Poison Cloud so it reads unmistakably as a swirling toxic fog!
    const puffs = [];
    if (kind === 'poison') {
      const puffGeo = new THREE.IcosahedronGeometry(0.46, 0);
      for (let i = 0; i < 6; i++) {
        const pMat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x56f07a : 0xb75cff,
          transparent: true,
          opacity: 0.56,
          depthWrite: false,
        });
        pMat.userData.baseOpacity = 0.56;
        const puff = new THREE.Mesh(puffGeo, pMat);
        const ang = (i / 6) * Math.PI * 2;
        const r = radius * 0.52;
        puff.position.set(Math.cos(ang) * r, 0.55 + (i % 2) * 0.35, Math.sin(ang) * r);
        g.add(puff);
        puffs.push({ mesh: puff, ang, r, phase: i * 1.1 });
      }
    }

    g.position.set(x, 0.085, z);
    this.scene.add(g);

    const zone = {
      kind,
      x,
      z,
      radius,
      life: duration,
      maxLife: duration,
      tickTimer: 0.05,
      boltTimer: kind === 'thunder' ? 0.14 : 99,
      strikeInterval: opts.strikeInterval || 0.38,
      safeForPlayer,
      ascendedFx,
      dmgMult: opts.dmgMult || 1.0,
      animTime: 0,
      mesh: g,
      rim,
      innerRing,
      puffs,
    };
    this.hazardZones.push(zone);
    return zone;
  }

  _updateHazardZones(dt) {
    if (this.hazardZones.length === 0) return;
    const player = this.game.player;
    const targets = this._getAllLivingTargets();
    const clones = this.getLivingClones();

    for (let i = this.hazardZones.length - 1; i >= 0; i--) {
      const hz = this.hazardZones[i];
      hz.life -= dt;
      hz.animTime += dt;
      hz.tickTimer -= dt;
      hz.rim.rotation.z += dt * (hz.kind === 'thunder' ? 2.4 : 1.1);
      hz.innerRing.rotation.z -= dt * 1.8;

      const fade = Math.min(1, Math.max(0, hz.life * 0.85));
      hz.mesh.traverse((child) => {
        if (child.isMesh && child.material && child.material.transparent) {
          const baseOp = child.material.userData?.baseOpacity ?? 0.45;
          child.material.opacity = baseOp * fade;
        }
      });

      if (hz.kind === 'poison' && hz.puffs.length > 0) {
        for (const pf of hz.puffs) {
          const a = pf.ang + hz.animTime * 0.9;
          pf.mesh.position.x = Math.cos(a) * pf.r;
          pf.mesh.position.z = Math.sin(a) * pf.r;
          pf.mesh.position.y = 0.52 + Math.sin(hz.animTime * 3.2 + pf.phase) * 0.25;
          pf.mesh.rotation.y += dt * 1.4;
        }
      }

      // Ambient elemental particles
      if (Math.random() < dt * (hz.kind === 'fire' ? 14 : 11)) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * hz.radius * 0.88;
        const pCol =
          hz.kind === 'fire'
            ? Math.random() < 0.5 ? 0xff5400 : 0xffe066
            : hz.kind === 'poison'
            ? Math.random() < 0.5 ? 0x56f07a : 0xc77dff
            : Math.random() < 0.5 ? 0x38d9ff : 0xffe57f;
        this.particlePool.acquire(
          hz.x + Math.cos(a) * r,
          0.25,
          hz.z + Math.sin(a) * r,
          randRange(-0.5, 0.5),
          randRange(1.4, 3.4),
          randRange(-0.5, 0.5),
          pCol,
          0.38,
          0.85,
          0
        );
      }

      if (hz.kind === 'fire' && hz.tickTimer <= 0) {
        hz.tickTimer = 0.32;
        // Continuously refresh Burn while standing inside fire pool (skipped for player/clones if safeForPlayer!)
        if (!hz.safeForPlayer) {
          if (player && player.alive && dist2D(hz.x, hz.z, player.x, player.z) <= hz.radius + player.radius * 0.5) {
            player.applyBurn(3.5, this.game);
          }
          for (const c of clones) {
            if (c.alive && dist2D(hz.x, hz.z, c.x, c.z) <= hz.radius + c.radius * 0.5) {
              if (c.applyBurn) c.applyBurn(3.5, this.game);
            }
          }
        }
        for (const t of targets) {
          if (t.alive && dist2D(hz.x, hz.z, t.x, t.z) <= hz.radius + t.radius * 0.6) {
            if (t.applyBurn) t.applyBurn(3.5, this.game);
          }
        }
      } else if (hz.kind === 'poison' && hz.tickTimer <= 0) {
        hz.tickTimer = 0.30;
        // Apply 6.0s Poison (DoT + Friendly Fire!) to everyone inside/entering the toxic cloud (safe for player if Alchemion!)
        if (!hz.safeForPlayer) {
          if (player && player.alive && dist2D(hz.x, hz.z, player.x, player.z) <= hz.radius + player.radius * 0.5) {
            player.applyPoison(6.0, this.game);
          }
          for (const c of clones) {
            if (c.alive && dist2D(hz.x, hz.z, c.x, c.z) <= hz.radius + c.radius * 0.5) {
              if (c.applyPoison) c.applyPoison(6.0, this.game);
            }
          }
        }
        for (const t of targets) {
          if (t.alive && dist2D(hz.x, hz.z, t.x, t.z) <= hz.radius + t.radius * 0.6) {
            if (t.applyPoison) t.applyPoison(6.0, this.game);
          }
        }
      } else if (hz.kind === 'thunder') {
        hz.boltTimer -= dt;
        if (hz.boltTimer <= 0 && hz.life > 0.25) {
          hz.boltTimer = hz.strikeInterval || 0.38;
          // Call down sky-lightning bolts across the ground inside the storm field!
          let bx;
          let bz;
          const insideVictims = [];
          if (!hz.safeForPlayer && player && player.alive && dist2D(hz.x, hz.z, player.x, player.z) <= hz.radius) {
            insideVictims.push(player);
          }
          for (const t of targets) {
            if (t.alive && dist2D(hz.x, hz.z, t.x, t.z) <= hz.radius) insideVictims.push(t);
          }
          if (insideVictims.length > 0 && Math.random() < (hz.safeForPlayer ? 0.72 : 0.55)) {
            const pick = insideVictims[Math.floor(Math.random() * insideVictims.length)];
            bx = pick.x + randRange(-0.8, 0.8);
            bz = pick.z + randRange(-0.8, 0.8);
          } else {
            const a = Math.random() * Math.PI * 2;
            const r = Math.sqrt(Math.random()) * (hz.radius - 0.55);
            bx = hz.x + Math.cos(a) * r;
            bz = hz.z + Math.sin(a) * r;
          }
          const biomeIdx = this.game.biomeIndex || 0;
          this.launchLightningStrike({
            targetX: bx,
            targetZ: bz,
            damage: Math.round((28 + biomeIdx * 10) * (hz.dmgMult || 1.0)),
            radius: 1.55,
            delay: 0.42,
            hitsAll: !hz.safeForPlayer,
            ascendedFx: Boolean(hz.ascendedFx),
            shockStacks: 1,
            color: hz.ascendedFx ? 0xffe57f : 0x38d9ff,
            critChance: hz.safeForPlayer ? 0.14 : 0.1,
            critMult: 1.5,
          });
        }
      }

      if (hz.life <= 0) {
        this.scene.remove(hz.mesh);
        this._disposeObject(hz.mesh);
        this.hazardZones.splice(i, 1);
      }
    }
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

  _countActiveStatuses(target) {
    if (!target) return 0;
    let c = 0;
    if ((target.burnTimer || 0) > 0) c++;
    if ((target.frostStacks || 0) > 0 || (target.freezeTimer || 0) > 0) c++;
    if ((target.poisonTimer || 0) > 0) c++;
    if ((target.shockStacks || 0) > 0 || (target.rootTimer || 0) > 0) c++;
    return c;
  }

  _hasDifferentStatusThan(target, elem) {
    if (!target) return false;
    if (elem !== 'fire' && (target.burnTimer || 0) > 0) return true;
    if (elem !== 'ice' && ((target.frostStacks || 0) > 0 || (target.freezeTimer || 0) > 0)) return true;
    if (elem !== 'poison' && (target.poisonTimer || 0) > 0) return true;
    if (elem !== 'thunder' && ((target.shockStacks || 0) > 0 || (target.rootTimer || 0) > 0)) return true;
    return false;
  }

  /**
   * Alchemion starter Vial Destilador & Lv.5 Crisol Filosofal +★ elemental splash + Chispa de Transmutación!
   */
  _triggerAlchemionVialSplash(p, hitX, hitZ, directTarget = null) {
    const elem = p.alchemionElem;
    const rad = p.splashRadius || 1.25;
    if (!elem || rad <= 0) return;

    const pal =
      elem === 'ice'
        ? 0x7ef5ff
        : elem === 'poison'
        ? 0x56f07a
        : elem === 'thunder'
        ? 0x38d9ff
        : 0xff5400;

    this.spawnShockwave(hitX, hitZ, rad, pal, 0.22);
    this.spawnParticles(hitX, 0.85, hitZ, pal, 8, 4.8, 0.88);

    const player = this.game.player;
    const dungeon = this._getArena();
    const splashKb = (p.weaponRef?.blastKnockback || 0.3) * (p.fromClone ? 0.65 : 1.0);
    const vSpd = Math.hypot(p.vx || 0, p.vz || 0);
    const shotDirX = vSpd > 0.01 ? p.vx / vSpd : 1;
    const shotDirZ = vSpd > 0.01 ? p.vz / vSpd : 0;
    let transmuted = false;
    const splashDmg = Math.max(4, Math.round(p.damage * 0.45));

    for (const t of this._getAllLivingTargets()) {
      if (!t.alive) continue;
      const dist = dist2D(hitX, hitZ, t.x, t.z);
      if (t !== directTarget && dist > rad + t.radius) continue;

      // Check Lv.5 Chispa de Transmutación BEFORE applying new status so we detect combining 2 distinct elements!
      const hadOtherStatus = p.transmuteReaction && this._hasDifferentStatusThan(t, elem);

      if (t !== directTarget) {
        this.damageTarget(t, splashDmg, p.critChance * 0.65, p.critMult, p.weaponRef, 1.0, Boolean(p.fromClone));
      }

      if (t.alive) {
        if (elem === 'fire' && t.applyBurn) t.applyBurn(2.4, this.game);
        else if (elem === 'ice' && t.applyFrost) t.applyFrost(1, {}, this.game);
        else if (elem === 'poison' && t.applyPoison) t.applyPoison(3.5, this.game);
        else if (elem === 'thunder' && t.applyShock) t.applyShock(1, {}, this.game);

        if (splashKb > 0 && !t.isBoss && t.applyKnockback) {
          const dx = t === directTarget || dist < 0.15 ? shotDirX : t.x - hitX;
          const dz = t === directTarget || dist < 0.15 ? shotDirZ : t.z - hitZ;
          const falloff = Math.max(0.6, 1 - (dist / Math.max(0.5, rad + t.radius)) * 0.4);
          t.applyKnockback(dx, dz, splashKb * falloff, dungeon, this.game);
        }

        // Crisol Filosofal +★: combining 2 different elemental statuses triggers Chispa de Transmutación!
        const transmuteReady = !player || p.fromClone || (player.alchemionTransmuteCd || 0) <= 0;
        if (hadOtherStatus && !transmuted && transmuteReady) {
          transmuted = true;
          const bonusDmg = Math.max(8, Math.round(p.damage * 0.45));
          this.damageTarget(t, bonusDmg, 1.0, 1.35, p.weaponRef, 1.0, Boolean(p.fromClone));
          this.spawnShockwave(t.x, t.z, 1.95, 0xffe57f, 0.26);
          this.spawnParticles(t.x, 1.15, t.z, 0xffe57f, 10, 5.8, 1.0);
          this.game.spawnFloatingText(t.x, 2.35, t.z, '⚗️ ¡TRANSMUTACIÓN!', 'crit');
          if (player && player.alive && !p.fromClone) {
            player.abilityCooldown = Math.max(0, player.abilityCooldown - 0.4);
            player.alchemionTransmuteCd = 0.22;
          }
        }
      }
    }
  }

  // ==================== DAMAGE & EXTENSIBLE CRITICAL SYSTEM ====================
  /**
   * Central damage & critical hit resolver.
   * Returns true if the target died from this hit.
   */
  damageTarget(target, baseDamage, critChance, critMult = 1.8, weaponRef = null, distanceBonusMult = 1.0, fromClone = false) {
    if (!target || !target.alive) return false;

    const pl = this.game.player;
    // Nyxario Lv.5 Grimorio del Eclipse +★: applies Marca Umbría (clones deal +20% bonus damage for 4.5s!)
    // Adapts visual ground seal & sparks to the equipped weapon skin (`wskin_nyxario_eclipse` -> Umbral Corona!)
    if (!fromClone && weaponRef && weaponRef.shadowMark && target.applyShadowMark) {
      const wSkinId =
        weaponRef.weaponSkinId ||
        (pl?._resolveWeaponSkinId && weaponRef.id ? pl._resolveWeaponSkinId(weaponRef.id) : null);
      const markStyle = wSkinId === 'wskin_nyxario_eclipse' ? 'umbral_corona' : null;
      target.applyShadowMark(4.5, markStyle, this.game);
    }

    const isCrit = Math.random() < critChance;
    let finalDmg = baseDamage * distanceBonusMult;

    if (fromClone && target.shadowMarkTimer > 0) {
      finalDmg *= 1.2;
      if (target.shadowMarkStyle === 'umbral_corona') {
        this.spawnParticles(target.x, 1.05, target.z, 0xec4899, 4, 3.8, 0.78);
        this.spawnParticles(target.x, 1.12, target.z, 0xffe596, 3, 3.2, 0.72);
      }
    }

    const activeStatusCount = this._countActiveStatuses(target);

    // Alchemion Passive ("Sobrecarga Alquímica"): enemies with 2+ active elemental statuses take +25% bonus damage!
    if (pl?.godId === 'alchemion' && activeStatusCount >= 2) {
      finalDmg *= 1.25;
    }

    // Blessing: Resonancia Elemental (elemental_resonance) — +18% dmg with 1 status, +32% with 2+ statuses!
    if (pl?.hasBlessing('elemental_resonance') && activeStatusCount > 0) {
      finalDmg *= activeStatusCount >= 2 ? 1.32 : 1.18;
    }

    // Blessing: Ojo del Verdugo (executioner_mark) — +35% dmg against targets below 35% HP!
    if (pl?.hasBlessing('executioner_mark') && target.maxHp > 0 && target.hp / target.maxHp <= 0.35) {
      finalDmg *= 1.35;
    }

    if (isCrit) {
      finalDmg *= critMult;
      // Extensible critical-hit hook prepared for enemy-type synergies
      finalDmg = this.applyCritEffectHook(target, weaponRef, finalDmg);
    }

    finalDmg = Math.max(1, Math.round(finalDmg));
    const died = target.takeDamage(finalDmg, this.game);
    const shownDmg = target.isBoss && target.lastDamageTaken > 0 ? target.lastDamageTaken : finalDmg;

    if (isCrit) {
      this.game.sound.playCrit();
      if (!fromClone) this.game.addZoomPunch(-0.8);
      if (!fromClone && (shownDmg >= 35 || target.isBoss)) {
        this.game.triggerHitStop(0.024);
      }
      this.game.spawnFloatingText(target.x, 2.2, target.z, `¡${shownDmg}!`, 'crit');
      this.spawnParticles(target.x, 1.2, target.z, 0xffd15c, 9, 5.5, 1.15);

      // Blessing: Críticos Fulminantes (chains a lightning bolt + applies +1 Shock stack!)
      if (pl?.hasBlessing('thunder_crits')) {
        this._triggerChainLightning(target, Math.max(4, Math.round(shownDmg * 0.6)));
      }
      // Blessing: Corazón de Salamandra (fire_ward) — critical hits ignite Burn (3.5s)!
      if (!died && target.alive && pl?.hasBlessing('fire_ward') && target.applyBurn) {
        target.applyBurn(3.5, this.game);
      }
    } else {
      this.game.sound.playHit();
      this.game.spawnFloatingText(target.x, 1.85, target.z, `${shownDmg}`, 'dmg');
    }

    // Blessing: Antídoto del Bosque (poison_ward) — 25% chance on weapon hits to apply Poison (4.5s)!
    if (!died && target.alive && weaponRef && pl?.hasBlessing('poison_ward') && target.applyPoison && Math.random() < 0.25) {
      target.applyPoison(4.5, this.game);
    }

    // Sylvana Lv5 starter weapon: regenerate 1 Shield every 5 hits
    if (!fromClone && weaponRef && weaponRef.healOnHitEvery > 0) {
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
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0xffe57f,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    boltMat.userData.baseOpacity = 0.95;
    const mesh = new THREE.Mesh(this._getUnitBeamGeo(), boltMat);
    mesh.scale.set(bestDist, 1, 0.32);
    mesh.position.set(sourceTarget.x, 1.05, sourceTarget.z);
    mesh.rotation.y = -ang;
    this.scene.add(mesh);
    this.vfxTransient.push({ mesh, life: 0.18, maxLife: 0.18, type: 'beam', baseScaleZ: 0.32 });

    best.takeDamage(chainDmg, this.game);
    if (best.alive && best.applyShock) best.applyShock(1, {}, this.game);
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
      if (ce.bonusBurn && target.applyBurn) target.applyBurn(ce.bonusBurn, this.game);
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
        this._getArena().spawnChest(crate.x, crate.z, false);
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
      if (this._getArena().roomNode) {
        this._getArena().roomNode.structureData = { kind: struct.kind, alive: false };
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

  _getArena() {
    return this.game.getActiveArena ? this.game.getActiveArena() : this.game.dungeon;
  }

  _getAllLivingTargets() {
    const list = [];
    if (this.game.state === GAME_STATES.LOBBY && this.game.lobby?.trainingDummy?.alive) {
      list.push(this.game.lobby.trainingDummy);
      return list;
    }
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

    const unitBoxGeo = this._getUnitBoxGeo();
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const segVec = new THREE.Vector3().subVectors(b, a);
      const segLen = Math.max(0.05, segVec.length());
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(upVec, segVec.clone().normalize());

      const coreMesh = new THREE.Mesh(unitBoxGeo, coreMat);
      coreMesh.scale.set(coreWidth, segLen + 0.06, coreWidth);
      coreMesh.position.copy(mid);
      coreMesh.quaternion.copy(quat);

      const glowMesh = new THREE.Mesh(unitBoxGeo, glowMat);
      glowMesh.scale.set(glowWidth, segLen + 0.08, glowWidth);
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
    const {
      targetX: x,
      targetZ: z,
      radius,
      damage,
      critChance,
      critMult,
      weaponRef,
      ascendedFx,
      chainTargets,
      chainRadius,
      chainDmgRatio,
      fromClone = false,
      hitsAll = false,
      shockStacks = 0,
      knockback = 0,
    } = ls;
    const isEvolved = chainTargets > 0;
    const fxHex = ascendedFx ? 0xffe57f : 0x38c9ff;
    const effShock = shockStacks || weaponRef?.shockStacks || 0;
    const blastKb = knockback || weaponRef?.blastKnockback || 0;

    this._spawnSkyBolt3D(x, z, radius, ascendedFx);
    this.spawnShockwave(x, z, radius, fxHex, 0.34);
    this.spawnParticles(x, 0.8, z, fxHex, ascendedFx ? 20 : 14, 7.6, ascendedFx ? 1.3 : 1.15);
    if (ascendedFx) {
      this.spawnShockwave(x, z, radius * 0.65, 0x52d6ff, 0.28);
      this.spawnParticles(x, 1.1, z, 0xffffff, 10, 8.4, 1.0);
    }
    this.game.sound.playThunderStrike(ascendedFx || isEvolved);
    if (!fromClone) this.game.addShake(isEvolved ? 0.34 : 0.22);

    const player = this.game.player;
    const playerPoisoned = !hitsAll && !fromClone && (player?.poisonTimer || 0) > 0;

    // Unstable Thunder Rune sky-bolts (`hitsAll: true`) can hit Player & Clones too!
    if (hitsAll) {
      if (player && player.alive && dist2D(x, z, player.x, player.z) <= radius + player.radius * 0.65) {
        player.takeHit(this.game, true);
        if (effShock > 0) player.applyShock(effShock, {}, this.game);
      }
      for (const c of this.getLivingClones()) {
        if (dist2D(x, z, c.x, c.z) <= radius + c.radius * 0.7) {
          this.damageClone(c, 1);
          if (c.alive && effShock > 0 && c.applyShock) c.applyShock(effShock, {}, this.game);
        }
      }
      if (this.turrets && this.turrets.length > 0) {
        for (const tr of this.getLivingTurrets()) {
          if (dist2D(x, z, tr.x, tr.z) <= radius + tr.radius * 0.75) {
            this.damageTurret(tr, 1);
          }
        }
      }
    } else if (playerPoisoned) {
      for (const c of this.getLivingClones()) {
        if (dist2D(x, z, c.x, c.z) <= radius + c.radius * 0.7) {
          if (this.damageClone(c, 1)) {
            this.game.spawnFloatingText(c.x, 2.0, c.z, '☠️ ¡FUEGO AMIGO!', 'heal');
          }
          if (c.alive && effShock > 0 && c.applyShock) c.applyShock(effShock, {}, this.game);
        }
      }
    }

    const targets = this._getAllLivingTargets();
    const struckTargets = new Set();
    const dungeon = this._getArena();

    // 1) Primary sky-bolt area impact
    for (const t of targets) {
      if (!t.alive) continue;
      const dist = dist2D(x, z, t.x, t.z);
      if (dist <= radius + t.radius) {
        struckTargets.add(t);
        this.damageTarget(t, damage, critChance, critMult, weaponRef, 1.0, Boolean(fromClone));
        if (t.alive && effShock > 0 && t.applyShock) t.applyShock(effShock, {}, this.game);
        if (t.alive && blastKb > 0 && t.applyKnockback) {
          const dx = dist > 0.05 ? t.x - x : Math.cos(Math.random() * Math.PI * 2);
          const dz = dist > 0.05 ? t.z - z : Math.sin(Math.random() * Math.PI * 2);
          const falloff = Math.max(0.58, 1 - (dist / Math.max(0.5, radius + t.radius)) * 0.42);
          const effKb = blastKb * falloff * (fromClone ? 0.65 : 1.0);
          t.applyKnockback(dx, dz, effKb, dungeon, this.game);
        }
        if (!fromClone && !hitsAll) this.triggerStaticChargeHit(t);
      }
    }

    // Crates, destructible traps & Mana/Gold structures
    for (const cr of this._getArena().crates) {
      if (cr.alive && dist2D(x, z, cr.x, cr.z) <= radius + cr.radius) {
        this.damageCrate(cr, damage);
      }
    }
    for (const tr of this._getArena().trapManager.getDestructibleTraps()) {
      if (tr.alive && dist2D(x, z, tr.x, tr.z) <= radius + tr.radius) {
        this._getArena().trapManager.damageTrap(tr, damage, this.game);
      }
    }
    this.hitAlchemionRunesInRadius(x, z, radius, !fromClone && !hitsAll);
    const st = this._getArena().destructibleStructure;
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
        this.damageTarget(next, arcDmg, critChance * 0.85, critMult, weaponRef, 1.0, Boolean(fromClone));
        if (next.applyStun) next.applyStun(0.25);
        if (next.alive && effShock > 0 && next.applyShock) next.applyShock(effShock, {}, this.game);
        this.spawnParticles(next.x, 1.05, next.z, fxHex, 7, 5.2, 0.95);
        if (!fromClone && !hitsAll) this.triggerStaticChargeHit(next);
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
      if (t.isTrainingDummy) {
        const engageR = t.engageRadius || 5.6;
        if (distPlayer > engageR && distAim > 2.4) continue;
      }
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

      for (const cr of this._getArena().crates) {
        if (cr.alive && dist2D(tx, tz, cr.x, cr.z) <= 2.8 + cr.radius) this.damageCrate(cr, damage);
      }
      for (const tr of this._getArena().trapManager.getDestructibleTraps()) {
        if (tr.alive && dist2D(tx, tz, tr.x, tr.z) <= 2.8 + tr.radius) {
          this._getArena().trapManager.damageTrap(tr, damage, this.game);
        }
      }
      const st = this._getArena().destructibleStructure;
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
      if (t.alive && t.applyShock) t.applyShock(1, {}, this.game);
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
   * Every 4th electrical hit triggers an AoE Static Overload (2.9m, 0.6s stun + Shock) and grants +15% fire rate for 3.5s.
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
          if (other.alive && other.applyShock) other.applyShock(1, {}, this.game);
        }
      }
    } finally {
      this._inStaticOverload = false;
    }
    return true;
  }

  // ==================== NYXARIO: AUTONOMOUS SHADOW CLONES & ECO DEL VELO ====================

  /**
   * Summons 1 (Lv.1-3) or 2 (Lv.4+/Ascended) autonomous Shadow Clones of Nyxario.
   * - Lv.1-3: 1 clone copying active weapon at 50% dmg (0 Mana)
   * - Lv.4+ / Ascended: 2 clones — Clone 1 copies Slot 0, Clone 2 copies Slot 1 (or Slot 0 if Slot 1 empty) at 75% dmg (0 Mana)
   * Recasting cleanly replaces any previous clones without triggering double-stacking.
   */
  spawnShadowClones(player, opts = {}) {
    const {
      count = 1,
      hp = 3,
      duration = 11.0,
      dmgMult = 0.5,
      ascended = false,
      skinId = null,
      visualAscended = null,
      weaponSkinResolver = null,
    } = opts;

    this.clearClones();

    const activeWeapon = player.getActiveWeapon();
    if (!activeWeapon) return [];

    const assignedWeapons =
      count >= 2
        ? [
            player.weapons[0] || activeWeapon,
            player.weapons[1] || player.weapons[0] || activeWeapon,
          ]
        : [activeWeapon];

    const dungeon = this._getArena();
    const perpAngle = player.facingAngle + Math.PI / 2;
    const skinVfx = skinId ? getSkinById(skinId)?.vfx || null : null;
    const fxHex = skinVfx ? skinVfx.primaryHex ?? skinVfx.primary : ascended ? 0xffe27a : 0x2ce8c2;
    const fxSubHex = skinVfx ? skinVfx.secondaryHex ?? skinVfx.secondary : ascended ? 0x52ffd8 : 0xffe27a;
    const effectiveVisAsc = visualAscended !== null ? Boolean(visualAscended) : Boolean(ascended);
    const spawned = [];

    for (let i = 0; i < assignedWeapons.length; i++) {
      const srcWeapon = assignedWeapons[i];
      const copiedWeapon = { ...srcWeapon, manaCost: 0 };
      const side = assignedWeapons.length === 1 ? 1 : i === 0 ? -1 : 1;
      const offsetDist = assignedWeapons.length === 1 ? 1.45 : 1.55;
      const pos = {
        x: player.x + Math.cos(perpAngle) * offsetDist * side - Math.cos(player.facingAngle) * 0.35,
        z: player.z + Math.sin(perpAngle) * offsetDist * side - Math.sin(player.facingAngle) * 0.35,
      };
      if (dungeon) dungeon.resolveEntityCollision(pos, 0.46);

      const wSkinId = typeof weaponSkinResolver === 'function' ? weaponSkinResolver(copiedWeapon.id) : null;
      const model = createShadowCloneModel(copiedWeapon, effectiveVisAsc, skinId, wSkinId);
      const statusRig = createStatusVfxRig(0.95);
      model.root.add(statusRig.root);
      model.root.position.set(pos.x, 0, pos.z);
      model.root.rotation.y = Math.PI / 2 - player.facingAngle;
      this.scene.add(model.root);

      const clone = {
        id: this._cloneNextId++,
        slotIndex: i,
        isClone: true,
        alive: true,
        x: pos.x,
        z: pos.z,
        radius: 0.46,
        facingAngle: player.facingAngle,
        aimAngle: player.facingAngle,
        maxHp: hp,
        hp,
        maxLife: duration,
        life: duration,
        dmgMult,
        ascended: Boolean(ascended),
        skinId: skinId || null,
        weaponSkinId: wSkinId || null,
        weapon: copiedWeapon,
        fireCooldown: 0.25 + i * 0.12,
        invulnTimer: 0.32,
        hitFlashTimer: 0,
        attackAnimTimer: 0,
        walkCycle: 0,
        animTime: Math.random() * 5,
        // Unified 4 elemental statuses on Shadow Clones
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
        statusRig,
        model,

        applySlow(dur) {
          this.slowTimer = Math.max(this.slowTimer, dur);
        },
        applyBurn(dur = 3.5, g = null) {
          if (!this.alive) return;
          const was = this.burnTimer > 0;
          this.burnTimer = Math.max(this.burnTimer, dur);
          if (!was) {
            this.burnTick = 1.6;
            if (g) g.combat.spawnParticles(this.x, 0.9, this.z, 0xff6b2b, 5, 3.6, 0.8);
          }
        },
        applyFrost(stacks = 1, { forceFreeze = false, slowDuration = 2.4, freezeDuration = 1.5 } = {}, g = null) {
          if (!this.alive) return false;
          this.slowTimer = Math.max(this.slowTimer, slowDuration);
          if (this.freezeTimer > 0) return false;
          const shouldFreeze = forceFreeze || (this.freezeImmuneTimer <= 0 && this.frostStacks + stacks >= 3);
          if (shouldFreeze && (forceFreeze || this.freezeImmuneTimer <= 0)) {
            this.frostStacks = 0;
            this.frostDecayTimer = 0;
            this.freezeTimer = Math.max(this.freezeTimer, freezeDuration);
            this.freezeImmuneTimer = freezeDuration + 2.2;
            if (g) {
              g.sound.playFreeze();
              g.combat.spawnShockwave(this.x, this.z, 1.5, 0x7ef5ff, 0.26);
              g.spawnFloatingText(this.x, 1.95, this.z, '🧊 ¡CONGELADO!', 'shield');
            }
            return true;
          }
          this.frostStacks = Math.min(2, this.frostStacks + stacks);
          this.frostDecayTimer = 4.8;
          return false;
        },
        applyPoison(dur = 6.0, g = null) {
          if (!this.alive) return;
          const was = this.poisonTimer > 0;
          this.poisonTimer = Math.max(this.poisonTimer, dur);
          if (!was) {
            this.poisonTick = 2.0;
            if (g) g.combat.spawnParticles(this.x, 0.95, this.z, 0x56f07a, 6, 3.6, 0.8);
          }
        },
        applyShock(stacks = 1, { forceRoot = false, rootDuration = 1.25 } = {}, g = null) {
          if (!this.alive) return false;
          if (this.rootTimer > 0) return false;
          const shouldRoot = forceRoot || (this.rootImmuneTimer <= 0 && this.shockStacks + stacks >= 4);
          if (shouldRoot && (forceRoot || this.rootImmuneTimer <= 0)) {
            this.shockStacks = 0;
            this.shockDecayTimer = 0;
            this.rootTimer = Math.max(this.rootTimer, rootDuration);
            this.rootImmuneTimer = rootDuration + 2.0;
            if (g) {
              g.sound.playRoot();
              g.combat.spawnShockwave(this.x, this.z, 1.55, 0x4ceeff, 0.26);
              g.spawnFloatingText(this.x, 1.95, this.z, '⚡ ¡ROOTEADO!', 'info');
            }
            return true;
          }
          this.shockStacks = Math.min(3, this.shockStacks + stacks);
          this.shockDecayTimer = 5.5;
          return false;
        },
      };

      this.clones.push(clone);
      spawned.push(clone);

      this.spawnShockwave(pos.x, pos.z, 1.95, fxHex, 0.34);
      if (skinVfx) {
        this.spawnShockwave(pos.x, pos.z, 1.30, fxSubHex, 0.26);
        this.spawnParticles(pos.x, 1.0, pos.z, fxSubHex, 8, 5.2, 0.96);
      }
      this.spawnParticles(pos.x, 1.0, pos.z, fxHex, 12, 5.8, 1.05);
    }

    if (skinVfx?.cloneStyle === 'umbral_corona') {
      this._spawnUmbralRiftEruption(player, spawned, effectiveVisAsc);
    }

    const bannerText =
      skinVfx?.cloneStyle === 'umbral_corona'
        ? spawned.length >= 2
          ? '🌑 ¡REFLEJOS DE LA CORONA!'
          : '🌑 ¡REFLEJO UMBRÍO!'
        : spawned.length >= 2
          ? '👥 ¡CLONES GEMELOS!'
          : '👥 ¡CLON UMBRÍO!';
    this.game.spawnFloatingText(
      player.x,
      2.35,
      player.z,
      bannerText,
      'info'
    );
    return spawned;
  }

  /**
   * Nyxario (`nyxario_eclipse` · Asesino de la Corona Umbría) bespoke Ability Cast VFX:
   * "Ruptura de la Corona Umbría" — tears open a dramatic multi-layered Shadow-Eclipse Rift
   * at Nyxario's feet (mandala seal + obsidian-magenta vertical pillar + 3 rising gold helix rings +
   * twin giant crossed 3D rose-gold crescent slash arcs + 6 erupting cut rose crystals) AND
   * opens matching Clone Emergence Rift Portals linked to Nyxario by glowing Shadow-Tether Ribbons.
   * Once the 1.25–1.50s eruption concludes, the summoned clones remain crisp, clean, and uncluttered!
   */
  _spawnUmbralRiftEruption(player, clones = [], ascended = false) {
    const px = player.x;
    const pz = player.z;
    const facing = player.facingAngle ?? -Math.PI / 2;

    // 1) CENTRAL UMBRAL SHADOW-ECLIPSE RIFT + TOWERING PILLAR + CROSSED CRESCENT SLASH ARCS
    const riftRoot = new THREE.Group();
    riftRoot.position.set(px, 0.08, pz);

    const riftRadius = ascended ? 3.25 : 2.85;
    const sealMat = new THREE.MeshBasicMaterial({
      map: getUmbralCoronaMandalaTexture(true),
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    sealMat.userData.baseOpacity = 0.96;
    const riftSeal = new THREE.Mesh(
      new THREE.PlaneGeometry(riftRadius * 2.1, riftRadius * 2.1),
      sealMat
    );
    riftSeal.rotation.x = -Math.PI / 2;
    riftRoot.add(riftSeal);

    // Pitch-black Abyssal Eclipse Rift Core framed by glowing rose-magenta & champagne-gold rings
    const abyssMat = new THREE.MeshBasicMaterial({
      color: 0x070210,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    abyssMat.userData.baseOpacity = 0.92;
    const abyssDisk = new THREE.Mesh(
      cachedGeometry('combat_n1_rift_abyss', () => new THREE.CircleGeometry(1.18, 28)),
      abyssMat
    );
    abyssDisk.rotation.x = -Math.PI / 2;
    abyssDisk.position.y = 0.015;

    const roseRimMat = new THREE.MeshBasicMaterial({
      color: 0xec4899,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    roseRimMat.userData.baseOpacity = 0.94;
    const roseRim = new THREE.Mesh(
      cachedGeometry('combat_n1_rift_rose_rim', () => new THREE.RingGeometry(1.06, 1.32, 28)),
      roseRimMat
    );
    roseRim.rotation.x = -Math.PI / 2;
    roseRim.position.y = 0.025;

    const goldRimMat = new THREE.MeshBasicMaterial({
      color: 0xffe596,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    goldRimMat.userData.baseOpacity = 0.92;
    const goldRim = new THREE.Mesh(
      cachedGeometry('combat_n1_rift_gold_rim', () => new THREE.RingGeometry(1.30, 1.44, 28)),
      goldRimMat
    );
    goldRim.rotation.x = -Math.PI / 2;
    goldRim.position.y = 0.032;
    riftRoot.add(abyssDisk, roseRim, goldRim);

    // Towering Feathered Shadow-Flame Eclipse Vortex (ZERO blunt top rim!) + 6 Razor Shadow-Flame Blades
    const shadowPillar = new THREE.Group();
    const outerColMat = new THREE.MeshBasicMaterial({
      map: getUmbralPillarVeilTexture(),
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    outerColMat.userData.baseOpacity = 0.90;
    const outerCol = new THREE.Mesh(
      cachedGeometry('combat_n1_pillar_outer_v2', () => new THREE.CylinderGeometry(0.42, 1.24, 4.3, 22, 1, true)),
      outerColMat
    );
    outerCol.position.y = 2.15;

    const innerColMat = new THREE.MeshBasicMaterial({
      map: getUmbralPillarVeilTexture(),
      color: 0xffcce8,
      transparent: true,
      opacity: 0.64,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    innerColMat.userData.baseOpacity = 0.64;
    const innerCol = new THREE.Mesh(
      cachedGeometry('combat_n1_pillar_inner_v2', () => new THREE.CylinderGeometry(0.18, 0.72, 4.6, 16, 1, true)),
      innerColMat
    );
    innerCol.position.y = 2.30;
    innerCol.rotation.y = Math.PI * 0.5;

    const bladeGeo = cachedGeometry('combat_n1_pillar_blade', () => new THREE.ConeGeometry(0.19, 2.75, 4));
    for (let s = 0; s < 6; s++) {
      const sa = (s / 6) * Math.PI * 2;
      const isDark = s % 2 === 0;
      const stMat = new THREE.MeshBasicMaterial({
        color: isDark ? 0x260842 : s % 3 === 1 ? 0xec4899 : 0xffd15c,
        transparent: true,
        opacity: isDark ? 0.88 : 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      stMat.userData.baseOpacity = isDark ? 0.88 : 0.92;
      const stMesh = new THREE.Mesh(bladeGeo, stMat);
      const rad = isDark ? 0.98 : 0.82;
      stMesh.position.set(Math.cos(sa) * rad, 1.28 + (s % 2) * 0.25, Math.sin(sa) * rad);
      stMesh.rotation.z = -Math.cos(sa) * 0.24;
      stMesh.rotation.x = Math.sin(sa) * 0.24;
      shadowPillar.add(stMesh);
    }
    shadowPillar.add(outerCol, innerCol);
    riftRoot.add(shadowPillar);

    // 3 Rising Golden-Rose Corona Helix Rings spiraling up the shadow vortex
    const helixRings = [];
    for (let r = 0; r < 3; r++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: r === 1 ? 0xec4899 : 0xffd15c,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      });
      rMat.userData.baseOpacity = 0.94;
      const ring = new THREE.Mesh(
        cachedGeometry(`combat_n1_helix_ring_${r}`, () => new THREE.TorusGeometry(1.06 + r * 0.34, 0.056, 8, 28)),
        rMat
      );
      ring.rotation.x = Math.PI / 2 + (r === 1 ? 0.14 : -0.10);
      ring.position.y = 0.25 + r * 0.42;
      riftRoot.add(ring);
      helixRings.push({ mesh: ring, startY: 0.25 + r * 0.42, rise: 2.6 + r * 0.50, dir: r % 2 === 0 ? 1 : -1 });
    }

    // Twin Giant Crossed 3D Curved Rose-Gold Crescent Slash Arcs cleaving outward in an X!
    const crossSlashes = [];
    const slashOuterGeo = cachedGeometry('combat_n1_slash_outer', () => {
      const sh = new THREE.Shape();
      const segs = 22;
      const span = Math.PI * 0.84;
      for (let k = 0; k <= segs; k++) {
        const u = k / segs;
        const a = -span * 0.5 + u * span;
        const rOut = 2.48 - Math.pow(Math.abs(u - 0.5) * 2, 1.8) * 0.42;
        const x = Math.cos(a) * rOut;
        const y = Math.sin(a) * rOut;
        if (k === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      }
      for (let k = segs; k >= 0; k--) {
        const u = k / segs;
        const a = -span * 0.5 + u * span;
        const thick = 0.56 * Math.sin(u * Math.PI);
        const rIn = Math.max(1.32, 2.48 - Math.pow(Math.abs(u - 0.5) * 2, 1.8) * 0.42 - thick);
        sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      }
      sh.closePath();
      return new THREE.ShapeGeometry(sh);
    });
    const slashInnerGeo = cachedGeometry('combat_n1_slash_inner', () => {
      const sh = new THREE.Shape();
      const segs = 20;
      const span = Math.PI * 0.76;
      for (let k = 0; k <= segs; k++) {
        const u = k / segs;
        const a = -span * 0.5 + u * span;
        const rOut = 2.38 - Math.pow(Math.abs(u - 0.5) * 2, 1.8) * 0.36;
        const x = Math.cos(a) * rOut;
        const y = Math.sin(a) * rOut;
        if (k === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      }
      for (let k = segs; k >= 0; k--) {
        const u = k / segs;
        const a = -span * 0.5 + u * span;
        const thick = 0.22 * Math.sin(u * Math.PI);
        const rIn = Math.max(1.62, 2.38 - Math.pow(Math.abs(u - 0.5) * 2, 1.8) * 0.36 - thick);
        sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      }
      sh.closePath();
      return new THREE.ShapeGeometry(sh);
    });

    for (let s = 0; s < 2; s++) {
      const sg = new THREE.Group();
      sg.position.y = 1.16 + s * 0.14;
      // High-contrast obsidian-violet shadow backing behind the glowing magenta & gold crescent blade!
      const mShadow = new THREE.MeshBasicMaterial({
        color: 0x1b0536,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mShadow.userData.baseOpacity = 0.88;
      const mOuter = new THREE.MeshBasicMaterial({
        color: s === 0 ? 0xec4899 : 0xc026d3,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mOuter.userData.baseOpacity = 0.96;
      const mInner = new THREE.MeshBasicMaterial({
        color: 0xffe89c,
        transparent: true,
        opacity: 0.99,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mInner.userData.baseOpacity = 0.99;

      const shadowArc = new THREE.Mesh(slashOuterGeo, mShadow);
      shadowArc.rotation.x = -Math.PI / 2;
      shadowArc.position.y = -0.025;
      shadowArc.scale.setScalar(1.045);

      const outerArc = new THREE.Mesh(slashOuterGeo, mOuter);
      outerArc.rotation.x = -Math.PI / 2;
      const innerArc = new THREE.Mesh(slashInnerGeo, mInner);
      innerArc.rotation.x = -Math.PI / 2;
      innerArc.position.y = 0.03;
      sg.add(shadowArc, outerArc, innerArc);
      // Tilt opposite diagonals to create an unmistakable X-cross eclipse cleave!
      sg.rotation.set(s === 0 ? 0.26 : -0.26, Math.PI / 2 - facing + (s === 0 ? -0.75 : 0.75), s === 0 ? 0.34 : -0.34);
      sg.scale.setScalar(0.45);
      riftRoot.add(sg);
      crossSlashes.push({ group: sg, spinDir: s === 0 ? 1 : -1 });
    }

    // 6 Erupting Cut Rose-Amethyst & Gold Crystal Shards around the rift edge
    const riftShards = [];
    const shardGeo = cachedGeometry('combat_n1_rift_shard', () => new THREE.OctahedronGeometry(0.21, 0));
    for (let k = 0; k < 6; k++) {
      const ka = (k / 6) * Math.PI * 2 + 0.22;
      const kd = riftRadius * 0.72;
      const sMat = new THREE.MeshBasicMaterial({
        color: k % 2 === 0 ? 0xf472b6 : 0xffd86b,
        transparent: true,
        opacity: 0.96,
      });
      sMat.userData.baseOpacity = 0.96;
      const sh = addOutline(new THREE.Mesh(shardGeo, sMat), 0.020, INK_HEX);
      sh.scale.set(0.76, 1.95, 0.76);
      sh.position.set(Math.cos(ka) * kd, 0.34, Math.sin(ka) * kd);
      riftRoot.add(sh);
      riftShards.push({ mesh: sh, startY: 0.30 + (k % 2) * 0.16, rise: 1.55 + (k % 3) * 0.35, phase: k * 1.05 });
    }

    this.scene.add(riftRoot);
    this.vfxTransient.push({
      mesh: riftRoot,
      life: 1.48,
      maxLife: 1.48,
      type: 'umbral_rift',
      riftSeal,
      shadowPillar,
      helixRings,
      crossSlashes,
      riftShards,
    });

    // 2) CLONE EMERGENCE RIFT PORTALS + HIGH-CONTRAST SHADOW-TETHER RIBBONS LINKING NYXARIO TO EACH CLONE
    const spikeGeo = cachedGeometry('combat_n1_portal_spike', () => new THREE.ConeGeometry(0.18, 1.85, 4));
    for (let i = 0; i < clones.length; i++) {
      const cl = clones[i];
      const pRoot = new THREE.Group();
      pRoot.position.set(cl.x, 0.085, cl.z);

      const pSealMat = new THREE.MeshBasicMaterial({
        map: getUmbralCoronaMandalaTexture(true),
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      pSealMat.userData.baseOpacity = 0.94;
      const portalSeal = new THREE.Mesh(
        cachedGeometry('combat_n1_portal_seal', () => new THREE.PlaneGeometry(3.1, 3.1)),
        pSealMat
      );
      portalSeal.rotation.x = -Math.PI / 2;

      const pAbyssMat = new THREE.MeshBasicMaterial({
        color: 0x090214,
        transparent: true,
        opacity: 0.90,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      pAbyssMat.userData.baseOpacity = 0.90;
      const pAbyss = new THREE.Mesh(
        cachedGeometry('combat_n1_portal_abyss', () => new THREE.CircleGeometry(0.76, 22)),
        pAbyssMat
      );
      pAbyss.rotation.x = -Math.PI / 2;
      pAbyss.position.y = 0.015;

      const pRimMat = new THREE.MeshBasicMaterial({
        color: 0xffd15c,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      pRimMat.userData.baseOpacity = 0.96;
      const pRim = new THREE.Mesh(
        cachedGeometry('combat_n1_portal_rim', () => new THREE.RingGeometry(0.72, 0.88, 22)),
        pRimMat
      );
      pRim.rotation.x = -Math.PI / 2;
      pRim.position.y = 0.025;
      pRoot.add(portalSeal, pAbyss, pRim);

      // 4 Jagged Rising Shadow-Flame Spikes erupting around the emerging clone
      const portalSpikes = [];
      for (let k = 0; k < 4; k++) {
        const ka = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const spMat = new THREE.MeshBasicMaterial({
          color: k % 2 === 0 ? 0xec4899 : 0x3b0764,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
        });
        spMat.userData.baseOpacity = 0.88;
        const sp = new THREE.Mesh(spikeGeo, spMat);
        sp.position.set(Math.cos(ka) * 0.82, 0.80, Math.sin(ka) * 0.82);
        sp.rotation.z = -Math.cos(ka) * 0.18;
        sp.rotation.x = Math.sin(ka) * 0.18;
        pRoot.add(sp);
        portalSpikes.push(sp);
      }

      // Sweeping Horizontal Rose-Gold Emergence Ring rising up the clone
      const pRingMat = new THREE.MeshBasicMaterial({
        color: 0xec4899,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      });
      pRingMat.userData.baseOpacity = 0.94;
      const portalRing = new THREE.Mesh(
        cachedGeometry('combat_n1_portal_ring', () => new THREE.TorusGeometry(0.92, 0.056, 8, 24)),
        pRingMat
      );
      portalRing.rotation.x = Math.PI / 2;
      portalRing.position.y = 0.22;
      pRoot.add(portalRing);

      // High-Contrast 3D Shadow-Tether Ribbon (obsidian backing + rose glow + gold core) linking Nyxario to each Clone!
      const dx = cl.x - px;
      const dz = cl.z - pz;
      const tDist = Math.max(0.4, Math.hypot(dx, dz));
      const tetherAngle = Math.atan2(dz, dx);
      const tetherGroup = new THREE.Group();
      tetherGroup.position.set(-dx * 0.5, 0.94, -dz * 0.5);
      tetherGroup.rotation.y = -tetherAngle;

      const tDarkMat = new THREE.MeshBasicMaterial({
        color: 0x1e0638,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      tDarkMat.userData.baseOpacity = 0.86;
      const tOuterMat = new THREE.MeshBasicMaterial({
        color: 0xec4899,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      tOuterMat.userData.baseOpacity = 0.94;
      const tCoreMat = new THREE.MeshBasicMaterial({
        color: 0xffe89c,
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      tCoreMat.userData.baseOpacity = 0.98;

      const tHDark = new THREE.Mesh(new THREE.PlaneGeometry(tDist, 0.44), tDarkMat);
      tHDark.rotation.x = -Math.PI / 2;
      tHDark.position.y = -0.01;
      const tHOuter = new THREE.Mesh(new THREE.PlaneGeometry(tDist, 0.28), tOuterMat);
      tHOuter.rotation.x = -Math.PI / 2;
      const tVOuter = new THREE.Mesh(new THREE.PlaneGeometry(tDist, 0.26), tOuterMat);
      const tHCore = new THREE.Mesh(new THREE.PlaneGeometry(tDist, 0.11), tCoreMat);
      tHCore.rotation.x = -Math.PI / 2;
      tHCore.position.y = 0.018;
      const tVCore = new THREE.Mesh(new THREE.PlaneGeometry(tDist, 0.10), tCoreMat);
      tetherGroup.add(tHDark, tHOuter, tVOuter, tHCore, tVCore);
      pRoot.add(tetherGroup);

      this.scene.add(pRoot);
      this.vfxTransient.push({
        mesh: pRoot,
        life: 1.24,
        maxLife: 1.24,
        type: 'umbral_portal',
        portalSeal,
        portalRing,
        portalSpikes,
        tetherGroup,
      });

      // Stream rose-gold & violet shadow sparks along the tether from Nyxario to clone
      for (let sp = 1; sp <= 4; sp++) {
        const u = sp / 5;
        this.particlePool.acquire(
          px + dx * u + randRange(-0.18, 0.18),
          0.95 + randRange(-0.15, 0.25),
          pz + dz * u + randRange(-0.18, 0.18),
          randRange(-0.9, 0.9),
          randRange(1.4, 3.2),
          randRange(-0.9, 0.9),
          sp % 2 === 0 ? 0xffe89c : 0xec4899,
          0.42,
          0.92,
          0
        );
      }
    }
  }

  /**
   * Aurelius Season I Battle Pass Activation Eruption VFX (`twilight_a3` Lv.1 & `porcelain_p1` Lv.30 Prestige):
   * - `twilight_a3` ("Furia del Crepúsculo" · BP Lv.1):
   *   Feathered obsidian-violet & molten-gold vortex pillar (4.6m, 0% alpha top rim), expanding Twilight
   *   Mandala seal, sweeping 3D Twilight Crescent Slash wave, 2 rising golden-violet helix rings, and 6
   *   erupting twilight crystal spires (100% transparent fade-safe, ZERO opaque outline ghosts!).
   * - `porcelain_p1` ("Furia de la Corona Carmesí" · BP Lv.30 Prestige — THE CROWN JEWEL!):
   *   Colossal lingering 6.6x6.6 Sovereign Crown Throne Seal (`2.45s`), towering feathered Imperial
   *   Crimson-Gold-Porcelain pillar (5.6m) + 8 flame blades, Twin Giant Crossed 3D Crimson-Gold Sovereign
   *   Slash Arcs (3.15m X-cleave!), 8 Levitating 3D Porcelain-Ruby Imperial Sword-Lances erupting in a
   *   royal throne circle & launching skyward, 3 rising Sovereign Crown helix rings, and 8 faceted ruby monoliths!
   */
  _spawnAureliusFuryEruption(player, variant = 'twilight_a3', ascended = false) {
    const px = player.x;
    const pz = player.z;
    const facing = player.facingAngle ?? -Math.PI / 2;
    const isPrestige = variant === 'porcelain_p1';

    if (!isPrestige) {
      // === BATTLE PASS LV. 1 · AURELIUS A3 ("FURIA DEL CREPÚSCULO") ===
      const root = new THREE.Group();
      root.position.set(px, 0.08, pz);

      const sealSpan = ascended ? 5.15 : 4.35;
      const sealMat = new THREE.MeshBasicMaterial({
        map: getTwilightFuryAuraTexture(),
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      sealMat.userData.baseOpacity = 0.96;
      const sealDisc = new THREE.Mesh(
        cachedGeometry(ascended ? 'combat_a3_seal_asc' : 'combat_a3_seal_base', () => new THREE.PlaneGeometry(sealSpan, sealSpan)),
        sealMat
      );
      sealDisc.rotation.x = -Math.PI / 2;
      root.add(sealDisc);

      // Dark obsidian-violet eclipse core + crisp gold & magenta concentric rim rings
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0x120624,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      coreMat.userData.baseOpacity = 0.86;
      const coreDisk = new THREE.Mesh(
        cachedGeometry('combat_a3_core_disk', () => new THREE.CircleGeometry(1.18, 28)),
        coreMat
      );
      coreDisk.rotation.x = -Math.PI / 2;
      coreDisk.position.y = 0.014;

      const goldRingMat = new THREE.MeshBasicMaterial({
        color: 0xffdb73,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      goldRingMat.userData.baseOpacity = 0.94;
      const goldRing = new THREE.Mesh(
        cachedGeometry('combat_a3_gold_rim', () => new THREE.RingGeometry(1.22, 1.44, 28)),
        goldRingMat
      );
      goldRing.rotation.x = -Math.PI / 2;
      goldRing.position.y = 0.024;
      root.add(coreDisk, goldRing);

      // Feathered Twilight Solar-Violet Vortex Pillar (0% alpha top & bottom, balanced opacity so A3 remains heroically readable!)
      const pillar = new THREE.Group();
      const pOuterMat = new THREE.MeshBasicMaterial({
        map: getTwilightFuryVortexTexture(),
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      pOuterMat.userData.baseOpacity = 0.58;
      const pOuter = new THREE.Mesh(
        cachedGeometry('combat_a3_pillar_outer_v2', () => new THREE.CylinderGeometry(0.74, 1.56, 4.45, 22, 1, true)),
        pOuterMat
      );
      pOuter.position.y = 2.22;

      const pInnerMat = new THREE.MeshBasicMaterial({
        map: getTwilightFuryVortexTexture(),
        color: 0xffe6a3,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      pInnerMat.userData.baseOpacity = 0.34;
      const pInner = new THREE.Mesh(
        cachedGeometry('combat_a3_pillar_inner_v2', () => new THREE.CylinderGeometry(0.46, 1.08, 4.75, 16, 1, true)),
        pInnerMat
      );
      pInner.position.y = 2.38;
      pInner.rotation.y = Math.PI * 0.5;

      const bladeGeo = cachedGeometry('combat_a3_pillar_blade', () => new THREE.ConeGeometry(0.20, 2.75, 4));
      for (let s = 0; s < 6; s++) {
        const sa = (s / 6) * Math.PI * 2;
        const bMat = new THREE.MeshBasicMaterial({
          color: s % 2 === 0 ? 0xf5b841 : 0xc026d3,
          transparent: true,
          opacity: 0.68,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        bMat.userData.baseOpacity = 0.68;
        const bMesh = new THREE.Mesh(bladeGeo, bMat);
        const rad = s % 2 === 0 ? 1.44 : 1.28;
        bMesh.position.set(Math.cos(sa) * rad, 1.32 + (s % 2) * 0.24, Math.sin(sa) * rad);
        bMesh.rotation.z = -Math.cos(sa) * 0.28;
        bMesh.rotation.x = Math.sin(sa) * 0.28;
        pillar.add(bMesh);
      }
      pillar.add(pOuter, pInner);
      root.add(pillar);

      // Sweeping 3D Twilight Crescent Slash Wave (3 high-contrast transparent layers — zero washout!)
      const slashOuterGeo = cachedGeometry('combat_a3_slash_outer', () => {
        const sh = new THREE.Shape();
        const segs = 22;
        const span = Math.PI * 1.15;
        for (let k = 0; k <= segs; k++) {
          const u = k / segs;
          const a = -span * 0.5 + u * span;
          const rOut = 2.65 - Math.pow(Math.abs(u - 0.5) * 2, 1.7) * 0.44;
          const x = Math.cos(a) * rOut;
          const y = Math.sin(a) * rOut;
          if (k === 0) sh.moveTo(x, y);
          else sh.lineTo(x, y);
        }
        for (let k = segs; k >= 0; k--) {
          const u = k / segs;
          const a = -span * 0.5 + u * span;
          const thick = 0.58 * Math.sin(u * Math.PI);
          const rIn = Math.max(1.42, 2.65 - Math.pow(Math.abs(u - 0.5) * 2, 1.7) * 0.44 - thick);
          sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        }
        sh.closePath();
        return new THREE.ShapeGeometry(sh);
      });
      const slashInnerGeo = cachedGeometry('combat_a3_slash_inner', () => {
        const sh = new THREE.Shape();
        const segs = 20;
        const span = Math.PI * 1.02;
        for (let k = 0; k <= segs; k++) {
          const u = k / segs;
          const a = -span * 0.5 + u * span;
          const rOut = 2.56 - Math.pow(Math.abs(u - 0.5) * 2, 1.7) * 0.38;
          const x = Math.cos(a) * rOut;
          const y = Math.sin(a) * rOut;
          if (k === 0) sh.moveTo(x, y);
          else sh.lineTo(x, y);
        }
        for (let k = segs; k >= 0; k--) {
          const u = k / segs;
          const a = -span * 0.5 + u * span;
          const thick = 0.24 * Math.sin(u * Math.PI);
          const rIn = Math.max(1.75, 2.56 - Math.pow(Math.abs(u - 0.5) * 2, 1.7) * 0.38 - thick);
          sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        }
        sh.closePath();
        return new THREE.ShapeGeometry(sh);
      });

      const slashGroup = new THREE.Group();
      slashGroup.position.y = 1.18;
      const smDark = new THREE.MeshBasicMaterial({ color: 0x1c0736, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false });
      smDark.userData.baseOpacity = 0.88;
      const smMid = new THREE.MeshBasicMaterial({ color: 0xd946ef, transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: false });
      smMid.userData.baseOpacity = 0.96;
      const smGold = new THREE.MeshBasicMaterial({ color: 0xffe485, transparent: true, opacity: 0.99, side: THREE.DoubleSide, depthWrite: false });
      smGold.userData.baseOpacity = 0.99;

      const sDark = new THREE.Mesh(slashOuterGeo, smDark);
      sDark.rotation.x = -Math.PI / 2;
      sDark.position.y = -0.024;
      sDark.scale.setScalar(1.045);
      const sMid = new THREE.Mesh(slashOuterGeo, smMid);
      sMid.rotation.x = -Math.PI / 2;
      const sGold = new THREE.Mesh(slashInnerGeo, smGold);
      sGold.rotation.x = -Math.PI / 2;
      sGold.position.y = 0.030;
      slashGroup.add(sDark, sMid, sGold);
      slashGroup.rotation.set(0.22, Math.PI / 2 - facing, 0.16);
      slashGroup.scale.setScalar(0.45);
      root.add(slashGroup);

      // 2 Rising Golden-Violet Eclipse Helix Rings
      const helixRings = [];
      for (let r = 0; r < 2; r++) {
        const rMat = new THREE.MeshBasicMaterial({
          color: r === 0 ? 0xffdb73 : 0xd946ef,
          transparent: true,
          opacity: 0.94,
          depthWrite: false,
        });
        rMat.userData.baseOpacity = 0.94;
        const ring = new THREE.Mesh(
          cachedGeometry(`combat_a3_helix_ring_${r}`, () => new THREE.TorusGeometry(1.16 + r * 0.40, 0.062, 8, 30)),
          rMat
        );
        ring.rotation.x = Math.PI / 2 + (r === 0 ? -0.10 : 0.14);
        ring.position.y = 0.28 + r * 0.48;
        root.add(ring);
        helixRings.push({ mesh: ring, startY: 0.28 + r * 0.48, rise: 2.65 + r * 0.52, dir: r === 0 ? 1 : -1 });
      }

      // 6 Erupting Faceted Twilight Crystal Spires (100% transparent dual-layer — ZERO opaque outlines!)
      const crystals = [];
      const crysGeo = cachedGeometry('combat_a3_erupt_crystal', () => new THREE.OctahedronGeometry(0.23, 0));
      for (let k = 0; k < 6; k++) {
        const ka = (k / 6) * Math.PI * 2 + 0.25;
        const kd = (ascended ? 2.18 : 1.85);
        const cg = new THREE.Group();
        const cBackMat = new THREE.MeshBasicMaterial({ color: 0x1a0830, transparent: true, opacity: 0.88, depthWrite: false });
        cBackMat.userData.baseOpacity = 0.88;
        const cBack = new THREE.Mesh(crysGeo, cBackMat);
        cBack.scale.set(0.92, 2.25, 0.92);
        const cCoreMat = new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? 0xffdb73 : 0xd946ef, transparent: true, opacity: 0.96, depthWrite: false });
        cCoreMat.userData.baseOpacity = 0.96;
        const cCore = new THREE.Mesh(crysGeo, cCoreMat);
        cCore.scale.set(0.72, 1.98, 0.72);
        cg.add(cBack, cCore);
        cg.position.set(Math.cos(ka) * kd, 0.34, Math.sin(ka) * kd);
        root.add(cg);
        crystals.push({ mesh: cg, startY: 0.32 + (k % 2) * 0.14, rise: 1.50 + (k % 3) * 0.32 });
      }

      this.scene.add(root);
      this.vfxTransient.push({
        mesh: root,
        life: 1.42,
        maxLife: 1.42,
        type: 'aurelius_twilight_eruption',
        sealDisc,
        pillar,
        slashGroup,
        helixRings,
        crystals,
      });

      // Rich twilight solar-gold & violet eruption sparks
      for (let i = 0; i < (ascended ? 22 : 14); i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = randRange(2.4, 6.2);
        this.particlePool.acquire(
          px + Math.cos(a) * randRange(0.25, 1.45),
          randRange(0.35, 1.85),
          pz + Math.sin(a) * randRange(0.25, 1.45),
          Math.cos(a) * spd,
          randRange(2.6, 6.0),
          Math.sin(a) * spd,
          i % 2 === 0 ? 0xffdb73 : 0xd946ef,
          0.54,
          1.05,
          0.18
        );
      }
      return;
    }

    // === BATTLE PASS LV. 30 PRESTIGE · AURELIUS P1 ("FURIA DE LA CORONA CARMESÍ") — THE CROWN JEWEL! ===
    // 1) COLOSSAL LINGERING SOVEREIGN THRONE SEAL (6.6 x 6.6 Ascended / 5.4 x 5.4 Base, stays 2.45s!)
    const sealRoot = new THREE.Group();
    sealRoot.position.set(px, 0.062, pz);
    const throneSpan = ascended ? 6.65 : 5.45;
    const throneSealMat = new THREE.MeshBasicMaterial({
      map: getPorcelainRubyCrownSealTexture(),
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    throneSealMat.userData.baseOpacity = 0.98;
    const throneSeal = new THREE.Mesh(
      cachedGeometry(ascended ? 'combat_p1_throne_seal_asc' : 'combat_p1_throne_seal_base', () => new THREE.PlaneGeometry(throneSpan, throneSpan)),
      throneSealMat
    );
    throneSeal.rotation.x = -Math.PI / 2;

    // Crisp gilded Sovereign Crown outer border torus resting cleanly on the seal rim
    const throneRimMat = new THREE.MeshBasicMaterial({
      color: 0xffe696,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    throneRimMat.userData.baseOpacity = 0.94;
    const throneRim = new THREE.Mesh(
      cachedGeometry(ascended ? 'combat_p1_throne_rim_asc' : 'combat_p1_throne_rim_base', () =>
        new THREE.RingGeometry(throneSpan * 0.46, throneSpan * 0.495, 42)
      ),
      throneRimMat
    );
    throneRim.rotation.x = -Math.PI / 2;
    throneRim.position.y = 0.014;

    const throneRubyRimMat = new THREE.MeshBasicMaterial({
      color: 0xff385c,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    throneRubyRimMat.userData.baseOpacity = 0.90;
    const throneRubyRim = new THREE.Mesh(
      cachedGeometry(ascended ? 'combat_p1_throne_ruby_rim_asc' : 'combat_p1_throne_ruby_rim_base', () =>
        new THREE.RingGeometry(throneSpan * 0.425, throneSpan * 0.455, 42)
      ),
      throneRubyRimMat
    );
    throneRubyRim.rotation.x = -Math.PI / 2;
    throneRubyRim.position.y = 0.018;
    sealRoot.add(throneSeal, throneRim, throneRubyRim);

    this.scene.add(sealRoot);
    this.vfxTransient.push({
      mesh: sealRoot,
      life: 2.45,
      maxLife: 2.45,
      type: 'aurelius_prestige_seal',
      throneSeal,
      throneRim,
      px,
      pz,
      sealRadius: throneSpan * 0.44,
    });

    // 2) GRAND IMPERIAL ERUPTION: Towering Feathered Crimson-Gold-Porcelain Pillar + Twin Giant X-Slash Arcs +
    //    8 Levitating 3D Sovereign Sword-Lances + 3 Sovereign Crown Helix Rings + 8 Faceted Ruby Monoliths!
    const eruptRoot = new THREE.Group();
    eruptRoot.position.set(px, 0.08, pz);

    // Towering Feathered Imperial Cyclone Pillar (wide framing + luminous translucency so Sovereign Aurelius gleams heroically inside!)
    const pillar = new THREE.Group();
    const pOuterMat = new THREE.MeshBasicMaterial({
      map: getPorcelainRubyVortexTexture(),
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    pOuterMat.userData.baseOpacity = 0.56;
    const pOuter = new THREE.Mesh(
      cachedGeometry('combat_p1_pillar_outer_v2', () => new THREE.CylinderGeometry(0.94, 1.84, 5.25, 24, 1, true)),
      pOuterMat
    );
    pOuter.position.y = 2.62;

    const pInnerMat = new THREE.MeshBasicMaterial({
      map: getPorcelainRubyVortexTexture(),
      color: 0xfff3d4,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    pInnerMat.userData.baseOpacity = 0.34;
    const pInner = new THREE.Mesh(
      cachedGeometry('combat_p1_pillar_inner_v2', () => new THREE.CylinderGeometry(0.56, 1.24, 5.55, 18, 1, true)),
      pInnerMat
    );
    pInner.position.y = 2.78;
    pInner.rotation.y = Math.PI * 0.5;

    // 8 Razor Imperial Crimson-Gold-Porcelain Flame Blades framing the outer perimeter (never blocking Aurelius's face!)
    const pBladeGeo = cachedGeometry('combat_p1_pillar_blade', () => new THREE.ConeGeometry(0.22, 3.35, 4));
    for (let s = 0; s < 8; s++) {
      const sa = (s / 8) * Math.PI * 2;
      const col = s % 3 === 0 ? 0xffe696 : s % 3 === 1 ? 0xff2b55 : 0xfafbfd;
      const bMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.66,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      bMat.userData.baseOpacity = 0.66;
      const bm = new THREE.Mesh(pBladeGeo, bMat);
      const rad = s % 2 === 0 ? 1.66 : 1.46;
      bm.position.set(Math.cos(sa) * rad, 1.50 + (s % 2) * 0.28, Math.sin(sa) * rad);
      bm.rotation.z = -Math.cos(sa) * 0.28;
      bm.rotation.x = Math.sin(sa) * 0.28;
      pillar.add(bm);
    }
    pillar.add(pOuter, pInner);
    eruptRoot.add(pillar);

    // 3 Rising Golden-Ruby-Porcelain Sovereign Crown Helix Rings spiraling majestically up the pillar!
    const helixRings = [];
    const helixColors = [0xffe696, 0xff2b55, 0xfafbfd];
    for (let r = 0; r < 3; r++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: helixColors[r],
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      });
      rMat.userData.baseOpacity = 0.96;
      const ring = new THREE.Mesh(
        cachedGeometry(`combat_p1_helix_ring_${r}`, () => new THREE.TorusGeometry(1.24 + r * 0.44, 0.068, 8, 34)),
        rMat
      );
      ring.rotation.x = Math.PI / 2 + (r === 1 ? 0.16 : -0.12);
      ring.position.y = 0.26 + r * 0.48;
      eruptRoot.add(ring);
      helixRings.push({ mesh: ring, startY: 0.26 + r * 0.48, rise: 3.15 + r * 0.56, dir: r % 2 === 0 ? 1 : -1 });
    }

    // Twin Giant Crossed 3D Curved Crimson-Gold Sovereign Slash Arcs (3.15m imperial X-cleave!)
    const crossSlashes = [];
    const p1SlashOuterGeo = cachedGeometry('combat_p1_slash_outer', () => {
      const sh = new THREE.Shape();
      const segs = 24;
      const span = Math.PI * 0.92;
      for (let k = 0; k <= segs; k++) {
        const u = k / segs;
        const a = -span * 0.5 + u * span;
        const rOut = 3.15 - Math.pow(Math.abs(u - 0.5) * 2, 1.75) * 0.48;
        const x = Math.cos(a) * rOut;
        const y = Math.sin(a) * rOut;
        if (k === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      }
      for (let k = segs; k >= 0; k--) {
        const u = k / segs;
        const a = -span * 0.5 + u * span;
        const thick = 0.68 * Math.sin(u * Math.PI);
        const rIn = Math.max(1.62, 3.15 - Math.pow(Math.abs(u - 0.5) * 2, 1.75) * 0.48 - thick);
        sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      }
      sh.closePath();
      return new THREE.ShapeGeometry(sh);
    });
    const p1SlashInnerGeo = cachedGeometry('combat_p1_slash_inner', () => {
      const sh = new THREE.Shape();
      const segs = 22;
      const span = Math.PI * 0.84;
      for (let k = 0; k <= segs; k++) {
        const u = k / segs;
        const a = -span * 0.5 + u * span;
        const rOut = 3.04 - Math.pow(Math.abs(u - 0.5) * 2, 1.75) * 0.42;
        const x = Math.cos(a) * rOut;
        const y = Math.sin(a) * rOut;
        if (k === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      }
      for (let k = segs; k >= 0; k--) {
        const u = k / segs;
        const a = -span * 0.5 + u * span;
        const thick = 0.28 * Math.sin(u * Math.PI);
        const rIn = Math.max(2.05, 3.04 - Math.pow(Math.abs(u - 0.5) * 2, 1.75) * 0.42 - thick);
        sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      }
      sh.closePath();
      return new THREE.ShapeGeometry(sh);
    });

    for (let s = 0; s < 2; s++) {
      const sg = new THREE.Group();
      sg.position.y = 1.28 + s * 0.16;
      const mVelvet = new THREE.MeshBasicMaterial({
        color: 0x320614,
        transparent: true,
        opacity: 0.90,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mVelvet.userData.baseOpacity = 0.90;
      const mRuby = new THREE.MeshBasicMaterial({
        color: s === 0 ? 0xff2a55 : 0xe11d48,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mRuby.userData.baseOpacity = 0.96;
      const mGold = new THREE.MeshBasicMaterial({
        color: 0xfff3c6,
        transparent: true,
        opacity: 0.99,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mGold.userData.baseOpacity = 0.99;

      const velvetArc = new THREE.Mesh(p1SlashOuterGeo, mVelvet);
      velvetArc.rotation.x = -Math.PI / 2;
      velvetArc.position.y = -0.028;
      velvetArc.scale.setScalar(1.045);

      const rubyArc = new THREE.Mesh(p1SlashOuterGeo, mRuby);
      rubyArc.rotation.x = -Math.PI / 2;

      const goldArc = new THREE.Mesh(p1SlashInnerGeo, mGold);
      goldArc.rotation.x = -Math.PI / 2;
      goldArc.position.y = 0.032;

      sg.add(velvetArc, rubyArc, goldArc);
      sg.rotation.set(s === 0 ? 0.28 : -0.28, Math.PI / 2 - facing + (s === 0 ? -0.78 : 0.78), s === 0 ? 0.36 : -0.36);
      sg.scale.setScalar(0.45);
      eruptRoot.add(sg);
      crossSlashes.push({ group: sg, spinDir: s === 0 ? 1 : -1 });
    }

    // SIGNATURE LV.30 PRESTIGE SHOWSTOPPER: 8 Levitating 3D Imperial Ruby-Gold Sovereign Greatswords
    // erupting around the Sovereign Throne Seal with winged champagne-gold crossguards & ascending skyward!
    const sovereignSwords = [];
    const swordCount = ascended ? 8 : 6;
    const swRingRad = ascended ? 2.58 : 2.16;
    const swBackGeo = cachedGeometry('combat_p1_erupt_sw_back_v2', () => new THREE.BoxGeometry(0.22, 1.24, 0.072));
    const swBodyGeo = cachedGeometry('combat_p1_erupt_sw_body_v2', () => new THREE.BoxGeometry(0.18, 1.16, 0.088));
    const swTipGeo = cachedGeometry('combat_p1_erupt_sw_tip', () => new THREE.ConeGeometry(0.145, 0.62, 4));
    const swCoreGeo = cachedGeometry('combat_p1_erupt_sw_core', () => new THREE.BoxGeometry(0.095, 1.14, 0.10));
    const swGuardGeo = cachedGeometry('combat_p1_erupt_sw_guard_v2', () => new THREE.BoxGeometry(0.62, 0.13, 0.11));
    const swWingGeo = cachedGeometry('combat_p1_erupt_sw_wing', () => new THREE.ConeGeometry(0.085, 0.26, 4));
    const swHiltGeo = cachedGeometry('combat_p1_erupt_sw_hilt', () => new THREE.CylinderGeometry(0.055, 0.055, 0.32, 6));
    const swGemGeo = cachedGeometry('combat_p1_erupt_sw_gem', () => new THREE.OctahedronGeometry(0.125, 0));

    for (let k = 0; k < swordCount; k++) {
      const ka = (k / swordCount) * Math.PI * 2;
      const swGrp = new THREE.Group();

      const mDark = new THREE.MeshBasicMaterial({ color: 0x260610, transparent: true, opacity: 0.90, depthWrite: false });
      mDark.userData.baseOpacity = 0.90;
      const mPorc = new THREE.MeshBasicMaterial({ color: 0xfafbfd, transparent: true, opacity: 0.98, depthWrite: false });
      mPorc.userData.baseOpacity = 0.98;
      const mRuby = new THREE.MeshBasicMaterial({ color: 0xff2b55, transparent: true, opacity: 0.98, depthWrite: false });
      mRuby.userData.baseOpacity = 0.98;
      const mGold = new THREE.MeshBasicMaterial({ color: 0xffe696, transparent: true, opacity: 0.98, depthWrite: false });
      mGold.userData.baseOpacity = 0.98;
      const mHilt = new THREE.MeshBasicMaterial({ color: 0x7a1228, transparent: true, opacity: 0.96, depthWrite: false });
      mHilt.userData.baseOpacity = 0.96;

      const sBack = new THREE.Mesh(swBackGeo, mDark);
      sBack.position.y = 0.44;
      const sBody = new THREE.Mesh(swBodyGeo, mPorc);
      sBody.position.y = 0.40;
      const sTip = new THREE.Mesh(swTipGeo, mPorc);
      sTip.position.y = 1.26;
      sTip.rotation.y = Math.PI / 4;
      const sCore = new THREE.Mesh(swCoreGeo, mRuby);
      sCore.position.y = 0.48;
      const sGuard = new THREE.Mesh(swGuardGeo, mGold);
      sGuard.position.y = -0.18;
      const sWingL = new THREE.Mesh(swWingGeo, mGold);
      sWingL.position.set(-0.34, -0.10, 0);
      sWingL.rotation.z = 0.68;
      const sWingR = new THREE.Mesh(swWingGeo, mGold);
      sWingR.position.set(0.34, -0.10, 0);
      sWingR.rotation.z = -0.68;
      const sGem = new THREE.Mesh(swGemGeo, mRuby);
      sGem.position.set(0, -0.18, 0.065);
      const sHilt = new THREE.Mesh(swHiltGeo, mHilt);
      sHilt.position.y = -0.38;
      const sPommel = new THREE.Mesh(swGemGeo, mGold);
      sPommel.position.y = -0.56;
      sPommel.scale.setScalar(0.85);
      swGrp.add(sBack, sBody, sTip, sCore, sGuard, sWingL, sWingR, sGem, sHilt, sPommel);

      swGrp.position.set(Math.cos(ka) * swRingRad, 0.64, Math.sin(ka) * swRingRad);
      // Fan outward heroically like an imperial throne circle of levitating Sovereign Greatswords!
      swGrp.rotation.set(0, -ka + Math.PI / 2, -0.26);
      eruptRoot.add(swGrp);
      sovereignSwords.push({
        group: swGrp,
        angle: ka,
        baseRad: swRingRad,
        startY: 0.62 + (k % 2) * 0.22,
        rise: 2.25 + (k % 2) * 0.45,
      });
    }

    // 8 Faceted Ruby & Champagne-Gold Monolith Crystals bursting radially around the Throne Seal! (100% fade-safe!)
    const monoliths = [];
    const monoGeo = cachedGeometry('combat_p1_erupt_monolith', () => new THREE.OctahedronGeometry(0.25, 0));
    for (let k = 0; k < 8; k++) {
      const ka = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const kd = throneSpan * 0.39;
      const mg = new THREE.Group();
      const mBack = new THREE.MeshBasicMaterial({ color: 0x2b0512, transparent: true, opacity: 0.90, depthWrite: false });
      mBack.userData.baseOpacity = 0.90;
      const mCol = new THREE.MeshBasicMaterial({
        color: k % 2 === 0 ? 0xff385c : 0xffe696,
        transparent: true,
        opacity: 0.98,
        depthWrite: false,
      });
      mCol.userData.baseOpacity = 0.98;
      const backMesh = new THREE.Mesh(monoGeo, mBack);
      backMesh.scale.set(0.94, 2.45, 0.94);
      const colMesh = new THREE.Mesh(monoGeo, mCol);
      colMesh.scale.set(0.74, 2.15, 0.74);
      mg.add(backMesh, colMesh);
      mg.position.set(Math.cos(ka) * kd, 0.36, Math.sin(ka) * kd);
      eruptRoot.add(mg);
      monoliths.push({ mesh: mg, startY: 0.34 + (k % 2) * 0.16, rise: 1.75 + (k % 3) * 0.35 });
    }

    this.scene.add(eruptRoot);
    this.vfxTransient.push({
      mesh: eruptRoot,
      life: 1.72,
      maxLife: 1.72,
      type: 'aurelius_prestige_eruption',
      pillar,
      helixRings,
      crossSlashes,
      sovereignSwords,
      monoliths,
    });

    // Lavish Sovereign Ruby, Champagne-Gold & Porcelain-Ivory Eruption Spark Fountain!
    const sparkCols = [0xff2b55, 0xffe696, 0xfafbfd, 0xff6b8b];
    for (let i = 0; i < (ascended ? 36 : 24); i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = randRange(2.8, 7.6);
      this.particlePool.acquire(
        px + Math.cos(a) * randRange(0.25, 2.15),
        randRange(0.35, 2.35),
        pz + Math.sin(a) * randRange(0.25, 2.15),
        Math.cos(a) * spd,
        randRange(3.0, 7.2),
        Math.sin(a) * spd,
        sparkCols[i % sparkCols.length],
        0.62,
        1.15,
        0.16
      );
    }
  }

  /**
   * Aurelius P1 Prestige Lv.30 Finale Nova when "Furia de la Corona Carmesí" concludes:
   * Crisp expanding porcelain-gold & ruby sovereign burst ring + 8 radiating ruby diamond shards (100% fade-safe!).
   */
  _spawnAureliusPrestigeFinale(player, ascended = false) {
    const px = player.x;
    const pz = player.z;
    const root = new THREE.Group();
    root.position.set(px, 0.14, pz);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffe696,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    ringMat.userData.baseOpacity = 0.96;
    const crownRing = new THREE.Mesh(
      cachedGeometry('combat_p1_finale_ring', () => new THREE.TorusGeometry(1.15, 0.085, 8, 32)),
      ringMat
    );
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = 0.85;
    root.add(crownRing);

    const rubyDiscMat = new THREE.MeshBasicMaterial({
      map: getPorcelainRubyCrownSealTexture(),
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    rubyDiscMat.userData.baseOpacity = 0.88;
    const crownDisc = new THREE.Mesh(
      cachedGeometry('combat_p1_finale_disc', () => new THREE.PlaneGeometry(ascended ? 4.4 : 3.6, ascended ? 4.4 : 3.6)),
      rubyDiscMat
    );
    crownDisc.rotation.x = -Math.PI / 2;
    root.add(crownDisc);

    const finaleShards = [];
    const shGeo = cachedGeometry('combat_p1_finale_shard', () => new THREE.OctahedronGeometry(0.16, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const m = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xff2b55 : 0xffe696,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      });
      m.userData.baseOpacity = 0.96;
      const sh = new THREE.Mesh(shGeo, m);
      sh.position.set(Math.cos(a) * 0.9, 1.0, Math.sin(a) * 0.9);
      sh.scale.set(0.75, 1.65, 0.75);
      root.add(sh);
      finaleShards.push({ mesh: sh, angle: a });
    }

    this.scene.add(root);
    this.vfxTransient.push({
      mesh: root,
      life: 0.68,
      maxLife: 0.68,
      type: 'aurelius_prestige_finale',
      crownRing,
      crownDisc,
      finaleShards,
    });
  }

  /**
   * Carries surviving Shadow Clones across doorways on the SAME floor,
   * repositioning them cleanly alongside Nyxario with their remaining HP, timer & weapon intact.
   */
  repositionClonesNear(playerPos, dungeon) {
    const living = this.getLivingClones();
    if (living.length === 0) return;

    const baseAng = playerPos.facingAngle ?? -Math.PI / 2;
    const cVfx = living[0].skinId ? getSkinById(living[0].skinId)?.vfx : null;
    const fxHex = cVfx ? cVfx.primaryHex ?? cVfx.primary : living[0].ascended ? 0xffe27a : 0x2ce8c2;

    for (let i = 0; i < living.length; i++) {
      const c = living[i];
      const flankOff = living.length === 1 ? Math.PI * 0.82 : i === 0 ? Math.PI * 0.72 : -Math.PI * 0.72;
      const a = baseAng + flankOff;
      const pos = {
        x: playerPos.x + Math.cos(a) * 1.4,
        z: playerPos.z + Math.sin(a) * 1.4,
      };
      if (dungeon) dungeon.resolveEntityCollision(pos, c.radius);
      c.x = pos.x;
      c.z = pos.z;
      c.facingAngle = baseAng;
      c.fireCooldown = Math.max(c.fireCooldown, 0.24);
      c.model.root.position.set(c.x, 0, c.z);
      c.model.root.rotation.y = Math.PI / 2 - c.facingAngle;
      this.spawnShockwave(c.x, c.z, 1.25, fxHex, 0.22);
      this.spawnParticles(c.x, 0.9, c.z, fxHex, 6, 3.8, 0.85);
    }
  }

  /**
   * Deals discrete hit damage to a Shadow Clone (respecting brief invulnerability frames).
   * Returns true if the hit landed.
   */
  damageClone(clone, hits = 1, bypassInvuln = false) {
    if (!clone || !clone.alive || (!bypassInvuln && clone.invulnTimer > 0)) return false;

    clone.hp = Math.max(0, clone.hp - hits);
    if (!bypassInvuln) clone.invulnTimer = 0.45;
    clone.hitFlashTimer = 0.12;
    setHitFlash(clone.model.bodyGroup, true);

    const ratio = Math.max(0.001, clone.hp / clone.maxHp);
    clone.model.hpFill.scale.x = ratio;
    clone.model.hpFill.position.x = -(1 - ratio) * 0.44;

    const cVfx = clone.skinId ? getSkinById(clone.skinId)?.vfx : null;
    const sparkHex = cVfx ? cVfx.primaryHex ?? cVfx.primary : clone.ascended ? 0xffe27a : 0x2ce8c2;
    this.spawnParticles(clone.x, 1.0, clone.z, sparkHex, 7, 4.8, 0.85);
    this.game.sound.playShieldDamage();

    if (clone.hp <= 0) {
      this._dismissClone(clone, true);
    }
    return true;
  }

  /**
   * Removes a Shadow Clone and optionally triggers Nyxario's Eco del Velo detonation
   * (2.6m shadow pulse + slow + +12 ✦ Mana restored to Nyxario).
   */
  _dismissClone(clone, triggerEcho = true) {
    if (!clone || !clone.alive) return;
    clone.alive = false;

    const cx = clone.x;
    const cz = clone.z;
    const ascended = clone.ascended;
    const cloneSkinId = clone.skinId;

    if (clone.statusRig) {
      disposeStatusVfxRig(clone.statusRig);
      clone.statusRig = null;
    }
    this.scene.remove(clone.model.root);
    this._disposeObject(clone.model.root);
    const idx = this.clones.indexOf(clone);
    if (idx !== -1) this.clones.splice(idx, 1);

    if (!triggerEcho) return;

    const player = this.game.player;
    const cVfx = cloneSkinId ? getSkinById(cloneSkinId)?.vfx : null;
    const fxHex = cVfx ? cVfx.primaryHex ?? cVfx.primary : ascended ? 0xffe27a : 0x2ce8c2;
    const fxSubHex = cVfx ? cVfx.secondaryHex ?? cVfx.secondary : 0xffe27a;
    const pulseRadius = 2.6;
    const pulseDmg = Math.max(8, Math.round(28 * (player ? player.getDamageMult() : 1.0)));

    this.spawnShockwave(cx, cz, pulseRadius, fxHex, 0.36);
    if (cVfx) {
      this.spawnShockwave(cx, cz, pulseRadius * 0.68, fxSubHex, 0.28);
      this.spawnParticles(cx, 0.95, cz, fxSubHex, 10, 5.8, 0.95);
    }
    this.spawnParticles(cx, 0.95, cz, fxHex, 16, 6.4, 1.05);
    this.game.sound.playSpore();

    for (const t of this._getAllLivingTargets()) {
      if (!t.alive) continue;
      if (dist2D(cx, cz, t.x, t.z) <= pulseRadius + t.radius) {
        this.damageTarget(t, pulseDmg, 0.14 + (player ? player.getCritBonus() : 0), 1.75, null, 1.0, true);
        if (t.applySlow) t.applySlow(1.5);
      }
    }

    if (player && player.alive && player.godId === 'nyxario') {
      player.addMana(12);
      this.game.spawnFloatingText(player.x, 2.05, player.z, '+12 ✦ ECO', 'mana');
    }
  }

  /**
   * Fires ANY of the 8 weapon types from a Shadow Clone's position at `clone.dmgMult` (50% or 75%)
   * and strictly 0 Mana cost (never consumes Nyxario's mana!).
   */
  fireCloneWeapon(clone, weapon, aimAngle, targetPos) {
    if (!clone || !clone.alive || !weapon) return false;

    const player = this.game.player;
    const totalCrit = weapon.critChance + player.godConfig.stats.critBonus + player.getCritBonus();
    const effectiveMult = player.getDamageMult() * clone.dmgMult;
    const scaledDmg = Math.max(1, Math.round(weapon.damage * effectiveMult));
    const bonusBounces = player.hasBlessing('ricochet_bless') ? 1 : 0;
    const ascFx = Boolean(clone.ascended);
    const muzzleX = clone.x + Math.cos(aimAngle) * 0.8;
    const muzzleZ = clone.z + Math.sin(aimAngle) * 0.8;
    const wSkinMeta = clone.weaponSkinId ? WEAPON_SKINS_DATA[clone.weaponSkinId] : null;
    const wSkinVfx = wSkinMeta ? getSkinById(wSkinMeta.skinId)?.vfx || null : null;
    const skinProjStyle = wSkinVfx?.projectileStyle || null;
    const spectralCol = wSkinVfx ? wSkinVfx.primaryHex ?? wSkinVfx.primary : ascFx ? 0xffe27a : weapon.color || 0x2ce8c2;

    if (this._isFirearmType(weapon.type)) {
      this._fireFirearmWeapon(clone, weapon, aimAngle, totalCrit, scaledDmg, bonusBounces, ascFx, true);
    } else if (weapon.type === 'bow') {
      this._fireBowWeapon(clone, weapon, aimAngle, totalCrit, scaledDmg, bonusBounces, ascFx, 0.82, true);
    } else if (weapon.type === 'melee_cone' || weapon.type === 'melee_fan') {
      this._performMeleeSwing(clone, weapon, aimAngle, totalCrit, ascFx, effectiveMult, bonusBounces, true);
    } else if (weapon.type === 'lightning_strike') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, spectralCol);
      this.launchLightningStrike({
        targetX: targetPos.x,
        targetZ: targetPos.z,
        damage: scaledDmg,
        radius: weapon.blastRadius || 2.15,
        knockback: weapon.blastKnockback || 0.35,
        delay: weapon.strikeDelay || 0.22,
        chainTargets: (weapon.chainTargets || 0) + (weapon.chainTargets > 0 ? bonusBounces : 0),
        chainRadius: weapon.chainRadius || 6.4,
        chainDmgRatio: weapon.chainDmgRatio || 0.65,
        color: spectralCol,
        ascendedFx: ascFx,
        critChance: totalCrit,
        critMult: weapon.critMult,
        weaponRef: weapon,
        fromClone: true,
      });
      this.game.sound.playTrapWarning();
    } else if (weapon.type === 'parabolic_bomb') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, spectralCol);
      this.launchParabolicBomb({
        startX: clone.x,
        startZ: clone.z,
        targetX: targetPos.x,
        targetZ: targetPos.z,
        damage: scaledDmg,
        radius: weapon.blastRadius || 2.5,
        knockback: weapon.blastKnockback || 2.5,
        clusterKnockback: weapon.clusterKnockback || 1.6,
        flightTime: weapon.flightTime || 0.54,
        color: spectralCol,
        ascendedFx: ascFx,
        leavesEmbers: Boolean(weapon.leavesEmbers),
        emberDuration: 3.0,
        clusterBombs: weapon.clusterBombs || 0,
        critChance: totalCrit,
        critMult: weapon.critMult,
        weaponRef: weapon,
        fromClone: true,
      });
      this.game.sound.playBombLaunch();
    } else if (weapon.type === 'beam') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, spectralCol);
      this.fireAstralBeam(
        clone.x,
        clone.z,
        aimAngle,
        weapon.range || 16,
        weapon.beamWidth || 0.85,
        scaledDmg,
        false,
        weapon,
        totalCrit,
        ascFx,
        true,
        wSkinVfx
      );
      this.game.sound.playBeam();
    } else if (weapon.type === 'spread') {
      this.spawnMuzzleFlash(muzzleX, muzzleZ, spectralCol);
      if (skinProjStyle === 'shadow_kunai') {
        this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xffe596);
      }
      const count = weapon.pellets || 3;
      const spreadRad = ((weapon.spreadDeg || 24) * Math.PI) / 180;
      for (let i = 0; i < count; i++) {
        const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * spreadRad;
        const ang = aimAngle + offset;
        this.spawnProjectile({
          x: clone.x + Math.cos(ang) * 0.65,
          z: clone.z + Math.sin(ang) * 0.65,
          vx: Math.cos(ang) * weapon.speed,
          vz: Math.sin(ang) * weapon.speed,
          radius: weapon.projectileSize || 0.22,
          life: weapon.range / weapon.speed,
          fromPlayer: true,
          fromClone: true,
          damage: scaledDmg,
          critChance: totalCrit,
          critMult: weapon.critMult,
          pierce: weapon.pierce || 0,
          bounces: bonusBounces,
          slowDuration: weapon.slowDuration || 0,
          leavesEmbers: weapon.leavesEmbers || false,
          frostStacks: weapon.frostStacks || 0,
          poisonDuration: weapon.poisonDuration || 0,
          shockStacks: weapon.shockStacks || 0,
          color: wSkinVfx ? wSkinVfx.primaryHex ?? wSkinVfx.primary : weapon.color,
          trailColor: wSkinVfx ? wSkinVfx.trailHex ?? wSkinVfx.secondaryHex : ascFx ? 0xffe27a : weapon.trailColor || 0x2ce8c2,
          ascendedFx: ascFx || Boolean(wSkinVfx),
          ascendedRingColor: wSkinVfx ? wSkinVfx.secondaryHex ?? 0xffe596 : 0xffe27a,
          skinProjStyle,
          weaponRef: weapon,
        });
      }
      if (skinProjStyle === 'shadow_kunai') this.game.sound.playUmbralKunai?.(ascFx);
      else this.game.sound.playBow();
    } else {
      // Standard projectile or spore_bounce
      this.spawnMuzzleFlash(muzzleX, muzzleZ, spectralCol);
      if (skinProjStyle === 'shadow_kunai') {
        this.spawnMuzzleFlash(muzzleX, muzzleZ, 0xffe596);
      }
      this.spawnProjectile({
        x: clone.x + Math.cos(aimAngle) * 0.7,
        z: clone.z + Math.sin(aimAngle) * 0.7,
        vx: Math.cos(aimAngle) * weapon.speed,
        vz: Math.sin(aimAngle) * weapon.speed,
        radius: weapon.projectileSize || 0.24,
        life: weapon.range / weapon.speed,
        fromPlayer: true,
        fromClone: true,
        damage: scaledDmg,
        critChance: totalCrit,
        critMult: weapon.critMult,
        pierce: weapon.pierce || 0,
        bounces: (weapon.bounces || 0) + bonusBounces,
        slowDuration: weapon.slowDuration || 0,
        leavesEmbers: weapon.leavesEmbers || false,
        frostStacks: weapon.frostStacks || 0,
        poisonDuration: weapon.poisonDuration || 0,
        shockStacks: weapon.shockStacks || 0,
        color: wSkinVfx ? wSkinVfx.primaryHex ?? wSkinVfx.primary : weapon.color,
        trailColor: wSkinVfx ? wSkinVfx.trailHex ?? wSkinVfx.secondaryHex : ascFx ? 0xffe27a : weapon.trailColor || 0x2ce8c2,
        ascendedFx: ascFx || Boolean(wSkinVfx),
        ascendedRingColor: wSkinVfx ? wSkinVfx.secondaryHex ?? 0xffe596 : 0xffe27a,
        skinProjStyle,
        weaponRef: weapon,
      });

      if (weapon.extraShards) {
        const shardOffsets = [-0.17, 0.17];
        const shardBounces = weapon.bounces ? Math.max(1, Math.floor(weapon.bounces * 0.5)) + bonusBounces : bonusBounces;
        for (const off of shardOffsets) {
          const ang = aimAngle + off;
          this.spawnProjectile({
            x: clone.x + Math.cos(ang) * 0.7,
            z: clone.z + Math.sin(ang) * 0.7,
            vx: Math.cos(ang) * (weapon.speed * 0.92),
            vz: Math.sin(ang) * (weapon.speed * 0.92),
            radius: 0.18,
            life: (weapon.range * 0.75) / weapon.speed,
            fromPlayer: true,
            fromClone: true,
            damage: Math.max(1, Math.round(scaledDmg * 0.55)),
            critChance: totalCrit,
            critMult: weapon.critMult,
            bounces: shardBounces,
            frostStacks: weapon.frostStacks || 0,
            poisonDuration: weapon.poisonDuration || 0,
            shockStacks: weapon.shockStacks || 0,
            color: ascFx ? 0xffe27a : weapon.trailColor || 0x2ce8c2,
            trailColor: weapon.color,
            ascendedFx: ascFx,
            skinProjStyle: skinProjStyle === 'crescent_bolt' ? 'crescent_bolt' : null,
            weaponRef: weapon,
          });
        }
      }

      if (skinProjStyle === 'shadow_kunai') this.game.sound.playUmbralKunai?.(ascFx);
      else if (skinProjStyle === 'crescent_bolt') this.game.sound.playBlackMoonBolt?.(ascFx);
      else if (weapon.type === 'spore_bounce') this.game.sound.playSpore();
      else this.game.sound.playBow();
    }

    return true;
  }

  _updateClones(dt) {
    if (this.clones.length === 0) return;

    const player = this.game.player;
    const dungeon = this._getArena();
    const targets = this._getAllLivingTargets();

    for (let i = this.clones.length - 1; i >= 0; i--) {
      const c = this.clones[i];
      if (!c.alive) continue;

      c.life -= dt;
      if (c.life <= 0) {
        this._dismissClone(c, true);
        continue;
      }

      c.animTime += dt;
      if (c.fireCooldown > 0) c.fireCooldown -= dt;
      if (c.invulnTimer > 0) c.invulnTimer -= dt;
      if (c.attackAnimTimer > 0) c.attackAnimTimer -= dt;
      if (c.slowTimer > 0) c.slowTimer = Math.max(0, c.slowTimer - dt);
      if (c.hitFlashTimer > 0) {
        c.hitFlashTimer -= dt;
        if (c.hitFlashTimer <= 0) setHitFlash(c.model.bodyGroup, false);
      }

      // Unified 4 elemental status timers & DoTs on Shadow Clones
      if (c.freezeImmuneTimer > 0) c.freezeImmuneTimer = Math.max(0, c.freezeImmuneTimer - dt);
      if (c.rootImmuneTimer > 0) c.rootImmuneTimer = Math.max(0, c.rootImmuneTimer - dt);
      if (c.frostDecayTimer > 0) {
        c.frostDecayTimer -= dt;
        if (c.frostDecayTimer <= 0) c.frostStacks = 0;
      }
      if (c.shockDecayTimer > 0) {
        c.shockDecayTimer -= dt;
        if (c.shockDecayTimer <= 0) c.shockStacks = 0;
      }
      if (c.burnTimer > 0) {
        c.burnTimer = Math.max(0, c.burnTimer - dt);
        c.burnTick -= dt;
        if (c.burnTick <= 0) {
          c.burnTick = 1.6;
          this.damageClone(c, 1, true);
          if (!c.alive) continue;
        }
      }
      if (c.poisonTimer > 0) {
        c.poisonTimer = Math.max(0, c.poisonTimer - dt);
        c.poisonTick -= dt;
        if (c.poisonTick <= 0) {
          c.poisonTick = 2.0;
          this.damageClone(c, 1, true);
          if (!c.alive) continue;
        }
      }
      if (c.freezeTimer > 0) c.freezeTimer = Math.max(0, c.freezeTimer - dt);
      if (c.rootTimer > 0) c.rootTimer = Math.max(0, c.rootTimer - dt);

      updateStatusVfxRig(c.statusRig, c, dt, c.animTime);

      // Update slim Duration bar & camera billboarding
      const lifeRatio = Math.max(0.001, c.life / c.maxLife);
      c.model.durFill.scale.x = lifeRatio;
      c.model.durFill.position.x = -(1 - lifeRatio) * 0.44;
      c.model.hpBg.lookAt(this.game.camera.position);

      const isFrozen = c.freezeTimer > 0;
      const isRooted = c.rootTimer > 0;

      if (isFrozen) {
        c.walkCycle = 0;
        c.model.root.position.set(c.x, 0, c.z);
        continue;
      }

      const slowFactor = c.frostStacks > 0 ? (c.frostStacks >= 2 ? 0.56 : 0.72) : c.slowTimer > 0 ? 0.6 : 1.0;
      const moveSpeed = Math.max(6.2, (player.godConfig?.stats?.speed || 7.4) * 0.96) * slowFactor;
      let moved = false;

      // Pick nearest living enemy / boss in the room (ignore Lobby Training Golem when far from training zone)
      let target = null;
      let bestDist = Infinity;
      for (const t of targets) {
        if (!t.alive) continue;
        const d = dist2D(c.x, c.z, t.x, t.z);
        if (t.isTrainingDummy) {
          const engageR = t.engageRadius || 5.6;
          if (dist2D(player.x, player.z, t.x, t.z) > engageR && d > engageR) continue;
        }
        if (d < bestDist) {
          bestDist = d;
          target = t;
        }
      }

      if (target) {
        const w = c.weapon;
        const isMelee = w.type === 'melee_cone' || w.type === 'melee_fan';
        const ignoresWalls = w.type === 'parabolic_bomb' || w.type === 'lightning_strike';
        const attackRange = isMelee
          ? Math.max(2.1, (w.range || 3.4) * 0.94)
          : Math.min(15.5, (w.range || 12) * 0.94);
        const preferredDist = isMelee
          ? Math.max(1.5, attackRange * 0.72)
          : Math.min(8.2, attackRange * 0.62);

        const hasLOS = ignoresWalls || dungeon.hasLineOfSight(c.x, c.z, target.x, target.z);
        const angToTarget = angleBetween(c.x, c.z, target.x, target.z);
        c.aimAngle = angToTarget;

        // Movement (blocked while Rooted, but clone can still aim & shoot!)
        if (!isRooted) {
          if (bestDist > preferredDist || !hasLOS) {
            const strafeSign = c.slotIndex % 2 === 0 ? 1 : -1;
            const steerAng = hasLOS ? angToTarget : angToTarget + strafeSign * 0.55;
            c.x += Math.cos(steerAng) * moveSpeed * dt;
            c.z += Math.sin(steerAng) * moveSpeed * dt;
            moved = true;
          } else if (!isMelee && bestDist < 2.65) {
            c.x -= Math.cos(angToTarget) * moveSpeed * 0.65 * dt;
            c.z -= Math.sin(angToTarget) * moveSpeed * 0.65 * dt;
            moved = true;
          }

          // Gentle clone-to-clone separation so twin clones spread cleanly on flanks
          for (const other of this.clones) {
            if (other === c || !other.alive) continue;
            const sepD = dist2D(c.x, c.z, other.x, other.z);
            if (sepD > 0.01 && sepD < 1.35) {
              const pushA = angleBetween(other.x, other.z, c.x, c.z);
              c.x += Math.cos(pushA) * 3.2 * dt;
              c.z += Math.sin(pushA) * 3.2 * dt;
              moved = true;
            }
          }
        }

        if (moved) {
          dungeon.resolveEntityCollision(c, c.radius);
          c.walkCycle += dt * moveSpeed * 1.65;
        } else {
          c.walkCycle = 0;
        }

        // Turn smoothly toward target & fire autonomously at 0 Mana!
        c.facingAngle += angleDiff(c.facingAngle, angToTarget) * Math.min(1, dt * 16);

        if (bestDist <= attackRange + target.radius * 0.6 && hasLOS && c.fireCooldown <= 0) {
          this.fireCloneWeapon(c, w, angToTarget, { x: target.x, z: target.z });
          c.fireCooldown = 1 / (w.fireRate * 0.95);
          c.attackAnimTimer = Math.min(0.18, c.fireCooldown * 0.55);
        }
      } else if (player && player.alive && !isRooted) {
        // No enemies in room -> Regroup behind/flanking Nyxario and follow him smoothly!
        const livingCount = this.clones.length;
        const flankOff = livingCount <= 1 ? Math.PI * 0.85 : c.slotIndex === 0 ? Math.PI * 0.72 : -Math.PI * 0.72;
        const anchorAng = player.facingAngle + flankOff;
        const anchorPos = {
          x: player.x + Math.cos(anchorAng) * 1.6,
          z: player.z + Math.sin(anchorAng) * 1.6,
        };
        dungeon.resolveEntityCollision(anchorPos, c.radius);
        const distAnchor = dist2D(c.x, c.z, anchorPos.x, anchorPos.z);

        if (distAnchor > 0.42) {
          const prevX = c.x;
          const prevZ = c.z;
          const followAng = angleBetween(c.x, c.z, anchorPos.x, anchorPos.z);
          const followSpd = Math.min(11.8, Math.max(moveSpeed, player.getMoveSpeed() * 1.08));
          const step = Math.min(distAnchor, followSpd * dt);
          c.x += Math.cos(followAng) * step;
          c.z += Math.sin(followAng) * step;
          dungeon.resolveEntityCollision(c, c.radius);

          const movedDist = dist2D(prevX, prevZ, c.x, c.z);
          if (movedDist < step * 0.45) {
            // Slide tangentially around pillars/water pits
            const sideSign = c.slotIndex % 2 === 0 ? 1 : -1;
            const slideAng = followAng + sideSign * (Math.PI / 3);
            c.x = prevX + Math.cos(slideAng) * step;
            c.z = prevZ + Math.sin(slideAng) * step;
            dungeon.resolveEntityCollision(c, c.radius);
            c.stuckTimer = (c.stuckTimer || 0) + dt;
          } else {
            c.stuckTimer = Math.max(0, (c.stuckTimer || 0) - dt * 2);
          }

          // Shadow-Step Blink catch-up if snagged behind geometry or far away!
          if ((c.stuckTimer || 0) >= 0.45 || distAnchor > 8.5) {
            const cVfx = c.skinId ? getSkinById(c.skinId)?.vfx : null;
            const fxHex = cVfx ? cVfx.primaryHex ?? cVfx.primary : c.ascended ? 0xffe27a : 0x2ce8c2;
            this.spawnParticles(prevX, 0.9, prevZ, fxHex, 7, 4.2, 0.85);
            c.x = anchorPos.x;
            c.z = anchorPos.z;
            c.stuckTimer = 0;
            this.spawnShockwave(c.x, c.z, 1.25, fxHex, 0.22);
            this.spawnParticles(c.x, 0.9, c.z, fxHex, 7, 4.2, 0.85);
          }

          c.facingAngle += angleDiff(c.facingAngle, followAng) * Math.min(1, dt * 14);
          c.walkCycle += dt * followSpd * 1.5;
        } else {
          c.stuckTimer = 0;
          c.facingAngle += angleDiff(c.facingAngle, player.facingAngle) * Math.min(1, dt * 10);
          c.walkCycle = 0;
        }
      }

      // Apply 3D visuals & procedural animations
      c.model.root.position.set(c.x, 0, c.z);
      c.model.root.rotation.y = Math.PI / 2 - c.facingAngle;

      if (c.invulnTimer > 0) {
        c.model.bodyGroup.visible = Math.floor(c.invulnTimer * 22) % 2 === 0;
      } else {
        c.model.bodyGroup.visible = true;
      }

      const bounce =
        c.walkCycle > 0 ? Math.abs(Math.sin(c.walkCycle)) * 0.16 : Math.sin(c.animTime * 3.8) * 0.05;
      c.model.bodyGroup.position.y = bounce;
      c.model.bodyGroup.rotation.z = c.walkCycle > 0 ? Math.sin(c.walkCycle) * 0.07 : 0;
      c.model.leftLeg.rotation.x = c.walkCycle > 0 ? Math.sin(c.walkCycle) * 0.52 : 0;
      c.model.rightLeg.rotation.x = c.walkCycle > 0 ? -Math.sin(c.walkCycle) * 0.52 : 0;

      animateGodHaloAndExtras(c.model, dt, c.animTime || 0, {
        attackBoost: c.attackAnimTimer > 0 ? c.attackAnimTimer / 0.18 : 0,
        excitedWings: c.attackAnimTimer > 0,
        isMoving: c.walkCycle > 0,
        walkCycle: c.walkCycle,
      });
      c.model.auraRing.rotation.z -= dt * 2.1;

      if (c.attackAnimTimer > 0) {
        const p = c.attackAnimTimer / 0.18;
        if (c.weapon.type === 'melee_cone' || c.weapon.type === 'melee_fan') {
          c.model.weaponPivot.rotation.y = (p - 0.5) * 2.1;
          c.model.weaponPivot.position.z = 0.34;
        } else {
          c.model.weaponPivot.position.z = 0.15 - p * 0.24;
          c.model.weaponPivot.rotation.y = 0;
        }
        if (c.model.offhandWeaponPivot?.visible) {
          c.model.offhandWeaponPivot.position.z = 0.16 + p * 0.20;
        }
      } else {
        c.model.weaponPivot.position.z = 0.15;
        c.model.weaponPivot.rotation.y = 0;
        if (c.model.offhandWeaponPivot?.visible) {
          c.model.offhandWeaponPivot.position.z = 0.16;
        }
      }
    }
  }

  // ==================== HEFAESTION CELESTIAL TURRETS (AUTONOMOUS AUTOMATA) ====================

  /**
   * Deploys an autonomous Celestial Turret ("Torreta Celestial") at (targetX, targetZ).
   * - Lv.1-3: 1 Turret firing rapid cyan-copper plasma bolts & intercepting enemy bullets.
   * - Lv.4-5: Adds a top-mounted Mini-Rocket Pod firing explosive rockets periodically.
   * - Ascended: Up to 2 simultaneous Golden Plasma Turrets (piercing bolts + rockets + 3.6m AoE blast on destruction/expiry!).
   */
  spawnCelestialTurret(player, opts = {}) {
    const {
      targetX = player.x + Math.cos(player.aimAngle) * 2.4,
      targetZ = player.z + Math.sin(player.aimAngle) * 2.4,
      maxTurrets = 1,
      hp = 5,
      life = 13.0,
      damage = 18,
      fireRate = 2.3,
      range = 11.5,
      hasRockets = false,
      rocketDmg = 42,
      rocketCd = 2.8,
      critChance = 0.14,
      upgraded = false,
      ascended = false,
    } = opts;

    const dungeon = this._getArena();
    const pos = { x: targetX, z: targetZ };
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

    // Respect max simultaneous turret count (1 base, 2 when Ascended); replacing an Ascended turret triggers its blast!
    const living = this.getLivingTurrets();
    if (living.length >= maxTurrets) {
      const oldest = living[0];
      this._destroyTurret(oldest, Boolean(oldest.ascended));
    }

    const model = createCelestialTurretModel(Boolean(upgraded || hasRockets), Boolean(ascended));
    model.root.position.set(pos.x, 0, pos.z);
    model.bodyGroup.position.y = 2.4;
    model.headGroup.rotation.y = Math.PI / 2 - player.facingAngle;
    this.scene.add(model.root);

    const turret = {
      id: this._turretNextId++,
      isTurret: true,
      alive: true,
      x: pos.x,
      z: pos.z,
      radius: 0.68,
      aimAngle: player.facingAngle,
      maxHp: hp,
      hp,
      maxLife: life,
      life,
      damage,
      fireRate,
      range,
      hasRockets: Boolean(hasRockets),
      rocketDmg: rocketDmg || 42,
      rocketCdMax: rocketCd || 2.8,
      rocketCooldown: Math.min(1.1, (rocketCd || 2.8) * 0.45),
      critChance,
      upgraded: Boolean(upgraded || hasRockets),
      ascended: Boolean(ascended),
      fireCooldown: 0.28,
      barrelSide: 1,
      recoilTimer: 0,
      dropT: 0,
      overchargeTimer: 0,
      overchargeMult: 1.0,
      repairIcd: 0,
      invulnTimer: 0.24,
      hitFlashTimer: 0,
      animTime: 0,
      model,
    };

    this.turrets.push(turret);
    const fxCol = ascended ? 0xffe27a : 0x45e8ff;
    this.spawnShockwave(pos.x, pos.z, ascended ? 2.4 : 1.9, fxCol, 0.34);
    this.spawnParticles(pos.x, 0.85, pos.z, fxCol, 14, 5.8, 1.05);
    this.game.spawnFloatingText(
      pos.x,
      2.25,
      pos.z,
      ascended ? '⚙️👑 ¡TORRETA DE PLASMA!' : hasRockets ? '⚙️🚀 ¡TORRETA ARTILLERA!' : '⚙️ ¡TORRETA DESPLEGADA!',
      ascended ? 'crit' : 'info'
    );
    return turret;
  }

  damageTurret(turret, hits = 1) {
    if (!turret || !turret.alive || turret.invulnTimer > 0) return false;
    turret.hp = Math.max(0, turret.hp - hits);
    turret.invulnTimer = 0.22;
    turret.hitFlashTimer = 0.11;
    setHitFlash(turret.model.bodyGroup, true);
    this.spawnParticles(turret.x, 1.0, turret.z, 0xf4c44e, 6, 4.4, 0.85);
    this.game.sound.playShieldDamage?.();

    if (turret.hp <= 0) {
      this._destroyTurret(turret, Boolean(turret.ascended));
    }
    return true;
  }

  repairTurret(turret, supercharged = false) {
    if (!turret || !turret.alive || turret.repairIcd > 0) return false;
    turret.repairIcd = 0.72;
    const healAmt = supercharged ? 2 : 1;
    const prevHp = turret.hp;
    turret.hp = Math.min(turret.maxHp, turret.hp + healAmt);
    const healed = turret.hp - prevHp;

    turret.overchargeTimer = Math.max(turret.overchargeTimer, supercharged ? 3.5 : 2.5);
    turret.overchargeMult = Math.max(turret.overchargeMult, supercharged ? 1.5 : 1.25);

    if (supercharged) {
      turret.life = Math.min(turret.maxLife, turret.life + 2.5);
      if (turret.hasRockets) {
        turret.rocketCooldown = Math.max(0.12, turret.rocketCooldown - 0.6);
      }
    }

    this.game.sound.playManaPickup?.();
    this.spawnShockwave(turret.x, turret.z, supercharged ? 1.9 : 1.45, supercharged ? 0xffe27a : 0x45e8ff, 0.24);
    this.spawnParticles(turret.x, 1.15, turret.z, supercharged ? 0xffe27a : 0x45e8ff, supercharged ? 12 : 8, 5.2, 0.9);

    const msg =
      healed > 0
        ? supercharged
          ? `🔧 +${healed} HP · ¡SOBREMARCHA!`
          : `🔧 +${healed} HP · BOOST`
        : supercharged
        ? '🔧 ¡SOBREMARCHA +50%!'
        : '🔧 ¡BOOST +25%!';
    this.game.spawnFloatingText(turret.x, 2.2, turret.z, msg, supercharged ? 'crit' : 'shield');
    return true;
  }

  _destroyTurret(turret, triggerAscendedBlast = false) {
    if (!turret) return;
    turret.alive = false;
    const idx = this.turrets.indexOf(turret);
    if (idx !== -1) this.turrets.splice(idx, 1);

    this.scene.remove(turret.model.root);
    this._disposeObject(turret.model.root);

    const fxHex = turret.ascended ? 0xffe27a : 0xf4a236;
    this.spawnParticles(turret.x, 0.95, turret.z, fxHex, 14, 6.2, 1.05);

    if (triggerAscendedBlast) {
      const player = this.game.player;
      const dmgMult = player ? player.getDamageMult() : 1.0;
      this.game.sound.playExplosion(true);
      this.game.addShake(0.36);
      this.explodeArea({
        x: turret.x,
        z: turret.z,
        radius: 3.6,
        damage: Math.round(turret.damage * 2.4 * dmgMult),
        stunDuration: 0.45,
        knockback: 3.4,
        color: 0xffe27a,
        destroyCrates: true,
        ascendedFx: true,
        critChance: turret.critChance + 0.1,
        critMult: 1.85,
      });
      this.game.spawnFloatingText(turret.x, 2.25, turret.z, '💥 ¡SOBRECARGA FINAL!', 'crit');
    } else {
      this.spawnShockwave(turret.x, turret.z, 1.55, 0xf4a236, 0.25);
    }
  }

  _updateTurrets(dt) {
    if (this.turrets.length === 0) return;
    const dungeon = this._getArena();
    const player = this.game.player;
    const dmgMult = player ? player.getDamageMult() : 1.0;
    const targets = this._getAllLivingTargets();

    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      if (!t.alive) {
        this.turrets.splice(i, 1);
        continue;
      }

      t.animTime += dt;
      t.life -= dt;
      if (t.invulnTimer > 0) t.invulnTimer = Math.max(0, t.invulnTimer - dt);
      if (t.repairIcd > 0) t.repairIcd = Math.max(0, t.repairIcd - dt);
      if (t.recoilTimer > 0) t.recoilTimer = Math.max(0, t.recoilTimer - dt);
      if (t.overchargeTimer > 0) {
        t.overchargeTimer = Math.max(0, t.overchargeTimer - dt);
        if (t.overchargeTimer === 0) t.overchargeMult = 1.0;
      }
      if (t.hitFlashTimer > 0) {
        t.hitFlashTimer -= dt;
        if (t.hitFlashTimer <= 0) setHitFlash(t.model.bodyGroup, false);
      }

      if (t.life <= 0) {
        this._destroyTurret(t, Boolean(t.ascended));
        continue;
      }

      // Crisp mechanical drop-in animation
      if (t.dropT < 1) {
        t.dropT = Math.min(1, t.dropT + dt * 6.5);
        const ease = 1 - (1 - t.dropT) * (1 - t.dropT);
        t.model.bodyGroup.position.y = (1 - ease) * 2.4;
      } else {
        t.model.bodyGroup.position.y = 0;
      }

      // Sync overhead HP + Lifetime billboard bars facing camera
      if (t.model.hpBg && this.game.camera) {
        t.model.hpBg.lookAt(this.game.camera.position);
        const hpRatio = Math.max(0.001, t.hp / Math.max(1, t.maxHp));
        t.model.hpFill.scale.x = hpRatio;
        t.model.hpFill.position.x = -(1 - hpRatio) * 0.47;
        const durRatio = Math.max(0.001, t.life / Math.max(0.1, t.maxLife));
        t.model.durFill.scale.x = durRatio;
        t.model.durFill.position.x = -(1 - durRatio) * 0.47;
      }

      // Overcharge pulse ring & Ascended gear halo animation
      if (t.model.overchargeRing) {
        const oc = t.overchargeTimer > 0;
        t.model.overchargeRing.visible = oc;
        if (oc) {
          const pulse = 1.0 + Math.sin(t.animTime * 14) * 0.1;
          t.model.overchargeRing.scale.setScalar(pulse);
          t.model.overchargeRing.rotation.z += dt * 4.2;
        }
      }
      if (t.model.gearHalo) {
        t.model.gearHalo.rotation.z += dt * (t.overchargeTimer > 0 ? 3.8 : 1.75);
      }

      // Acquire nearest visible target within range
      let bestTarget = null;
      let bestDistSq = t.range * t.range;
      for (const e of targets) {
        if (!e.alive) continue;
        const d2 = (e.x - t.x) ** 2 + (e.z - t.z) ** 2;
        if (d2 < bestDistSq && (!dungeon || dungeon.hasLineOfSight(t.x, t.z, e.x, e.z))) {
          bestTarget = e;
          bestDistSq = d2;
        }
      }

      if (bestTarget && t.dropT >= 0.85) {
        const targetAng = angleBetween(t.x, t.z, bestTarget.x, bestTarget.z);
        t.aimAngle += angleDiff(t.aimAngle, targetAng) * Math.min(1, dt * 15);

        const rateMult = t.overchargeTimer > 0 ? t.overchargeMult : 1.0;
        t.fireCooldown -= dt * rateMult;
        if (t.fireCooldown <= 0) {
          t.fireCooldown = 1 / Math.max(0.5, t.fireRate);
          t.barrelSide = -t.barrelSide;
          t.recoilTimer = 0.11;

          const perpX = -Math.sin(t.aimAngle);
          const perpZ = Math.cos(t.aimAngle);
          const muzzleX = t.x + Math.cos(t.aimAngle) * 0.92 + perpX * (t.barrelSide * 0.24);
          const muzzleZ = t.z + Math.sin(t.aimAngle) * 0.92 + perpZ * (t.barrelSide * 0.24);
          const boltSpd = t.ascended ? 25.5 : 22.0;

          this.spawnMuzzleFlash(muzzleX, muzzleZ, t.ascended ? 0xffe27a : 0x45e8ff);
          this.spawnProjectile({
            x: muzzleX,
            z: muzzleZ,
            vx: Math.cos(t.aimAngle) * boltSpd,
            vz: Math.sin(t.aimAngle) * boltSpd,
            radius: t.ascended ? 0.23 : 0.19,
            life: (t.range + 2.0) / boltSpd,
            fromPlayer: true,
            fromClone: true,
            damage: Math.max(1, Math.round(t.damage * dmgMult)),
            critChance: t.critChance,
            critMult: t.ascended ? 1.9 : 1.7,
            pierce: t.ascended ? 1 : 0,
            color: t.ascended ? 0xffe27a : 0x45e8ff,
            trailColor: t.ascended ? 0x45e8ff : 0xf4c44e,
            ascendedFx: t.ascended,
            ascendedRingColor: 0xffe27a,
          });
          this.game.sound.playLaserShot?.();
        }

        // Lv.4+ / Ascended: Periodic Explosive Mini-Rocket!
        if (t.hasRockets) {
          t.rocketCooldown -= dt * rateMult;
          if (t.rocketCooldown <= 0) {
            t.rocketCooldown = t.rocketCdMax;
            t.recoilTimer = 0.16;
            const rSpd = 17.5;
            const rx = t.x + Math.cos(t.aimAngle) * 0.85;
            const rz = t.z + Math.sin(t.aimAngle) * 0.85;
            this.spawnMuzzleFlash(rx, rz, 0xff7b29);
            this.spawnProjectile({
              x: rx,
              z: rz,
              vx: Math.cos(t.aimAngle) * rSpd,
              vz: Math.sin(t.aimAngle) * rSpd,
              radius: 0.27,
              life: (t.range + 3.0) / rSpd,
              fromPlayer: true,
              fromClone: true,
              damage: Math.max(1, Math.round(t.rocketDmg * dmgMult)),
              critChance: t.critChance + 0.05,
              critMult: 1.85,
              isRocket: true,
              explosiveRadius: t.ascended ? 2.6 : 2.2,
              blastKnockback: 2.4,
              homingTurnRate: 3.4,
              color: t.ascended ? 0xffd15c : 0xff6b2b,
              trailColor: 0xffe066,
              ascendedFx: t.ascended,
            });
            this.game.sound.playBombLaunch?.();
          }
        }
      } else {
        // Idle gentle radar sweep when no enemy is in range
        t.aimAngle += Math.sin(t.animTime * 1.4 + t.id) * dt * 0.55;
      }

      t.model.headGroup.rotation.y = Math.PI / 2 - t.aimAngle;
      if (t.model.barrelGroup) {
        t.model.barrelGroup.position.z = t.recoilTimer > 0 ? -(t.recoilTimer / 0.16) * 0.22 : 0;
      }
    }
  }

  // ==================== UPDATE LOOP ====================
  update(dt) {
    this._updateClones(dt);
    this._updateTurrets(dt);
    this._updateProjectiles(dt);
    this._updateBombs(dt);
    this._updateLightningStrikes(dt);
    this._updateEmbers(dt);
    this._updateHazardZones(dt);
    this._updatePendingRuneBlasts(dt);
    this._updateFlyingAlchemionRunes(dt);
    this._updateAlchemionRunes(dt);
    this._updateSacredTrees(dt);
    this._updateFlowerZones(dt);
    this._updateBossRootEruptions(dt);
    this._updateBossExplodingFlowers(dt);
    this._updateParticles(dt);
    this._updateShockwaves(dt);
    this._updatePickups(dt);
    this._updateTransients(dt);
  }

  _updatePendingRuneBlasts(dt) {
    for (let i = this.pendingRuneBlasts.length - 1; i >= 0; i--) {
      const pr = this.pendingRuneBlasts[i];
      pr.timer -= dt;
      const p = Math.min(1, Math.max(0, 1 - pr.timer / pr.maxDelay));
      const blink = Math.abs(Math.sin(p * Math.PI * 10));
      pr.core.rotation.y += dt * 16;
      pr.core.position.y = 0.62 + blink * 0.16;
      pr.core.scale.setScalar(1.0 + p * 0.45 + blink * 0.14);
      pr.fill.scale.setScalar(0.15 + p * 0.85);
      pr.fillMat.opacity = 0.22 + blink * 0.36;
      pr.ringMat.opacity = 0.55 + blink * 0.45;

      if (pr.timer <= 0) {
        const { element, x, z, biomeIdx, overcharged } = pr;
        this.scene.remove(pr.mesh);
        this._disposeObject(pr.mesh);
        this.pendingRuneBlasts.splice(i, 1);
        this.detonateUnstableRuneEffect(element, x, z, biomeIdx, Boolean(overcharged));
      }
    }
  }

  _updateProjectiles(dt) {
    const active = this.projectilePool.active;
    const dungeon = this._getArena();
    const player = this.game.player;
    const targets = this._getAllLivingTargets();

    for (let i = active.length - 1; i >= 0; i--) {
      const p = active[i];
      p.life -= dt;
      if (p.life <= 0) {
        if (p.fromPlayer && p.explosiveRadius > 0) this._detonateRocket(p);
        if (p.fromPlayer && p.onImpactFlowerSuper) this._detonatePetaliaSuperArrow(p, p.x, p.z, null);
        this.projectilePool.releaseAt(i);
        continue;
      }

      if (p.homingTurnRate > 0) {
        let tgt = null;
        let bestD = 14.0;
        if (!p.fromPlayer && player && player.alive) {
          const dp = dist2D(p.x, p.z, player.x, player.z);
          if (dp < bestD) {
            bestD = dp;
            tgt = player;
          }
        }
        if (p.fromPlayer || p.hitsEnemies) {
          for (const t of targets) {
            if (!t.alive || (p.shooterRef && t === p.shooterRef)) continue;
            const d = dist2D(p.x, p.z, t.x, t.z);
            if (d < bestD) {
              bestD = d;
              tgt = t;
            }
          }
        }
        if (tgt) {
          const spd = Math.hypot(p.vx, p.vz);
          if (spd > 0.1) {
            const curAng = Math.atan2(p.vz, p.vx);
            const desAng = angleBetween(p.x, p.z, tgt.x, tgt.z);
            const diff = angleDiff(curAng, desAng);
            const step = Math.max(-p.homingTurnRate * dt, Math.min(p.homingTurnRate * dt, diff));
            const nextAng = curAng + step;
            p.vx = Math.cos(nextAng) * spd;
            p.vz = Math.sin(nextAng) * spd;
            p.mesh.rotation.y = Math.PI / 2 - nextAng;
          }
        }
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, 0.95, p.z);
      if (p.isRocket && Math.random() < 0.55) {
        this.particlePool.acquire(
          p.x - p.vx * 0.025,
          0.92,
          p.z - p.vz * 0.025,
          randRange(-1.2, 1.2),
          randRange(0.5, 1.8),
          randRange(-1.2, 1.2),
          Math.random() < 0.5 ? 0xff8c2b : 0xb0b8c4,
          0.22,
          0.65,
          2.0
        );
      }
      if (p.skinProjStyle === 'solar_comet') {
        p.cometHead.rotation.x += dt * 11.5;
        p.cometHead.rotation.z += dt * 9.0;
        const flick = 0.88 + Math.sin(p.life * 44.0) * 0.16;
        p.cometFlameInner.scale.set(1.0, 1.0, flick);
        p.cometFlameOuter.scale.set(1.05, 1.05, 0.92 + Math.cos(p.life * 38.0) * 0.18);
        if (Math.random() < 0.62 && this.particlePool.active.length < this.maxActiveParticles) {
          this.particlePool.acquire(
            p.x - p.vx * 0.02 + randRange(-0.12, 0.12),
            0.94 + randRange(-0.10, 0.10),
            p.z - p.vz * 0.02 + randRange(-0.12, 0.12),
            randRange(-1.4, 1.4),
            randRange(0.4, 2.0),
            randRange(-1.4, 1.4),
            Math.random() < 0.56 ? 0xffb347 : 0xd946ef,
            0.20,
            0.58,
            1.6
          );
        }
      } else if (p.skinProjStyle === 'imperial_lance') {
        p.lanceRing.rotation.z += dt * 16.0;
        p.lanceRingRear.rotation.z -= dt * 12.0;
        const rPulse = 1.0 + Math.sin(p.life * 42.0) * 0.14;
        p.lanceRing.scale.setScalar(rPulse);
        p.lanceRingRear.scale.setScalar(0.95 + Math.cos(p.life * 36.0) * 0.16);
        p.lanceWakeTimer = (p.lanceWakeTimer || 0) - dt;
        if (p.lanceWakeTimer <= 0) {
          p.lanceWakeTimer = 0.075;
          this.spawnShockwave(p.x - p.vx * 0.018, p.z - p.vz * 0.018, 0.62, 0xffe8a3, 0.14);
        }
        if (Math.random() < 0.68 && this.particlePool.active.length < this.maxActiveParticles) {
          this.particlePool.acquire(
            p.x - p.vx * 0.025 + randRange(-0.10, 0.10),
            0.95 + randRange(-0.08, 0.08),
            p.z - p.vz * 0.025 + randRange(-0.10, 0.10),
            randRange(-1.2, 1.2),
            randRange(0.4, 1.8),
            randRange(-1.2, 1.2),
            Math.random() < 0.52 ? 0xffe8a3 : 0xff3855,
            0.18,
            0.52,
            1.4
          );
        }
      } else if (p.skinProjStyle === 'diamond_lance') {
        p.diamondHead.rotation.z += dt * 9.5;
        const flick = 0.90 + Math.sin(p.life * 40.0) * 0.16;
        p.diamondTail.scale.set(1.0, 1.0, flick);
        if (Math.random() < 0.70 && this.particlePool.active.length < this.maxActiveParticles) {
          this.particlePool.acquire(
            p.x - p.vx * 0.022 + randRange(-0.11, 0.11),
            0.95 + randRange(-0.08, 0.08),
            p.z - p.vz * 0.022 + randRange(-0.11, 0.11),
            randRange(-1.3, 1.3),
            randRange(0.4, 2.0),
            randRange(-1.3, 1.3),
            Math.random() < 0.45 ? 0xffe596 : Math.random() < 0.6 ? 0xff4d6d : 0xffeef2,
            0.19,
            0.56,
            1.5
          );
        }
      } else if (p.skinProjStyle === 'crescent_bolt') {
        const flick = 0.88 + Math.sin(p.life * 44.0) * 0.18;
        p.boltTail.scale.set(1.0, 1.0, flick);
        if (Math.random() < 0.72 && this.particlePool.active.length < this.maxActiveParticles) {
          this.particlePool.acquire(
            p.x - p.vx * 0.024 + randRange(-0.10, 0.10),
            0.95 + randRange(-0.08, 0.08),
            p.z - p.vz * 0.024 + randRange(-0.10, 0.10),
            randRange(-1.2, 1.2),
            randRange(0.3, 1.8),
            randRange(-1.2, 1.2),
            Math.random() < 0.48 ? 0xc084fc : Math.random() < 0.65 ? 0xffe38f : 0xf5e9ff,
            0.18,
            0.54,
            1.45
          );
        }
      } else if (p.skinProjStyle === 'shadow_kunai') {
        p.kunaiGroup.rotation.z += dt * 14.0;
        const flick = 0.86 + Math.sin(p.life * 46.0) * 0.20;
        p.kunaiTail.scale.set(1.0, 1.0, flick);
        if (Math.random() < 0.74 && this.particlePool.active.length < this.maxActiveParticles) {
          this.particlePool.acquire(
            p.x - p.vx * 0.022 + randRange(-0.10, 0.10),
            0.94 + randRange(-0.08, 0.08),
            p.z - p.vz * 0.022 + randRange(-0.10, 0.10),
            randRange(-1.3, 1.3),
            randRange(0.3, 1.8),
            randRange(-1.3, 1.3),
            Math.random() < 0.54 ? 0xf472b6 : Math.random() < 0.68 ? 0xffdf80 : 0x581c87,
            0.18,
            0.52,
            1.48
          );
        }
      } else if (p.skinProjStyle === 'eclipse_star_arrow') {
        p.starArrowCrescent.rotation.z += dt * 8.5;
        const flick = 0.88 + Math.sin(p.life * 44.0) * 0.18;
        p.starArrowTail.scale.set(1.0, 1.0, flick);
        if (Math.random() < 0.76 && this.particlePool.active.length < this.maxActiveParticles) {
          this.particlePool.acquire(
            p.x - p.vx * 0.024 + randRange(-0.10, 0.10),
            0.95 + randRange(-0.08, 0.08),
            p.z - p.vz * 0.024 + randRange(-0.10, 0.10),
            randRange(-1.1, 1.1),
            randRange(0.4, 1.9),
            randRange(-1.1, 1.1),
            Math.random() < 0.52 ? 0xffe799 : Math.random() < 0.68 ? 0xa855f7 : 0xe9d5ff,
            0.20,
            0.56,
            1.42
          );
        }
      }
      if (p.ascendedFx) {
        p.ascRing.rotation.z += dt * 11;
        p.ascRing.rotation.x += dt * 4.5;
      } else if (!p.fromPlayer && p.enemyHalo.visible) {
        const pulse = 1.0 + Math.sin(p.life * 22) * 0.14;
        p.enemyHalo.scale.setScalar(pulse);
      }

      // Wall collision (water/abyss does NOT stop projectiles)
      if (dungeon.projectileHitsWall(p.x, p.z, p.radius)) {
        if (p.fromPlayer && p.explosiveRadius > 0) {
          this._detonateRocket(p);
        } else {
          if (p.fromPlayer && p.onImpactFlowerSuper) {
            this._detonatePetaliaSuperArrow(p, p.x - p.vx * dt, p.z - p.vz * dt, null);
          }
          if (p.fromPlayer && p.alchemionElem) {
            this._triggerAlchemionVialSplash(p, p.x, p.z, null);
          }
          if (p.skinProjStyle === 'eclipse_star_arrow') {
            this.spawnShockwave(p.x, p.z, 1.14, 0xa855f7, 0.19);
            this.spawnShockwave(p.x, p.z, 0.76, 0xffe799, 0.15);
            this.spawnParticles(p.x, 0.96, p.z, 0xffe799, 6, 4.8, 0.86);
            this.spawnParticles(p.x, 0.96, p.z, 0xa855f7, 5, 4.2, 0.78);
          } else if (p.skinProjStyle === 'shadow_kunai') {
            this.spawnShockwave(p.x, p.z, 1.08, 0xf472b6, 0.18);
            this.spawnShockwave(p.x, p.z, 0.72, 0xffdf80, 0.14);
            this.spawnParticles(p.x, 0.96, p.z, 0xf472b6, 6, 4.9, 0.86);
            this.spawnParticles(p.x, 0.96, p.z, 0xffdf80, 5, 4.2, 0.76);
          } else if (p.skinProjStyle === 'crescent_bolt') {
            this.spawnShockwave(p.x, p.z, 1.10, 0xc084fc, 0.19);
            this.spawnShockwave(p.x, p.z, 0.74, 0xffe38f, 0.15);
            this.spawnParticles(p.x, 0.96, p.z, 0xc084fc, 6, 4.8, 0.86);
            this.spawnParticles(p.x, 0.96, p.z, 0xffe38f, 5, 4.2, 0.78);
          } else if (p.skinProjStyle === 'diamond_lance') {
            this.spawnShockwave(p.x, p.z, 1.12, 0xff4d6d, 0.19);
            this.spawnShockwave(p.x, p.z, 0.76, 0xffe596, 0.15);
            this.spawnParticles(p.x, 0.96, p.z, 0xff4d6d, 6, 4.8, 0.85);
            this.spawnParticles(p.x, 0.96, p.z, 0xffeef2, 5, 4.2, 0.76);
          } else if (p.skinProjStyle === 'imperial_lance') {
            this.spawnShockwave(p.x, p.z, 1.15, 0xffe8a3, 0.20);
            this.spawnShockwave(p.x, p.z, 0.78, 0xff3855, 0.16);
            this.spawnParticles(p.x, 0.96, p.z, 0xffe8a3, 6, 5.0, 0.86);
            this.spawnParticles(p.x, 0.96, p.z, 0xff3855, 5, 4.4, 0.78);
          } else if (p.skinProjStyle === 'solar_comet') {
            this.spawnShockwave(p.x, p.z, 0.95, 0xd946ef, 0.18);
            this.spawnParticles(p.x, 0.95, p.z, 0xffb347, 5, 4.4, 0.82);
            this.spawnParticles(p.x, 0.95, p.z, 0xd946ef, 4, 3.8, 0.72);
          } else {
            this.spawnParticles(p.x, 0.9, p.z, p.core.material.color.getHex(), 4, 3.2, 0.7);
            if (p.ascendedFx) this.spawnParticles(p.x, 0.95, p.z, 0xffe57f, 3, 4.0, 0.75);
          }
        }
        this.projectilePool.releaseAt(i);
        continue;
      }

      // Crate collision
      let destroyedByCrate = false;
      for (const cr of dungeon.crates) {
        if (!cr.alive) continue;
        if (dist2D(p.x, p.z, cr.x, cr.z) <= p.radius + cr.radius) {
          if (p.fromPlayer && p.explosiveRadius > 0) {
            this._detonateRocket(p);
          } else {
            if (p.fromPlayer) {
              this.damageCrate(cr, p.damage);
              if (p.onImpactFlowerSuper) this._detonatePetaliaSuperArrow(p, cr.x, cr.z, null);
              if (p.alchemionElem) this._triggerAlchemionVialSplash(p, cr.x, cr.z, null);
            }
            this.spawnParticles(p.x, 0.85, p.z, 0xb4743b, 4, 3.5, 0.8);
          }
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
          if (p.explosiveRadius > 0) {
            this._detonateRocket(p);
            this.projectilePool.releaseAt(i);
            continue;
          }
          this.damageStructure(st, p.damage);
          if (p.pierce > 0) {
            p.pierce -= 1;
          } else {
            this.projectilePool.releaseAt(i);
            continue;
          }
        }

        // Player shots vs Alchemion Forged Unstable Runes (instant detonation + Lv.4 +35% Catalyst Boost!)
        if (this.alchemionRunes.length > 0) {
          for (const ar of [...this.alchemionRunes]) {
            if (!ar.alive || p.hitIds.has(ar)) continue;
            if (dist2D(p.x, p.z, ar.x, ar.z) <= p.radius + ar.radius) {
              p.hitIds.add(ar);
              if (p.explosiveRadius > 0) {
                this._detonateRocket(p);
                consume = true;
                break;
              }
              this.damageAlchemionRune(ar, p.damage, !p.fromClone);
              this.spawnParticles(p.x, 1.0, p.z, p.core.material.color.getHex(), 5, 4.2, 0.85);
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
        }

        // Player wrench shots vs Hefaestion's Celestial Turrets (repairs & overcharges WITHOUT stopping the bolt!)
        if (p.turretWrench && !p.fromClone && this.turrets.length > 0) {
          for (const tr of this.getLivingTurrets()) {
            if (p.repairedTurretIds.has(tr.id)) continue;
            if (dist2D(p.x, p.z, tr.x, tr.z) <= p.radius + tr.radius + 0.12) {
              p.repairedTurretIds.add(tr.id);
              this.repairTurret(tr, Boolean(p.turretSupercharge));
            }
          }
        }

        // Player shots vs Destructible Traps (Totems, Obelisks, Spore Pods, Explosive & Unstable Runes)
        for (const tr of dungeon.trapManager.getDestructibleTraps()) {
          if (p.hitIds.has(tr)) continue;
          if (dist2D(p.x, p.z, tr.x, tr.z) <= p.radius + tr.radius) {
            p.hitIds.add(tr);
            if (p.explosiveRadius > 0) {
              this._detonateRocket(p);
              consume = true;
              break;
            }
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

        // Poisoned Player Friendly Fire: player bullets can hit & damage own Shadow Clones!
        if (p.friendlyFire && !p.fromClone && this.clones.length > 0) {
          for (const c of this.getLivingClones()) {
            if (p.hitIds.has(c)) continue;
            if (dist2D(p.x, p.z, c.x, c.z) <= p.radius + c.radius * 0.85) {
              p.hitIds.add(c);
              if (p.explosiveRadius > 0) {
                this._detonateRocket(p);
                consume = true;
                break;
              }
              if (this.damageClone(c, 1)) {
                this.game.spawnFloatingText(c.x, 2.0, c.z, '☠️ ¡FUEGO AMIGO!', 'heal');
              }
              if (c.alive) {
                if (p.leavesEmbers && c.applyBurn) c.applyBurn(3.5, this.game);
                if (p.frostStacks > 0 && c.applyFrost) c.applyFrost(p.frostStacks, {}, this.game);
                if (p.poisonDuration > 0 && c.applyPoison) c.applyPoison(p.poisonDuration, this.game);
                if (p.shockStacks > 0 && c.applyShock) c.applyShock(p.shockStacks, {}, this.game);
              }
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
        }

        for (const t of targets) {
          if (!t.alive || p.hitIds.has(t)) continue;
          if (dist2D(p.x, p.z, t.x, t.z) <= p.radius + t.radius) {
            p.hitIds.add(t);

            // Straight explosive rockets detonate on impact cleanly (avoiding double direct+blast damage)
            if (p.explosiveRadius > 0) {
              this._detonateRocket(p);
              consume = true;
              break;
            }

            // Seleneira passive: distance damage bonus up to +45%
            let distMult = 1.0;
            if (player.godId === 'seleneira') {
              const traveled = dist2D(p.startX, p.startZ, p.x, p.z);
              distMult = 1.0 + Math.min(0.45, traveled * 0.032);
            }

            this.damageTarget(t, p.damage, p.critChance, p.critMult, p.weaponRef, distMult, Boolean(p.fromClone));
            if (t.alive) {
              if (p.slowDuration > 0 && t.applySlow) t.applySlow(p.slowDuration);
              if (p.stunDuration > 0 && t.applyStun) t.applyStun(p.stunDuration);
              if (p.leavesEmbers && t.applyBurn) t.applyBurn(3.5, this.game);
              if (p.frostStacks > 0 && t.applyFrost) t.applyFrost(p.frostStacks, {}, this.game);
              if (p.poisonDuration > 0 && t.applyPoison) t.applyPoison(p.poisonDuration, this.game);
              if (p.shockStacks > 0 && t.applyShock) t.applyShock(p.shockStacks, {}, this.game);
              if (p.knockback > 0 && !t.isBoss) {
                const ang = Math.atan2(p.vz, p.vx);
                const distKb = p.knockback * 0.12 * (p.fromClone ? 0.65 : 1.0);
                if (t.applyKnockback) {
                  t.applyKnockback(Math.cos(ang), Math.sin(ang), distKb, dungeon, this.game);
                } else {
                  t.x += Math.cos(ang) * distKb;
                  t.z += Math.sin(ang) * distKb;
                  dungeon.resolveEntityCollision(t, t.radius);
                }
              }
            }
            // Alchemion Vial Destilador / Crisol Filosofal +★ elemental splash & Chispa de Transmutación!
            if (p.alchemionElem) {
              this._triggerAlchemionVialSplash(p, t.x, t.z, t);
            }
            // Petalia Super ("Flecha de Floración"): bloom magic flower zone + homing secondary arrows on hit!
            if (p.onImpactFlowerSuper) {
              this._detonatePetaliaSuperArrow(p, t.x, t.z, t);
            }
            // Legendary Arco de la Flor Suprema charged shot: blooms a mini floral shockwave & magic flower patch!
            if (p.flowerBurstOnHit) {
              p.flowerBurstOnHit = false;
              this.spawnFlowerZone(t.x, t.z, {
                radius: 2.15,
                duration: 2.6,
                tickDmg: Math.max(8, Math.round(p.damage * 0.22)),
                critChance: p.critChance,
                ascended: Boolean(p.ascendedFx),
              });
              this.spawnShockwave(t.x, t.z, 2.2, 0xf8c971, 0.28);
            }
            if (p.skinProjStyle === 'eclipse_star_arrow') {
              this.spawnShockwave(p.x, p.z, 1.44, 0xa855f7, 0.22);
              this.spawnShockwave(p.x, p.z, 0.96, 0xffe799, 0.18);
              this.spawnParticles(p.x, 1.06, p.z, 0xffe799, 7, 5.6, 0.94);
              this.spawnParticles(p.x, 1.02, p.z, 0xa855f7, 6, 4.9, 0.86);
            } else if (p.skinProjStyle === 'shadow_kunai') {
              this.spawnShockwave(p.x, p.z, 1.40, 0xf472b6, 0.21);
              this.spawnShockwave(p.x, p.z, 0.92, 0xffdf80, 0.17);
              this.spawnParticles(p.x, 1.06, p.z, 0xf472b6, 7, 5.6, 0.94);
              this.spawnParticles(p.x, 1.02, p.z, 0xffdf80, 6, 4.8, 0.84);
            } else if (p.skinProjStyle === 'crescent_bolt') {
              this.spawnShockwave(p.x, p.z, 1.42, 0xc084fc, 0.22);
              this.spawnShockwave(p.x, p.z, 0.94, 0xffe38f, 0.18);
              this.spawnParticles(p.x, 1.06, p.z, 0xc084fc, 7, 5.6, 0.94);
              this.spawnParticles(p.x, 1.02, p.z, 0xffe38f, 6, 4.9, 0.86);
            } else if (p.skinProjStyle === 'diamond_lance') {
              this.spawnShockwave(p.x, p.z, 1.46, 0xff4d6d, 0.22);
              this.spawnShockwave(p.x, p.z, 0.96, 0xffe596, 0.18);
              this.spawnParticles(p.x, 1.06, p.z, 0xff4d6d, 7, 5.6, 0.92);
              this.spawnParticles(p.x, 1.02, p.z, 0xffeef2, 6, 4.8, 0.86);
            } else if (p.skinProjStyle === 'imperial_lance') {
              this.spawnShockwave(p.x, p.z, 1.48, 0xffe8a3, 0.22);
              this.spawnShockwave(p.x, p.z, 0.98, 0xff3855, 0.18);
              this.spawnParticles(p.x, 1.06, p.z, 0xffe8a3, 7, 5.8, 0.95);
              this.spawnParticles(p.x, 1.02, p.z, 0xff3855, 6, 5.0, 0.88);
            } else if (p.skinProjStyle === 'solar_comet') {
              this.spawnShockwave(p.x, p.z, 1.25, 0xffb347, 0.20);
              this.spawnShockwave(p.x, p.z, 0.85, 0xd946ef, 0.17);
              this.spawnParticles(p.x, 1.05, p.z, 0xffb347, 6, 5.2, 0.92);
              this.spawnParticles(p.x, 1.02, p.z, 0xd946ef, 5, 4.6, 0.84);
            } else {
              this.spawnParticles(p.x, 1.0, p.z, p.core.material.color.getHex(), 5, 4, 0.85);
              if (p.ascendedFx) {
                this.spawnParticles(p.x, 1.05, p.z, 0xffe57f, 4, 5.2, 0.9);
              }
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
        // Enemy / Boss / Trap / Unstable Ice Shard bullet vs Player
        let consumed = false;
        if (player.alive && dist2D(p.x, p.z, player.x, player.z) <= p.radius + player.radius * 0.72) {
          const res = player.takeHit(this.game, Boolean(p.hitsEnemies || p.hitsAll));
          if (res.type !== 'ignored') {
            if (p.leavesEmbers) player.applyBurn(3.5, this.game);
            if (p.frostStacks > 0) player.applyFrost(p.frostStacks, {}, this.game);
            if (p.poisonDuration > 0) player.applyPoison(p.poisonDuration, this.game);
            if (p.shockStacks > 0) player.applyShock(p.shockStacks, {}, this.game);
            if (p.slowDuration > 0 && player.applySlow) player.applySlow(p.slowDuration);
            consumed = true;
          }
        }
        // Enemy/Boss bullet vs Alchemion Forged Runes (enemies accidentally shooting a rune detonate it!)
        if (!consumed && this.alchemionRunes.length > 0) {
          for (const ar of [...this.alchemionRunes]) {
            if (!ar.alive) continue;
            if (dist2D(p.x, p.z, ar.x, ar.z) <= p.radius + ar.radius) {
              this.damageAlchemionRune(ar, 1, false);
              consumed = true;
              break;
            }
          }
        }
        // Enemy/Boss/Trap bullet vs Shadow Clones (clones can absorb shots as decoys!)
        if (!consumed && this.clones.length > 0) {
          for (const c of this.getLivingClones()) {
            if (dist2D(p.x, p.z, c.x, c.z) <= p.radius + c.radius * 0.85) {
              if (this.damageClone(c, 1)) {
                if (c.alive) {
                  if (p.leavesEmbers && c.applyBurn) c.applyBurn(3.5, this.game);
                  if (p.frostStacks > 0 && c.applyFrost) c.applyFrost(p.frostStacks, {}, this.game);
                  if (p.poisonDuration > 0 && c.applyPoison) c.applyPoison(p.poisonDuration, this.game);
                  if (p.shockStacks > 0 && c.applyShock) c.applyShock(p.shockStacks, {}, this.game);
                }
                consumed = true;
                break;
              }
            }
          }
        }
        // Enemy/Boss/Trap bullet vs Hefaestion's Celestial Turrets (turrets absorb shots as tactical cover!)
        if (!consumed && this.turrets.length > 0) {
          for (const tr of this.getLivingTurrets()) {
            if (dist2D(p.x, p.z, tr.x, tr.z) <= p.radius + tr.radius * 0.9) {
              if (this.damageTurret(tr, 1)) {
                consumed = true;
                break;
              }
            }
          }
        }
        // Enemy/Boss/Trap bullet vs Companion Pet (Option B tactical HP -> enters unique Rest Form at 0 HP!)
        const pet = this.game.pet;
        if (!consumed && pet && pet.isTargetable() && dist2D(p.x, p.z, pet.x, pet.z) <= p.radius + pet.radius * 0.85) {
          if (pet.takeHit(this.game, 1)) {
            consumed = true;
          }
        }
        // Trap darts, 6-way Ice Shards (hitsAll), and Poisoned Enemy Friendly-Fire shots (hitsEnemies)
        if (!consumed && (p.hitsEnemies || p.hitsAll)) {
          for (const t of targets) {
            if (!t.alive || t === p.shooterRef) continue;
            if (dist2D(p.x, p.z, t.x, t.z) <= p.radius + t.radius) {
              const effDmg = Math.max(1, Math.round(t.isBoss ? p.damage * 0.5 : p.damage));
              t.takeDamage(effDmg, this.game);
              if (t.alive) {
                if (p.slowDuration > 0 && t.applySlow) t.applySlow(p.slowDuration);
                if (p.leavesEmbers && t.applyBurn) t.applyBurn(3.5, this.game);
                if (p.frostStacks > 0 && t.applyFrost) t.applyFrost(p.frostStacks, {}, this.game);
                if (p.poisonDuration > 0 && t.applyPoison) t.applyPoison(p.poisonDuration, this.game);
                if (p.shockStacks > 0 && t.applyShock) t.applyShock(p.shockStacks, {}, this.game);
              }
              this.game.spawnFloatingText(t.x, 1.9, t.z, p.shooterRef ? `☠️ ${effDmg}` : `${effDmg}`, 'dmg');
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
      if (b.shadowMat) {
        b.shadowMat.opacity = (b.isEnemy ? 0.58 : b.ascendedFx ? 0.34 : 0.25) + p * 0.40;
      }
      if (b.innerFill) {
        b.innerFill.scale.setScalar(0.12 + p * 0.88);
        b.innerFill.material.opacity = 0.16 + p * 0.34;
      }

      // Solar-gold / Solar-Corona violet-amber comet sparks trailing behind meteors!
      const isSolarBomb = b.skinVfx?.bombStyle === 'solar_corona';
      if ((b.ascendedFx || b.isEnemy || isSolarBomb) && Math.random() < dt * (isSolarBomb ? 32 : b.ascendedFx ? 26 : 14)) {
        const sparkCol = isSolarBomb
          ? Math.random() < 0.36
            ? 0xa855f7
            : Math.random() < 0.6
            ? 0xff9224
            : 0xffe596
          : b.ascendedFx
          ? Math.random() < 0.55
            ? 0xffe57f
            : 0xff7b1c
          : b.color || 0xff6b35;
        this.particlePool.acquire(
          x + randRange(-0.22, 0.22),
          y,
          z + randRange(-0.22, 0.22),
          randRange(-1.2, 1.2),
          randRange(0.4, 1.8),
          randRange(-1.2, 1.2),
          sparkCol,
          0.28,
          b.isMega ? 1.20 : 0.84,
          3
        );
      }

      if (p >= 1) {
        const bombKb = b.knockback || (!b.isEnemy && b.weaponRef?.blastKnockback) || 0;
        this.explodeArea({
          x: b.targetX,
          z: b.targetZ,
          radius: b.radius,
          damage: b.damage,
          knockback: bombKb,
          color: b.color,
          ascendedFx: Boolean(b.ascendedFx),
          destroyCrates: b.destroyCrates ?? !b.isEnemy,
          leavesEmbers: b.leavesEmbers,
          applyBurnDuration: b.applyBurnDuration || (b.leavesEmbers ? 3.5 : 0),
          applyFrostStacks: b.applyFrostStacks || 0,
          applyPoisonDuration: b.applyPoisonDuration || 0,
          applyShockStacks: b.applyShockStacks || b.shockStacks || 0,
          emberDuration: b.emberDuration || 3.5,
          critChance: b.critChance,
          critMult: b.critMult,
          isEnemy: b.isEnemy,
          hitsAll: Boolean(b.hitsAll),
          shooterRef: b.shooterRef || null,
          weaponRef: b.weaponRef,
          fromClone: Boolean(b.fromClone),
          skinVfx: b.skinVfx || null,
          isMega: Boolean(b.isMega),
        });
        if (!b.isEnemy && bombKb >= 3.2) {
          this.spawnShockwave(b.targetX, b.targetZ, b.radius * 1.14, isSolarBomb ? 0xc084fc : 0xfff3d1, 0.25);
        }
        if (isSolarBomb) {
          this.game.sound.playSolarCoronaExplosion?.(Boolean(b.isMega));
        } else {
          this.game.sound.playExplosion(Boolean(b.isMega));
        }

        // Celestial Bloom Poison Mushroom / Mycelium Titan bombs leave lingering toxic puddles on impact!
        if (b.leavesPoisonPool) {
          this.spawnHazardZone(
            'poison',
            b.targetX,
            b.targetZ,
            b.poisonPoolRadius || Math.max(1.85, (b.radius || 1.9) * 0.92),
            b.poisonPoolDuration || 3.4,
            { safeForPlayer: !b.isEnemy }
          );
        }

        // Necropolis Thrower: emits 4 short spectral sparks in a '+' cross upon landing!
        if (b.crossSparks > 0) {
          const cnt = b.crossSparks;
          const sparkDmg = Math.max(12, Math.round((b.damage || 16) * 0.75));
          for (let s = 0; s < cnt; s++) {
            const ang = (s / cnt) * Math.PI * 2;
            this.spawnProjectile({
              x: b.targetX + Math.cos(ang) * 0.42,
              z: b.targetZ + Math.sin(ang) * 0.42,
              vx: Math.cos(ang) * 9.0,
              vz: Math.sin(ang) * 9.0,
              radius: 0.21,
              life: 0.68,
              fromPlayer: false,
              hitsEnemies: Boolean(b.hitsAll),
              shooterRef: b.shooterRef || null,
              damage: sparkDmg,
              color: b.color || 0x4af5c2,
              trailColor: 0xb8fff0,
            });
          }
        }

        // Vulkanox Lv5 / Supernova cluster sub-bombs (preserve Solar Corona skinVfx!)
        if (b.clusterBombs > 0) {
          const subKb = b.clusterKnockback || b.weaponRef?.clusterKnockback || 1.6;
          for (let c = 0; c < b.clusterBombs; c++) {
            const a = (c / b.clusterBombs) * Math.PI * 2 + Math.random() * 0.5;
            const d = randRange(1.8, 3.0);
            this.launchParabolicBomb({
              startX: b.targetX,
              startZ: b.targetZ,
              targetX: b.targetX + Math.cos(a) * d,
              targetZ: b.targetZ + Math.sin(a) * d,
              damage: Math.max(1, Math.round(b.damage * 0.48)),
              radius: 1.75,
              knockback: subKb,
              flightTime: 0.34,
              color: isSolarBomb ? 0xff9224 : b.ascendedFx ? 0xffe066 : 0xffbe0b,
              telegraphColor: isSolarBomb ? 0xa855f7 : undefined,
              skinVfx: b.skinVfx || null,
              ascendedFx: Boolean(b.ascendedFx),
              leavesEmbers: true,
              emberDuration: b.ascendedFx ? 3.2 : 2.5,
              critChance: b.critChance,
              critMult: b.critMult,
              fromClone: Boolean(b.fromClone),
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
      em.animTime = (em.animTime || 0) + dt;
      const fade = Math.min(1, em.life / 0.65);
      if (em.isMegaCaldera) {
        // Imposing 3D Caldera del Eclipse Solar animation: rooted spires + spinning magma rings + levitating Black-Sun!
        const eruptIn = Math.min(1, em.animTime / 0.24);
        const popEase = 1 - Math.pow(1 - eruptIn, 3);
        const settleScale = Math.min(1, Math.max(0.05, em.life / 0.45));
        if (em.calderaDisc) em.calderaDisc.rotation.z += dt * 0.55;
        if (em.calderaOuterRim) {
          em.calderaOuterRim.rotation.z += dt * 1.15;
          const os = 0.98 + Math.sin(em.animTime * 6.5) * 0.035;
          em.calderaOuterRim.scale.set(os, os, 1);
        }
        if (em.calderaInnerRim) em.calderaInnerRim.rotation.z -= dt * 1.85;
        if (em.calderaCenter) {
          em.calderaCenter.position.y = 0.94 + Math.sin(em.animTime * 3.0) * 0.14;
          em.calderaCenter.rotation.y += dt * 1.45;
          const cs = popEase * settleScale * (1.0 + Math.sin(em.animTime * 5.2) * 0.05);
          em.calderaCenter.scale.setScalar(cs);
        }
        if (em.calderaOrbit) {
          em.calderaOrbit.rotation.y -= dt * 2.8;
          em.calderaOrbit.rotation.x = Math.sin(em.animTime * 2.0) * 0.22;
        }
        if (em.calderaSpires) {
          for (let s = 0; s < em.calderaSpires.length; s++) {
            const sp = em.calderaSpires[s];
            const spScale = sp.baseScale * popEase * settleScale * (0.97 + Math.sin(em.animTime * 3.8 + sp.phase) * 0.045);
            sp.group.scale.setScalar(spScale);
          }
        }
        if (em.calderaFlames) {
          for (let f = 0; f < em.calderaFlames.length; f++) {
            const fl = em.calderaFlames[f];
            const flicker = 0.84 + Math.sin(em.animTime * 11.5 + fl.phase) * 0.28;
            fl.mesh.scale.set(0.92 + Math.cos(em.animTime * 8.5 + fl.phase) * 0.14, flicker * popEase * settleScale, 0.92);
            fl.mesh.position.y = fl.baseY * flicker * popEase;
            fl.mesh.rotation.y += dt * 2.4;
          }
        }
      } else if (em.isSolarCorona) {
        em.mesh.rotation.y += dt * 0.72;
      }
      em.mesh.traverse((child) => {
        if (child.isMesh && child.material && child.material.transparent) {
          const baseOp = child.material.userData?.baseOpacity ?? 0.45;
          child.material.opacity = baseOp * fade;
        }
      });

      const emberRate = em.isMegaCaldera ? 24 : em.isSolarCorona ? 14 : em.ascendedFx ? 12 : 8;
      if (Math.random() < dt * emberRate) {
        const emCol = em.isSolarCorona
          ? Math.random() < 0.36
            ? 0xa855f7
            : Math.random() < 0.52
            ? 0xff9224
            : 0xffe596
          : em.ascendedFx && Math.random() < 0.5
          ? 0xfff0a0
          : 0xffbe0b;
        this.particlePool.acquire(
          em.x + randRange(-em.radius * 0.78, em.radius * 0.78),
          em.isMegaCaldera ? randRange(0.22, 0.75) : 0.2,
          em.z + randRange(-em.radius * 0.78, em.radius * 0.78),
          0,
          randRange(em.isMegaCaldera ? 1.8 : 1.4, em.isMegaCaldera ? 4.1 : 3.2),
          0,
          emCol,
          em.isMegaCaldera ? 0.46 : 0.36,
          em.isMegaCaldera ? 1.05 : em.ascendedFx || em.isSolarCorona ? 0.88 : 0.7,
          0
        );
      }

      if (em.tickTimer <= 0) {
        em.tickTimer = 0.45;
        if (em.isEnemy) {
          const pl = this.game.player;
          if (pl && pl.alive && dist2D(em.x, em.z, pl.x, pl.z) <= em.radius + pl.radius * 0.65) {
            pl.applyBurn(2.8, this.game);
          }
          for (const c of this.getLivingClones()) {
            if (dist2D(em.x, em.z, c.x, c.z) <= em.radius + c.radius * 0.65 && c.applyBurn) {
              c.applyBurn(2.8, this.game);
            }
          }
        }
        if (!em.isEnemy || em.hitsAll) {
          const burnDmg = em.ascendedFx ? 13 : 9;
          for (const t of targets) {
            if (dist2D(em.x, em.z, t.x, t.z) <= em.radius + t.radius) {
              this.damageTarget(t, burnDmg, 0.08, 1.6, null);
              if (t.alive && t.applyBurn) t.applyBurn(2.8, this.game);
            }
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
          const gained = this.game.addRunGold(pk.value);
          this.game.sound.playManaPickup();
          this.game.spawnFloatingText(player.x, 2.0, player.z, `+${gained} 🪙`, 'gold');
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
      const p = 1 - t;
      const isUmbral = vf.type === 'umbral_rift' || vf.type === 'umbral_portal';
      const isAureliusErupt =
        vf.type === 'aurelius_twilight_eruption' ||
        vf.type === 'aurelius_prestige_eruption' ||
        vf.type === 'aurelius_prestige_seal';
      const alphaScale = vf.type === 'black_moon_beam'
        ? Math.min(1, t * 2.15)
        : vf.type === 'black_moon_scorch' || isAureliusErupt
        ? Math.min(1, t * 1.60)
        : isUmbral
        ? Math.min(1, t * 1.45)
        : t;

      vf.mesh.traverse((child) => {
        if (child.isMesh && child.material && child.material.transparent) {
          const baseOp = child.material.userData?.baseOpacity ?? 0.9;
          child.material.opacity = alphaScale * baseOp;
        }
      });

      if (vf.type === 'beam') {
        vf.mesh.scale.z = (vf.baseScaleZ || 1) * (0.35 + t * 0.65);
      } else if (vf.type === 'black_moon_beam') {
        const popEase = 1 - Math.pow(1 - Math.min(1, p * 5.2), 3);
        const tailPinch = t < 0.45 ? 0.16 + (t / 0.45) * 0.88 : 1.04 + Math.sin(p * Math.PI * 10) * 0.05;
        if (vf.beamTex) {
          vf.beamTex.offset.x -= dt * 4.8;
        }
        if (vf.coreBandGroup) {
          vf.coreBandGroup.scale.set(1, tailPinch * popEase, tailPinch * popEase);
        }
        if (vf.helixGroup) {
          vf.helixGroup.rotation.x += dt * 10.5;
          const hs = popEase * (0.28 + Math.min(1, t * 1.7) * 0.82);
          vf.helixGroup.scale.set(1, hs, hs);
        }
        if (vf.muzzleGate) {
          const ms = 0.62 + popEase * 0.46;
          vf.muzzleGate.scale.setScalar(ms);
          vf.muzzleGate.rotation.x += dt * 2.4;
          if (vf.mRingOuter) vf.mRingOuter.rotation.z += dt * 5.4;
          if (vf.mRingInner) vf.mRingInner.rotation.z -= dt * 7.8;
        }
        if (vf.beamRings) {
          for (let r = 0; r < vf.beamRings.length; r++) {
            const br = vf.beamRings[r];
            br.mesh.position.x = Math.min(vf.finalLen - 0.35, br.startX + p * br.speed);
            br.mesh.rotation.z += dt * (r % 2 === 0 ? 5.2 : -5.2);
            const rs = br.baseScale * (0.78 + popEase * 0.36 + p * 0.24);
            br.mesh.scale.setScalar(rs);
          }
        }
        if (vf.beamShards) {
          for (let k = 0; k < vf.beamShards.length; k++) {
            const bs = vf.beamShards[k];
            bs.mesh.position.z = bs.startZ + bs.dirZ * p * 1.15;
            bs.mesh.position.y = bs.startY + p * 0.55;
            bs.mesh.rotation.y += dt * 7.5;
            bs.mesh.rotation.x += dt * 4.5;
          }
        }
        if (vf.impactCrown) {
          const icScale = popEase * (0.85 + Math.sin(p * Math.PI * 6) * 0.14);
          vf.impactCrown.scale.setScalar(icScale);
          vf.impactCrown.rotation.y += dt * 4.6;
          vf.impactCrown.rotation.x += dt * 2.8;
        }
      } else if (vf.type === 'black_moon_scorch') {
        const popEase = 1 - Math.pow(1 - Math.min(1, p * 4.6), 3);
        if (vf.originSeal) {
          vf.originSeal.rotation.z += dt * 1.85;
          const os = 0.64 + popEase * 0.42;
          vf.originSeal.scale.set(os, os, 1);
        }
        if (vf.impactSeal) {
          vf.impactSeal.rotation.z -= dt * 2.45;
          const isc = 0.60 + popEase * 0.48;
          vf.impactSeal.scale.set(isc, isc, 1);
        }
        if (t > 0.15 && Math.random() < dt * 18) {
          const d = Math.random() * vf.finalLen;
          const sideOff = randRange(-0.85, 0.85);
          const perp = vf.angle + Math.PI / 2;
          this.particlePool.acquire(
            vf.ox + Math.cos(vf.angle) * d + Math.cos(perp) * sideOff,
            randRange(0.18, 0.65),
            vf.oz + Math.sin(vf.angle) * d + Math.sin(perp) * sideOff,
            0,
            randRange(1.5, 3.4),
            0,
            Math.random() < 0.48 ? 0xffe38f : 0xc084fc,
            0.42,
            0.94,
            0
          );
        }
      } else if (vf.type === 'umbral_rift') {
        const popEase = 1 - Math.pow(1 - Math.min(1, p * 3.8), 3);
        if (vf.riftSeal) {
          vf.riftSeal.rotation.z += dt * 2.4;
          const sScale = 0.68 + popEase * 0.36;
          vf.riftSeal.scale.set(sScale, sScale, 1);
        }
        if (vf.shadowPillar) {
          const w = (1.18 - p * 0.62) * popEase;
          vf.shadowPillar.scale.set(Math.max(0.18, w), 0.72 + popEase * 0.35, Math.max(0.18, w));
          vf.shadowPillar.rotation.y += dt * 3.2;
        }
        if (vf.helixRings) {
          for (let r = 0; r < vf.helixRings.length; r++) {
            const hr = vf.helixRings[r];
            hr.mesh.position.y = hr.startY + p * hr.rise;
            hr.mesh.rotation.z += dt * 4.8 * hr.dir;
            const rs = 0.85 + p * 0.42;
            hr.mesh.scale.set(rs, rs, 1);
          }
        }
        if (vf.crossSlashes) {
          const slashPop = 1 - Math.pow(1 - Math.min(1, p * 2.6), 3);
          for (let s = 0; s < vf.crossSlashes.length; s++) {
            const cs = vf.crossSlashes[s];
            cs.group.scale.setScalar(0.50 + slashPop * 1.18);
            cs.group.rotation.y += dt * (4.6 - p * 2.4) * cs.spinDir;
          }
        }
        if (vf.riftShards) {
          for (let k = 0; k < vf.riftShards.length; k++) {
            const rs = vf.riftShards[k];
            rs.mesh.position.y = rs.startY + p * rs.rise;
            rs.mesh.rotation.y += dt * 6.0;
          }
        }
      } else if (vf.type === 'umbral_portal') {
        const popEase = 1 - Math.pow(1 - Math.min(1, p * 4.2), 3);
        if (vf.portalSeal) {
          vf.portalSeal.rotation.z -= dt * 3.1;
          const ps = 0.58 + popEase * 0.48;
          vf.portalSeal.scale.set(ps, ps, 1);
        }
        if (vf.portalRing) {
          vf.portalRing.position.y = 0.22 + p * 2.15;
          const rs = 0.82 + p * 0.45;
          vf.portalRing.scale.set(rs, rs, 1);
        }
        if (vf.portalSpikes) {
          for (let k = 0; k < vf.portalSpikes.length; k++) {
            const sp = vf.portalSpikes[k];
            sp.scale.set(1.0 - p * 0.38, popEase * (1.15 - p * 0.45), 1.0 - p * 0.38);
            sp.position.y = 0.72 + p * 0.65;
          }
        }
        if (vf.tetherGroup) {
          const pulse = 0.85 + Math.sin(p * Math.PI * 6) * 0.22;
          vf.tetherGroup.scale.set(1, pulse * (1.0 - p * 0.45), pulse);
        }
      } else if (vf.type === 'aurelius_twilight_eruption') {
        const popEase = 1 - Math.pow(1 - Math.min(1, p * 4.0), 3);
        if (vf.sealDisc) {
          vf.sealDisc.rotation.z += dt * 2.2;
          const sc = 0.66 + popEase * 0.40;
          vf.sealDisc.scale.set(sc, sc, 1);
        }
        if (vf.pillar) {
          const w = (1.18 - p * 0.56) * popEase;
          vf.pillar.scale.set(Math.max(0.20, w), 0.72 + popEase * 0.36, Math.max(0.20, w));
          vf.pillar.rotation.y += dt * 3.4;
        }
        if (vf.slashGroup) {
          const slashPop = 1 - Math.pow(1 - Math.min(1, p * 2.8), 3);
          vf.slashGroup.scale.setScalar(0.48 + slashPop * 1.12);
          vf.slashGroup.rotation.y += dt * (5.2 - p * 2.6);
        }
        if (vf.helixRings) {
          for (let r = 0; r < vf.helixRings.length; r++) {
            const hr = vf.helixRings[r];
            hr.mesh.position.y = hr.startY + p * hr.rise;
            hr.mesh.rotation.z += dt * 5.0 * hr.dir;
            const rs = 0.86 + p * 0.44;
            hr.mesh.scale.set(rs, rs, 1);
          }
        }
        if (vf.crystals) {
          for (let k = 0; k < vf.crystals.length; k++) {
            const cr = vf.crystals[k];
            cr.mesh.position.y = cr.startY + p * cr.rise;
            cr.mesh.rotation.y += dt * 5.6;
          }
        }
      } else if (vf.type === 'aurelius_prestige_eruption') {
        const popEase = 1 - Math.pow(1 - Math.min(1, p * 4.2), 3);
        if (vf.pillar) {
          const w = (1.22 - p * 0.58) * popEase;
          vf.pillar.scale.set(Math.max(0.22, w), 0.76 + popEase * 0.38, Math.max(0.22, w));
          vf.pillar.rotation.y += dt * 3.6;
        }
        if (vf.helixRings) {
          for (let r = 0; r < vf.helixRings.length; r++) {
            const hr = vf.helixRings[r];
            hr.mesh.position.y = hr.startY + p * hr.rise;
            hr.mesh.rotation.z += dt * 5.4 * hr.dir;
            const rs = 0.84 + p * 0.50;
            hr.mesh.scale.set(rs, rs, 1);
          }
        }
        if (vf.crossSlashes) {
          const slashPop = 1 - Math.pow(1 - Math.min(1, p * 2.7), 3);
          for (let s = 0; s < vf.crossSlashes.length; s++) {
            const cs = vf.crossSlashes[s];
            cs.group.scale.setScalar(0.50 + slashPop * 1.24);
            cs.group.rotation.y += dt * (4.8 - p * 2.2) * cs.spinDir;
          }
        }
        if (vf.sovereignSwords) {
          // 8 Levitating Imperial Sword-Lances erupt upward, orbit majestically & launch skyward!
          const swordEase = 1 - Math.pow(1 - Math.min(1, p * 3.2), 3);
          for (let k = 0; k < vf.sovereignSwords.length; k++) {
            const sw = vf.sovereignSwords[k];
            const curAng = sw.angle + p * 1.45;
            const curRad = sw.baseRad * (0.86 + swordEase * 0.24 + p * 0.14);
            sw.group.position.set(
              Math.cos(curAng) * curRad,
              sw.startY + p * sw.rise,
              Math.sin(curAng) * curRad
            );
            sw.group.rotation.y = -curAng + Math.PI / 2;
            const sSc = 0.72 + swordEase * 0.42;
            sw.group.scale.setScalar(sSc);
          }
        }
        if (vf.monoliths) {
          for (let k = 0; k < vf.monoliths.length; k++) {
            const m = vf.monoliths[k];
            m.mesh.position.y = m.startY + p * m.rise;
            m.mesh.rotation.y += dt * 6.2;
          }
        }
      } else if (vf.type === 'aurelius_prestige_seal') {
        const popEase = 1 - Math.pow(1 - Math.min(1, p * 4.8), 3);
        if (vf.throneSeal) {
          vf.throneSeal.rotation.z += dt * 1.25;
          const ts = 0.62 + popEase * 0.42;
          vf.throneSeal.scale.set(ts, ts, 1);
        }
        if (vf.throneRim) {
          vf.throneRim.rotation.z -= dt * 2.1;
          const rs = 0.66 + popEase * 0.40 + Math.sin(p * Math.PI * 8) * 0.025;
          vf.throneRim.scale.set(rs, rs, 1);
        }
        if (t > 0.15 && Math.random() < dt * 20) {
          const a = Math.random() * Math.PI * 2;
          const r = randRange(0.45, vf.sealRadius || 2.8);
          this.particlePool.acquire(
            vf.px + Math.cos(a) * r,
            randRange(0.18, 0.72),
            vf.pz + Math.sin(a) * r,
            0,
            randRange(1.8, 3.8),
            0,
            Math.random() < 0.45 ? 0xffe696 : Math.random() < 0.75 ? 0xff2b55 : 0xfafbfd,
            0.46,
            0.95,
            0
          );
        }
      } else if (vf.type === 'aurelius_prestige_finale') {
        const popEase = 1 - Math.pow(1 - Math.min(1, p * 3.4), 3);
        if (vf.crownRing) {
          const rs = 0.85 + popEase * 2.15;
          vf.crownRing.scale.set(rs, rs, 1);
          vf.crownRing.position.y = 0.85 + p * 0.95;
        }
        if (vf.crownDisc) {
          vf.crownDisc.rotation.z -= dt * 3.6;
          const ds = 0.72 + popEase * 0.68;
          vf.crownDisc.scale.set(ds, ds, 1);
        }
        if (vf.finaleShards) {
          for (let k = 0; k < vf.finaleShards.length; k++) {
            const fs = vf.finaleShards[k];
            const dist = 0.9 + popEase * 2.65;
            fs.mesh.position.set(Math.cos(fs.angle) * dist, 1.0 + p * 1.15, Math.sin(fs.angle) * dist);
            fs.mesh.rotation.y += dt * 7.5;
          }
        }
      }

      if (vf.life <= 0) {
        this._releaseTransient(vf);
        this.vfxTransient.splice(i, 1);
      }
    }
  }
}
