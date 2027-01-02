// Season I ("Eclipse del Olimpo") Bespoke 3D Divine Skin & Weapon Skin Model Builders
// - Crafted with merged low-poly faceted geometry + crisp ink outlines matching ASCENSION OF GODS' visual DNA.
// - Every skin supports Base & Ascended 3D forms, articulated wings/halos/orbs, and full animation interface:
//   { root, bodyGroup, weaponPivot, offhandWeaponPivot, leftLeg, rightLeg, auraRing, shadowBlob,
//     ascendedHalo, runeOrbGroup, runeOrbGroup2, dualFuryAura, fairyWingL, fairyWingR, paralysisIcon }

import * as THREE from 'three';
import {
  getToonGradientMap,
  getRuneRingTexture,
  getFootRingTexture,
  getTwilightFuryAuraTexture,
  getTwilightFuryVortexTexture,
  getImperialMandalaTexture,
  getPorcelainRubyMandalaTexture,
  getPorcelainRubyVortexTexture,
  getPorcelainRubyCrownSealTexture,
  getBlackMoonMandalaTexture,
  getUmbralCoronaMandalaTexture,
  getSolarCoronaMandalaTexture,
  getSolarEclipseHaloTexture,
  getUmbralShadowFlameWingTexture,
  getUmbralPillarVeilTexture,
  getPetaliaEclipseMothWingTexture,
  getPetaliaStarryVelvetTexture,
  getPetaliaEclipseMandalaTexture,
} from '../core/textures.js';
import {
  PRIM,
  mergeParts,
  cachedMergeParts,
  ensureOutlineNormals,
  cachedGeometry,
} from '../core/geometry.js';
import { SKINS_DATA, WEAPON_SKINS_DATA } from '../data/skins.js';
import { GODS_DATA } from '../data/gods.js';

/**
 * Unified animation helper for all God & Skin ascended halos, ground mandalas/flame crowns,
 * articulated wings/floating blades/crystal wings, flowing multi-panel capes, and animated weapon skin rings/crystals.
 * Guarantees consistent upright/horizontal behavior across Lobby, Lobby Inspect, Sanctuary,
 * Combat Player, Shadow Clones, and the 3D Turntable Previewer!
 */
export function animateGodHaloAndExtras(
  model,
  dt,
  time,
  { dualActive = false, excitedWings = false, phase = 0, attackBoost = 0, isMoving = false, walkCycle = 0, umbralSurge = 0 } = {}
) {
  if (!model) return;
  const surge = Math.max(0, Math.min(1, umbralSurge || 0));

  // 1) Ascended Halo (overhead straight horizontal orbitY, upright fixed-spire back halo, or classic vertical spin)
  if (model.ascendedHalo) {
    const ah = model.ascendedHalo;
    if (ah.userData?.orbitY) {
      // Strictly upright & straight horizontal orbit — never tilts/cartwheels sideways!
      ah.rotation.set(0, 0, 0);
      const ovBoost = dualActive ? Math.max(0.88, surge) : surge;
      const spin = ovBoost > 0.02 ? 4.4 + ovBoost * 2.2 : 1.15;
      if (ah.userData.orbitRing) ah.userData.orbitRing.rotation.y += dt * spin;
      if (ah.userData.sunGroup) {
        const sunScale = ovBoost > 0.02
          ? 1.24 + ovBoost * 0.14 + Math.sin(time * 13.5 + phase) * 0.10
          : 1.0 + Math.sin(time * 3.8 + phase) * 0.05;
        ah.userData.sunGroup.scale.setScalar(sunScale);
      }
      const cov = ah.userData.crownOverdrive;
      if (cov) {
        const covOn = ovBoost > 0.02;
        if (cov.solarBurstRays) {
          cov.solarBurstRays.visible = covOn;
          if (covOn) {
            cov.solarBurstRays.rotation.z += dt * 4.8;
            const rs = 0.78 + ovBoost * 0.56 + Math.sin(time * 15.0 + phase) * 0.08;
            cov.solarBurstRays.scale.setScalar(rs);
            if (cov.rayMatGold) cov.rayMatGold.opacity = 0.88 * ovBoost;
            if (cov.rayMatViolet) cov.rayMatViolet.opacity = 0.86 * ovBoost;
          }
        }
        if (cov.crownShockRing) {
          cov.crownShockRing.visible = covOn;
          if (covOn) {
            const cyc = (time * 1.9 + phase) % 1.0;
            cov.crownShockRing.scale.setScalar(0.65 + cyc * 1.55);
            if (cov.shockMat) cov.shockMat.opacity = (1.0 - cyc) * 0.88 * ovBoost;
          }
        }
      }
      ah.position.y = (ah.userData.baseY ?? 2.38) + Math.sin(time * 2.5 + phase) * 0.045 + ovBoost * 0.08;
      const hPulse = ovBoost > 0.02 ? 1.14 + ovBoost * 0.08 + Math.sin(time * 11.0) * 0.06 : 1.0;
      ah.scale.setScalar(hPulse);
    } else if (ah.userData?.fixedSpireBackHalo) {
      // Prestige Upright Sunburst / 7-Phase Lunar / Umbral Crescent / Solar Eclipse / Porcelain-Ruby Halo:
      // keeps 12 o'clock spire regally upright while inner ring rotates — AND erupts in full Total Eclipse Supernova on cast/Fury!
      ah.rotation.z = 0;
      const fx = ah.userData.eclipseCastFX;
      const fxSurge = fx?.triggerOnDual ? Math.max(surge, dualActive ? 0.92 : 0) : surge;
      const atkKick = fx ? attackBoost * 0.10 : 0;
      const spin = fxSurge > 0 ? 1.35 + fxSurge * 6.4 : dualActive ? 4.6 : 1.25 + atkKick * 9.0;
      if (ah.userData.innerSpinRing) ah.userData.innerSpinRing.rotation.z += dt * spin;
      if (fx) {
        const baseY = ah.userData.baseY ?? 1.98;
        const hPulse = fxSurge > 0
          ? 1.0 + fxSurge * 0.34 + Math.sin(time * 15.0 + phase) * (0.065 * fxSurge)
          : 1.0 + atkKick * 0.78 + Math.sin(time * 3.2 + phase) * 0.028;
        ah.scale.setScalar(hPulse);
        ah.position.y = baseY + fxSurge * 0.14 + Math.sin(time * (fxSurge > 0 ? 11.0 : 2.8) + phase) * (fxSurge > 0 ? 0.032 : 0.018);
        ah.rotation.x = fxSurge * 0.14;

        // Luminous Eclipse Corona plasma aura breathes in idle (or stays hidden at 0.0 in idle!), kicks on shots & blazes on cast/Fury!
        if (fx.coronaAuraMesh) {
          const idleOp = fx.idleAuraOpacity ?? 0.88;
          const idleSideOp = fx.idleSideOpacity ?? 0.56;
          const auraVisible = idleOp > 0.01 || fxSurge > 0.01 || atkKick > 0.01;
          fx.coronaAuraMesh.visible = auraVisible;
          if (auraVisible) {
            fx.coronaAuraMesh.rotation.z -= dt * (fxSurge > 0 ? 2.4 : 0.38 + atkKick * 3.0);
            const aScale = 1.0 + fxSurge * 0.24 + atkKick * 0.8 + Math.sin(time * (fxSurge > 0 ? 14.0 : 3.6) + phase) * (0.035 + fxSurge * 0.05);
            fx.coronaAuraMesh.scale.setScalar(aScale);
            if (fx.coronaAuraMat) fx.coronaAuraMat.opacity = Math.min(1.0, idleOp + fxSurge * (0.98 - idleOp) + atkKick * 0.45);
            if (fx.coronaSideMat) fx.coronaSideMat.opacity = Math.min(0.88, idleSideOp + fxSurge * (0.84 - idleSideOp) + atkKick * 0.30);
          }
        }

        // Total Eclipse Singularity Core (dark eclipsed core + blazing diamond corona ring!)
        if (fx.eclipseSingularity) {
          const coreActive = fxSurge > 0.02;
          fx.eclipseSingularity.visible = coreActive;
          if (coreActive) {
            const cScale = Math.min(1.14, fxSurge * 1.18) * (0.96 + Math.sin(time * 16.0 + phase) * 0.07);
            fx.eclipseSingularity.scale.setScalar(cScale);
            fx.eclipseSingularity.rotation.z -= dt * 3.6;
            if (fx.eclipseDiamondMat) fx.eclipseDiamondMat.opacity = Math.min(1.0, fxSurge * 1.15);
          }
        }

        // 8 Spinning Sunburst Prominence Rays bursting outward from the back halo!
        if (fx.eclipseRays) {
          const raysActive = fxSurge > 0.02;
          fx.eclipseRays.visible = raysActive;
          if (raysActive) {
            fx.eclipseRays.rotation.z += dt * 5.8;
            const rScale = 0.68 + fxSurge * 0.78 + Math.sin(time * 18.0 + phase) * 0.08;
            fx.eclipseRays.scale.setScalar(rScale);
            if (fx.rayMatGold) fx.rayMatGold.opacity = 0.90 * fxSurge;
            if (fx.rayMatViolet) fx.rayMatViolet.opacity = 0.86 * fxSurge;
          }
        }

        // Expanding Vertical Back-Halo Corona Shockwave Ring pulsing off the god's back!
        if (fx.eclipseShockRing) {
          const waveActive = fxSurge > 0.04;
          fx.eclipseShockRing.visible = waveActive;
          if (waveActive) {
            const cycle = (time * 1.85 + phase) % 1.0;
            const wScale = 0.85 + cycle * 1.65;
            fx.eclipseShockRing.scale.setScalar(wScale);
            if (fx.shockRingMat) fx.shockRingMat.opacity = (1.0 - cycle) * 0.90 * fxSurge;
          }
        }

        // Orbiting 3D Emblems (Lunar Crescents / Imperial Sovereign Lances & Ruby Gems) circling the back halo!
        if (fx.orbitingCrescents) {
          const ocActive = fxSurge > 0.02;
          fx.orbitingCrescents.visible = ocActive;
          if (ocActive) {
            fx.orbitingCrescents.rotation.z -= dt * 4.2;
            const ocScale = 0.84 + fxSurge * 0.42 + Math.sin(time * 12.0 + phase) * 0.06;
            fx.orbitingCrescents.scale.setScalar(ocScale);
          }
        }
      } else {
        const hPulse = dualActive
          ? 1.16 + Math.sin(time * 11.5) * 0.07
          : surge > 0
          ? 1.0 + surge * 0.17 + Math.sin(time * 13.0 + phase) * (0.065 * surge)
          : 1.0 + Math.sin(time * 3.0 + phase) * 0.025;
        ah.scale.setScalar(hPulse);
      }
    } else if (dualActive) {
      ah.rotation.z += dt * 4.8;
      const hPulse = 1.22 + Math.sin(time * 12.0) * 0.10;
      ah.scale.setScalar(hPulse);
    } else {
      ah.rotation.z += dt * 1.15;
      ah.scale.setScalar(1.0);
    }
  }

  // 2) Ascended Ground Crown / Imperial, Porcelain-Ruby, Black Moon & Umbral Corona Floor Mandalas
  if (model.footFlameCrown) {
    const ffc = model.footFlameCrown;
    if (ffc.userData?.isMandala) {
      ffc.rotation.y += dt * (dualActive ? 1.65 : surge > 0 ? 0.42 + surge * 2.2 : 0.42);
      const ms = (dualActive ? 1.18 : 1.0 + surge * 0.24) + Math.sin(time * (dualActive || surge > 0 ? 10.0 : 3.2) + phase) * (surge > 0 ? 0.06 : 0.035);
      ffc.scale.set(ms, 1.0, ms);
    } else {
      ffc.rotation.y -= dt * (dualActive ? 3.2 : 0.9);
      const fs = (dualActive ? 1.14 : 0.98) + Math.sin(time * (dualActive ? 12.0 : 5.4) + phase) * 0.05;
      ffc.scale.set(fs, (dualActive ? 1.32 : 0.96) + Math.sin(time * 8.4 + phase) * 0.12, fs);
    }
  }
  if (model.runeOrbGroup?.userData?.isCloneSparkles) {
    model.runeOrbGroup.rotation.y += dt * 1.45;
  }

  // 2B) Self-Cast Blazing Umbral / Eclipse Vortex Aura (ONLY active on the god himself when umbralSurge > 0!)
  if (model.umbralCastAura) {
    const ua = model.umbralCastAura;
    const active = surge > 0.01;
    ua.visible = active;
    if (active) {
      ua.rotation.y += dt * 3.8;
      const uScale = 0.96 + surge * 0.28 + Math.sin(time * 12.0) * 0.05;
      ua.scale.set(uScale, 0.85 + surge * 0.42, uScale);
      if (ua.userData.ringMat) ua.userData.ringMat.opacity = 0.94 * surge;
      if (ua.userData.flameMatA) ua.userData.flameMatA.opacity = 0.86 * surge;
      if (ua.userData.flameMatB) ua.userData.flameMatB.opacity = 0.90 * surge;
      if (ua.userData.veilMat) ua.userData.veilMat.opacity = 0.78 * surge;
      if (ua.userData.innerSpinRim) {
        ua.userData.innerSpinRim.rotation.z -= dt * 7.6;
      }
      const tongues = ua.userData.flameTongues;
      if (tongues) {
        for (let i = 0; i < tongues.length; i++) {
          const tg = tongues[i];
          const ph = i * 0.88;
          tg.position.y = 0.36 + ((time * 2.6 + ph) % 1.0) * 0.98;
          tg.scale.y = 0.90 + Math.sin(time * 14.0 + ph) * 0.38;
        }
      }
      const shards = ua.userData.risingShards;
      if (shards) {
        for (let i = 0; i < shards.length; i++) {
          const sh = shards[i];
          const ph = i * 1.57;
          sh.position.y = 0.55 + ((time * 2.1 + ph) % 1.0) * 1.25;
          sh.rotation.y += dt * 6.5;
          const pulse = 0.85 + Math.sin(time * 12.0 + ph) * 0.22;
          const bs = sh.userData.baseScale;
          if (bs) {
            sh.scale.set(bs[0] * pulse, bs[1] * pulse, bs[2] * pulse);
          } else {
            sh.scale.setScalar(pulse);
          }
        }
      }
    }
  }

  // 3) Articulated Wings, Crystalline Ruby/Amethyst Wings, Shadow-Flame Wings, OR 8 Floating Imperial Blades Fan!
  if (model.fairyWingL && model.fairyWingR) {
    const isBladeFan = Boolean(model.fairyWingL.userData?.isBladeFan);
    const isCrystalWing = Boolean(model.fairyWingL.userData?.isCrystalWing);
    const isFloatingShards = Boolean(model.fairyWingL.userData?.isFloatingShards);
    const isUmbralFlameWing = Boolean(model.fairyWingL.userData?.isUmbralFlameWing);
    if (isBladeFan) {
      // Floating Imperial Blades breathe gently outward & hum briskly during Furia del Trono Imperial!
      const bFreq = dualActive ? 11.0 : excitedWings ? 6.5 : 3.4;
      const bAmp = dualActive ? 0.18 : excitedWings ? 0.12 : 0.075;
      const fan = Math.sin(time * bFreq + phase) * bAmp;
      const spreadOff = dualActive ? 0.14 : 0.0;
      model.fairyWingL.rotation.y = 0.16 + spreadOff + fan;
      model.fairyWingR.rotation.y = -0.16 - spreadOff - fan;
      model.fairyWingL.position.y = (model.fairyWingL.userData.baseY ?? 1.06) + Math.sin(time * 3.8 + phase) * 0.045;
      model.fairyWingR.position.y = (model.fairyWingR.userData.baseY ?? 1.06) + Math.sin(time * 3.8 + phase) * 0.045;
    } else if (isUmbralFlameWing) {
      // Nyxario N1 Organic Tattered Shadow-Flame Wings: calm fiery breath in idle, IGNITES into roaring living fire & wide dramatic wingbeats on cast (`umbralSurge > 0`)!
      const fFreq = surge > 0 ? 11.8 : dualActive ? 8.8 : excitedWings ? 6.2 : 3.2;
      const fAmp = surge > 0 ? 0.36 * surge + 0.08 : dualActive ? 0.20 : excitedWings ? 0.15 : 0.085;
      const sweep = Math.sin(time * fFreq + phase) * fAmp;
      const spread = surge * 0.22 + (dualActive ? 0.14 : isMoving ? 0.08 : 0.0);
      const liftTilt = surge * 0.18;
      model.fairyWingL.rotation.y = 0.20 + spread + sweep;
      model.fairyWingR.rotation.y = -0.20 - spread - sweep;
      model.fairyWingL.rotation.z = sweep * (surge > 0 ? 0.34 : 0.18) - liftTilt;
      model.fairyWingR.rotation.z = -sweep * (surge > 0 ? 0.34 : 0.18) + liftTilt;
      const wScale = 1.0 + surge * 0.20 + (surge > 0 ? Math.sin(time * 15.0 + phase) * 0.05 * surge : 0);
      model.fairyWingL.scale.setScalar(wScale);
      model.fairyWingR.scale.setScalar(wScale);
      model.fairyWingL.position.y = (model.fairyWingL.userData.baseY ?? 1.04) + Math.sin(time * (surge > 0 ? 9.0 : 3.4) + phase) * (0.036 + surge * 0.04);
      model.fairyWingR.position.y = (model.fairyWingR.userData.baseY ?? 1.04) + Math.sin(time * (surge > 0 ? 9.0 : 3.4) + phase) * (0.036 + surge * 0.04);
      for (const wing of [model.fairyWingL, model.fairyWingR]) {
        const flOuter = wing.userData?.flameOuterMesh;
        if (flOuter) {
          const sx = 1.0 + Math.sin(time * (surge > 0 ? 16.0 : 6.8) + phase) * (0.045 + surge * 0.075);
          const sy = 1.0 + Math.cos(time * (surge > 0 ? 18.0 : 7.8) + phase + 0.7) * (0.055 + surge * 0.095);
          flOuter.scale.set(sx, sy, 1.0);
          flOuter.rotation.z = Math.sin(time * (surge > 0 ? 12.0 : 4.6) + phase) * (0.032 + surge * 0.05);
        }
        const flLayer2 = wing.userData?.flameLayer2Mesh;
        if (flLayer2) {
          const sx2 = 1.02 + Math.cos(time * (surge > 0 ? 19.0 : 8.8) + phase + 1.2) * (0.065 + surge * 0.095);
          const sy2 = 1.03 + Math.sin(time * (surge > 0 ? 21.0 : 9.6) + phase + 0.4) * (0.075 + surge * 0.11);
          flLayer2.scale.set(sx2, sy2, 1.0);
          flLayer2.rotation.z = Math.cos(time * (surge > 0 ? 14.0 : 5.4) + phase) * (0.045 + surge * 0.06);
          if (flLayer2.material) flLayer2.material.opacity = Math.min(0.95, 0.48 + surge * 0.42 + Math.sin(time * 9.0 + phase) * 0.10);
        }
        const blaze = wing.userData?.flameBlazeMesh;
        if (blaze) {
          blaze.visible = surge > 0.02;
          if (blaze.visible) {
            const bsx = 1.12 + Math.sin(time * 19.0 + phase) * 0.10;
            const bsy = 1.15 + Math.cos(time * 22.0 + phase + 0.5) * 0.12;
            blaze.scale.set(bsx, bsy, 1.15);
            blaze.material.opacity = 0.84 * surge;
          }
        }
        const coreBlaze = wing.userData?.flameCoreBlaze;
        if (coreBlaze) {
          coreBlaze.visible = surge > 0.02;
          if (coreBlaze.visible) {
            const csx = 1.06 + Math.cos(time * 21.0 + phase) * 0.09;
            const csy = 1.10 + Math.sin(time * 24.0 + phase) * 0.10;
            coreBlaze.scale.set(csx, csy, 1.12);
            coreBlaze.material.opacity = 0.92 * surge;
          }
        }
        const embers = wing.userData?.floatingEmbers;
        if (embers) {
          for (let i = 0; i < embers.length; i++) {
            const em = embers[i];
            const bp = em.userData.basePos;
            const ep = em.userData.phase || 0;
            const burstOut = surge * 0.24;
            em.position.y = bp[1] + burstOut * 0.65 + Math.sin(time * (4.4 + surge * 8.5) + ep + phase) * (0.072 + surge * 0.09);
            em.position.x = bp[0] + burstOut + Math.cos(time * (3.1 + surge * 7.5) + ep + phase) * (0.038 + surge * 0.06);
          }
        }
      }
    } else if (isFloatingShards) {
      // Floating Crystal Shards / Detached Imperial Sword-Blades / Vulkanox Astral Crystal Wings:
      // weightless cosmic levitation + dynamic flare & crystalline overdrive surge on firing & Megabomba cast!
      const boost = Math.max(surge, attackBoost * 0.55);
      const sFreq = dualActive || boost > 0.2 ? 9.8 : excitedWings ? 5.6 : 2.9;
      const sAmp = dualActive ? 0.18 : boost > 0.1 ? 0.16 + boost * 0.14 : excitedWings ? 0.13 : 0.075;
      const spread = (dualActive ? 0.14 : 0.0) + boost * 0.24;
      const breath = Math.sin(time * sFreq + phase) * sAmp;
      model.fairyWingL.rotation.y = 0.14 + spread + breath;
      model.fairyWingR.rotation.y = -0.14 - spread - breath;
      model.fairyWingL.rotation.z = -surge * 0.12;
      model.fairyWingR.rotation.z = surge * 0.12;
      model.fairyWingL.position.y = (model.fairyWingL.userData.baseY ?? 1.06) + Math.sin(time * 3.0 + phase) * 0.04 + boost * 0.07;
      model.fairyWingR.position.y = (model.fairyWingR.userData.baseY ?? 1.06) + Math.sin(time * 3.0 + phase) * 0.04 + boost * 0.07;
      const shardScale = 1.0 + boost * 0.16;
      model.fairyWingL.scale.setScalar(shardScale);
      model.fairyWingR.scale.setScalar(shardScale);
      for (const wing of [model.fairyWingL, model.fairyWingR]) {
        const shards = wing.userData?.floatingShards;
        if (shards) {
          for (let i = 0; i < shards.length; i++) {
            const sh = shards[i];
            const bp = sh.userData.basePos;
            const sp = sh.userData.phase || 0;
            const liftAmp = dualActive || boost > 0.2 ? 0.105 : 0.055;
            sh.position.y = bp[1] + boost * 0.10 + Math.sin(time * (dualActive || boost > 0.2 ? 7.6 : 3.6) + sp + phase) * liftAmp;
            sh.position.x = bp[0] + boost * 0.14 + Math.cos(time * (dualActive || boost > 0.2 ? 5.0 : 2.4) + sp + phase) * 0.030;
          }
        }
        const ovList = wing.userData?.crystalOverdriveMeshes;
        if (ovList) {
          const ovActive = surge > 0.02;
          for (let i = 0; i < ovList.length; i++) {
            const ov = ovList[i];
            ov.visible = ovActive;
            if (ovActive) {
              const pOsc = 1.0 + Math.sin(time * 16.0 + i * 0.9 + phase) * 0.10;
              ov.scale.set(ov.userData.bx * pOsc, ov.userData.by * pOsc, ov.userData.bz);
              ov.material.opacity = 0.72 * surge;
            }
          }
        }
      }
    } else if (isCrystalWing) {
      // Sovereign of Porcelain & Ruby Crystalline Wings: majestic seraphic breath in idle & blazing ruby-gold flare + 10-wing crystal overdrive during Fury!
      const wingBoost = Math.max(surge, dualActive ? 0.92 : 0);
      const cFreq = dualActive || wingBoost > 0.2 ? 9.8 : excitedWings ? 6.8 : 3.6;
      const cAmp = dualActive || wingBoost > 0.2 ? 0.24 : excitedWings ? 0.16 : 0.095;
      const sweep = Math.sin(time * cFreq + phase) * cAmp;
      const spread = (dualActive ? 0.18 : 0.0) + wingBoost * 0.12;
      model.fairyWingL.rotation.y = 0.18 + spread + sweep;
      model.fairyWingR.rotation.y = -0.18 - spread - sweep;
      model.fairyWingL.rotation.z = sweep * 0.18 - wingBoost * 0.08;
      model.fairyWingR.rotation.z = -sweep * 0.18 + wingBoost * 0.08;
      model.fairyWingL.position.y = (model.fairyWingL.userData.baseY ?? 1.08) + Math.sin(time * 3.4 + phase) * 0.035 + wingBoost * 0.06;
      model.fairyWingR.position.y = (model.fairyWingR.userData.baseY ?? 1.08) + Math.sin(time * 3.4 + phase) * 0.035 + wingBoost * 0.06;
      const cScale = 1.0 + wingBoost * 0.14;
      model.fairyWingL.scale.setScalar(cScale);
      model.fairyWingR.scale.setScalar(cScale);
      for (const wing of [model.fairyWingL, model.fairyWingR]) {
        const ovList = wing.userData?.crystalOverdriveMeshes;
        if (ovList) {
          const ovActive = wingBoost > 0.02;
          for (let i = 0; i < ovList.length; i++) {
            const ov = ovList[i];
            ov.visible = ovActive;
            if (ovActive) {
              const pOsc = 1.0 + Math.sin(time * 16.0 + i * 0.85 + phase) * 0.10;
              ov.scale.set(ov.userData.bx * pOsc, ov.userData.by * pOsc, ov.userData.bz);
              ov.material.opacity = (ov.userData.baseOpacity ?? 0.50) * wingBoost;
            }
          }
        }
      }
    } else if (model.fairyWingL.userData?.isEclipseMothWing) {
      // Petalia L3 Stained-Glass Lunar-Moth Wings: graceful iridescent fairy moth flutter in idle,
      // wide radiant starlight flare during bow charge, movement & "Prado del Eclipse Estelar" cast (`umbralSurge > 0`)!
      const mBoost = Math.max(surge, attackBoost * 0.55);
      const mFreq = surge > 0 ? 11.4 : excitedWings ? 7.6 : 4.2;
      const mAmp = surge > 0 ? 0.34 * surge + 0.12 : excitedWings ? 0.24 : 0.14;
      const flap = Math.sin(time * mFreq + phase) * mAmp;
      const spread = surge * 0.22 + (excitedWings ? 0.08 : 0.0);
      model.fairyWingL.rotation.y = 0.22 + spread + flap;
      model.fairyWingR.rotation.y = -0.22 - spread - flap;
      model.fairyWingL.rotation.z = flap * (surge > 0 ? 0.30 : 0.20) - surge * 0.10;
      model.fairyWingR.rotation.z = -flap * (surge > 0 ? 0.30 : 0.20) + surge * 0.10;
      const wScale = 1.0 + surge * 0.18 + mBoost * 0.05;
      model.fairyWingL.scale.setScalar(wScale);
      model.fairyWingR.scale.setScalar(wScale);
      model.fairyWingL.position.y = (model.fairyWingL.userData.baseY ?? 0.96) + Math.sin(time * (surge > 0 ? 8.2 : 3.2) + phase) * (0.032 + surge * 0.035);
      model.fairyWingR.position.y = (model.fairyWingR.userData.baseY ?? 0.96) + Math.sin(time * (surge > 0 ? 8.2 : 3.2) + phase) * (0.032 + surge * 0.035);
      for (const wing of [model.fairyWingL, model.fairyWingR]) {
        const shim = wing.userData?.mothShimmerMesh;
        if (shim && shim.material) {
          shim.material.opacity = Math.min(0.92, 0.26 + mBoost * 0.56 + Math.sin(time * (surge > 0 ? 14.0 : 5.2) + phase) * 0.10);
          const ss = 1.01 + mBoost * 0.06 + Math.sin(time * 7.4 + phase) * 0.022;
          shim.scale.set(ss, ss, 1.0);
        }
        const stars = wing.userData?.wingtipStars;
        if (stars) {
          for (let i = 0; i < stars.length; i++) {
            const st = stars[i];
            const bp = st.userData.basePos;
            const sp = st.userData.phase || 0;
            const burst = surge * 0.22;
            st.position.x = bp[0] + (bp[0] >= 0 ? burst : -burst) + Math.cos(time * (3.4 + surge * 6.5) + sp + phase) * (0.035 + surge * 0.05);
            st.position.y = bp[1] + burst * 0.55 + Math.sin(time * (4.2 + surge * 7.5) + sp + phase) * (0.055 + surge * 0.07);
            st.rotation.z = time * (1.8 + surge * 4.5) + sp;
            const tw = 0.82 + 0.28 * Math.abs(Math.sin(time * (4.6 + surge * 7.0) + sp)) + surge * 0.32;
            st.scale.setScalar((st.userData.baseScale ?? 0.24) * tw);
          }
        }
      }
    } else {
      const ovBoost = dualActive ? Math.max(0.88, surge) : surge;
      const wFreq = dualActive ? 10.5 : excitedWings ? 9.5 : 4.8;
      const wAmp = dualActive ? 0.30 : excitedWings ? 0.26 : 0.16;
      const flap = Math.sin(time * wFreq + phase) * wAmp;
      model.fairyWingL.rotation.y = 0.24 + (dualActive ? 0.10 : 0) + flap;
      model.fairyWingR.rotation.y = -0.24 - (dualActive ? 0.10 : 0) - flap;
      model.fairyWingL.rotation.z = flap * 0.22;
      model.fairyWingR.rotation.z = -flap * 0.22;
      for (const wing of [model.fairyWingL, model.fairyWingR]) {
        const wOv = wing.userData?.wingOverdriveMeshes;
        if (wOv) {
          const on = ovBoost > 0.02;
          for (let i = 0; i < wOv.length; i++) {
            const ov = wOv[i];
            ov.visible = on;
            if (on) {
              const pOsc = 1.0 + Math.sin(time * 15.0 + i * 0.9 + phase) * 0.10;
              ov.scale.set(ov.userData.bx * pOsc, ov.userData.by * pOsc, ov.userData.bz);
              ov.material.opacity = (ov.userData.baseOpacity ?? 0.46) * ovBoost;
            }
          }
        }
      }
    }
  }

  // 4) Fluid Articulated Multi-Panel Cape & Side Hood-Cowl Cloth Physics (`capePivot`, `capeLowerPivot`, `capeWingL`, `capeWingR`)!
  // Gently billows in an ambient breeze while idle, and sweeps backward with secondary hem waves when running/fighting!
  if (model.capePivot) {
    const cp = model.capePivot;
    const moving = Boolean(isMoving || excitedWings || surge > 0);
    const activeLift = (dualActive ? 0.28 : isMoving ? 0.24 : excitedWings ? 0.16 : 0.0) + surge * 0.24;
    const waveFreq = dualActive || surge > 0 ? 11.2 : isMoving ? 8.6 : 3.2;
    const primaryWave = Math.sin(time * waveFreq + phase);
    const harmonicWave = Math.sin(time * (waveFreq * 1.72) + phase + 0.8);
    const stepLift = isMoving ? Math.abs(Math.sin(walkCycle || time * 9.0)) * 0.08 : 0.0;

    if (cp.userData?.isSideScarf) {
      // Continuous side-flowing assassin hood-cowl scarf: unmistakable billowing wind-ripple in idle & dramatic streaming when running!
      const baseX = cp.userData.baseRotX ?? 0.12;
      const baseY = cp.userData.baseRotY ?? -0.14;
      const baseZ = cp.userData.baseRotZ ?? -0.05;
      const scFreq = dualActive || surge > 0 ? 11.8 : isMoving ? 9.8 : 4.2;
      const scWave = Math.sin(time * scFreq + phase);
      const scHarm = Math.cos(time * (scFreq * 1.48) + phase + 0.7);
      cp.rotation.x = baseX + activeLift * 1.45 + stepLift * 1.4 + scWave * (moving ? 0.18 : 0.11) + attackBoost * 0.16;
      cp.rotation.y = baseY - (moving ? 0.44 : 0.08) + scWave * (moving ? 0.30 : 0.22) + scHarm * 0.065;
      cp.rotation.z = baseZ + Math.cos(time * (scFreq * 0.94) + phase) * (moving ? 0.22 : 0.16);
      if (model.capeLowerPivot) {
        const cl = model.capeLowerPivot;
        const lagWave = Math.sin(time * scFreq - 1.15 + phase);
        const lagHarm = Math.cos(time * (scFreq * 1.55) - 1.4 + phase);
        cl.rotation.x = (cl.userData.baseRotX ?? 0.04) + activeLift * 0.58 + lagWave * (moving ? 0.22 : 0.14);
        cl.rotation.y = (cl.userData.baseRotY ?? -0.12) + lagWave * (moving ? 0.44 : 0.34) + lagHarm * 0.10;
        cl.rotation.z = (cl.userData.baseRotZ ?? -0.04) + lagHarm * (moving ? 0.28 : 0.20);
      }
    } else if (cp.userData?.isFlowingShadowCloak) {
      // Nyxario N1 Ascended Split Flaming Assassin Cloak: lush billowing breeze in idle & sweeping shadow-silk trail when running/casting!
      const baseTiltX = cp.userData.baseRotX ?? 0.20;
      const clFreq = dualActive || surge > 0 ? 11.5 : isMoving ? 9.4 : 4.0;
      const clWave = Math.sin(time * clFreq + phase);
      const clHarm = Math.sin(time * (clFreq * 1.65) + phase + 0.9);
      const clLift = (isMoving ? 0.52 : excitedWings ? 0.30 : 0.10) + surge * 0.46;
      cp.rotation.x = baseTiltX + clLift + stepLift * 1.4 + clWave * (moving ? 0.20 : 0.13) + clHarm * 0.05 + attackBoost * 0.18;
      cp.rotation.z = (cp.userData.baseRotZ ?? 0) + Math.cos(time * (moving ? 5.6 : 2.6) + phase) * (moving ? 0.11 : 0.075);

      if (model.capeLowerPivot) {
        const cl = model.capeLowerPivot;
        const hemWave = Math.sin(time * clFreq - 1.05 + phase);
        const hemHarm = Math.sin(time * (clFreq * 1.8) - 1.4 + phase);
        cl.rotation.x = (cl.userData.baseRotX ?? 0.12) + clLift * 0.56 + hemWave * (moving ? 0.34 : 0.24) + hemHarm * 0.08;
        cl.rotation.z = (cl.userData.baseRotZ ?? 0) + Math.sin(time * (moving ? 6.2 : 2.8) - 0.8 + phase) * (moving ? 0.14 : 0.09);
      }
      if (model.capeWingL || model.capeWingR) {
        const flare = clLift * 0.52 + (clWave * 0.5 + 0.5) * (moving ? 0.24 : 0.16);
        const flutter = clHarm * (moving ? 0.14 : 0.095);
        if (model.capeWingL) {
          model.capeWingL.rotation.z = (model.capeWingL.userData.baseRotZ ?? -0.36) - flare - flutter;
          model.capeWingL.rotation.x = (model.capeWingL.userData.baseRotX ?? 0.20) + clLift * 0.72 + clWave * 0.16;
        }
        if (model.capeWingR) {
          model.capeWingR.rotation.z = (model.capeWingR.userData.baseRotZ ?? 0.36) + flare + flutter;
          model.capeWingR.rotation.x = (model.capeWingR.userData.baseRotX ?? 0.20) + clLift * 0.72 - clWave * 0.14;
        }
      }
    } else {
      // Upper cape pivot smoothly pitches back & gently drifts side-to-side like real draped velvet
      const baseTiltX = cp.userData.baseRotX ?? 0.14;
      cp.rotation.x = baseTiltX + activeLift + stepLift + primaryWave * (moving ? 0.095 : 0.055) + harmonicWave * 0.025 + attackBoost * 0.12;
      cp.rotation.z = (cp.userData.baseRotZ ?? 0) + Math.cos(time * (moving ? 4.8 : 1.9) + phase) * (moving ? 0.055 : 0.032);

      // Secondary lower hem pivot lags in phase (-0.95 rad) to create a true fluid cloth-ripple undulation!
      if (model.capeLowerPivot) {
        const cl = model.capeLowerPivot;
        const hemWave = Math.sin(time * waveFreq - 0.95 + phase);
        const hemHarmonic = Math.sin(time * (waveFreq * 1.85) - 1.4 + phase);
        cl.rotation.x = (cl.userData.baseRotX ?? 0.06) + activeLift * 0.42 + hemWave * (moving ? 0.14 : 0.08) + hemHarmonic * 0.035;
        cl.rotation.z = (cl.userData.baseRotZ ?? 0) + Math.sin(time * (moving ? 5.2 : 2.1) - 0.7 + phase) * (moving ? 0.065 : 0.035);
      }

      // Side cape drapes billow smoothly outward when catching the wind (supports symmetric OR asymmetric single-hip mantles!)
      if (model.capeWingL || model.capeWingR) {
        const flare = (activeLift * 0.36) + (primaryWave * 0.5 + 0.5) * (moving ? 0.12 : 0.06);
        const flutter = harmonicWave * (moving ? 0.065 : 0.035);
        if (model.capeWingL) {
          model.capeWingL.rotation.z = (model.capeWingL.userData.baseRotZ ?? -0.26) - flare - flutter;
          model.capeWingL.rotation.x = (model.capeWingL.userData.baseRotX ?? 0.14) + activeLift * 0.55 + primaryWave * 0.06;
        }
        if (model.capeWingR) {
          model.capeWingR.rotation.z = (model.capeWingR.userData.baseRotZ ?? 0.26) + flare + flutter;
          model.capeWingR.rotation.x = (model.capeWingR.userData.baseRotX ?? 0.14) + activeLift * 0.55 - primaryWave * 0.04;
        }
      }
    }
  }

  // 5) Animated Weapon Skin Floating Accelerator Rings (`railRing`) & Ruby/Amethyst Focus Crystals (`crystalFloat`)!
  const spinWeaponPivot = (pivot) => {
    if (!pivot || !pivot.visible) return;
    for (let i = 0; i < pivot.children.length; i++) {
      const ch = pivot.children[i];
      const ud = ch?.userData;
      if (!ud) continue;
      if (ud.railRing) {
        const spd = (dualActive ? 7.8 : 3.2) + attackBoost * 10.0;
        ud.railRing.rotation.z += dt * spd;
        const rs = 1.0 + attackBoost * 0.24 + (dualActive ? Math.sin(time * 12.0) * 0.07 : 0);
        ud.railRing.scale.setScalar(rs);
      }
      if (ud.railRing2) {
        const spd2 = (dualActive ? 9.2 : 4.0) + attackBoost * 12.0;
        ud.railRing2.rotation.z -= dt * spd2;
      }
      if (ud.crystalFloat) {
        ud.crystalFloat.rotation.y += dt * (dualActive ? 6.4 : 2.8);
        ud.crystalFloat.position.y = (ud.crystalFloat.userData.baseY ?? 0.22) + Math.sin(time * 5.2 + phase) * 0.035;
        const cs = 1.0 + attackBoost * 0.26 + (dualActive ? Math.sin(time * 11.0) * 0.08 : 0);
        const bs = ud.crystalFloat.userData.baseScale;
        if (bs) {
          ud.crystalFloat.scale.set(bs[0] * cs, bs[1] * cs, bs[2] * cs);
        } else {
          ud.crystalFloat.scale.setScalar(cs);
        }
      }
    }
  };
  spinWeaponPivot(model.weaponPivot);
  spinWeaponPivot(model.offhandWeaponPivot);
}

const INK_HEX = 0x161221;
const OUTLINE_CACHE = new Map();

function getOutlineMat(thickness = 0.044, colorHex = INK_HEX) {
  const key = `${thickness.toFixed(4)}_${colorHex}`;
  let m = OUTLINE_CACHE.get(key);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: {
        uThickness: { value: thickness },
        uColor: { value: new THREE.Color(colorHex) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 outlineNormal;
        uniform float uThickness;
        void main() {
          vec3 displaced = position + outlineNormal * uThickness;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        void main() {
          gl_FragColor = vec4(uColor, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: true,
    });
    m.userData.isOutline = true;
    m.userData.shared = true;
    OUTLINE_CACHE.set(key, m);
  }
  return m;
}

function addOutline(mesh, thickness = 0.044, colorHex = INK_HEX) {
  ensureOutlineNormals(mesh.geometry);
  const out = new THREE.Mesh(mesh.geometry, getOutlineMat(thickness, colorHex));
  out.userData.isOutline = true;
  out.userData.noFlash = true;
  out.castShadow = false;
  out.receiveShadow = false;
  mesh.add(out);
  return mesh;
}

function makeToonMat(colorHex, emissiveHex = 0x000000, emissiveIntensity = 0.0) {
  return new THREE.MeshToonMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity,
    gradientMap: getToonGradientMap(),
    flatShading: true,
  });
}

function buildMergedParts(parts, outline = 0.044, castShadow = true, emissiveHex = 0x000000, emissiveIntensity = 0.0) {
  const geo = cachedMergeParts(parts);
  const mat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    vertexColors: true,
    emissive: emissiveHex,
    emissiveIntensity,
    gradientMap: getToonGradientMap(),
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  if (outline > 0) addOutline(mesh, outline, INK_HEX);
  return mesh;
}

// ==================== BESPOKE LOW-POLY SCULPTURAL PRIMITIVES ====================
// Cached shared geometries for razor-crisp cel-shaded feathers, heraldic tabards & flowing capes!

/**
 * Sharp diamond-beveled feather/blade prism along +Y (root at y=0, tip at y=1.0).
 * Central front/back spine ridges split light into clean two-tone cel-shaded halves!
 */
function getFeatherBladeGeo() {
  return cachedGeometry('skin_feather_blade_v1', () => {
    const pos = [
      // 0: root center, 1: root left, 2: root right, 3: mid-left, 4: mid-right
      // 5: mid-front ridge, 6: mid-back ridge, 7: tip
      0.0, 0.0, 0.0,
      -0.08, 0.04, 0.0,
      0.08, 0.04, 0.0,
      -0.165, 0.38, 0.0,
      0.165, 0.38, 0.0,
      0.0, 0.34, 0.065,
      0.0, 0.34, -0.065,
      0.0, 1.0, 0.0,
    ];
    const idx = [
      // Front bevels
      0, 2, 5,  0, 5, 1,
      1, 5, 3,  2, 4, 5,
      3, 5, 7,  5, 4, 7,
      // Back bevels
      0, 6, 2,  0, 1, 6,
      1, 3, 6,  2, 6, 4,
      3, 7, 6,  6, 7, 4,
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const nonIdx = g.toNonIndexed();
    g.dispose();
    nonIdx.computeVertexNormals();
    return nonIdx;
  });
}

/**
 * Pointed heraldic cloth tabard / shield banner (top y=+0.5, V-point at y=-0.5).
 */
function getPointedTabardGeo() {
  return cachedGeometry('skin_pointed_tabard_v1', () => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.46, 0.50);
    sh.lineTo(0.46, 0.50);
    sh.lineTo(0.50, -0.14);
    sh.lineTo(0.0, -0.52);
    sh.lineTo(-0.50, -0.14);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 1,
    });
    g.translate(0, 0, -0.07);
    const nonIdx = g.toNonIndexed();
    g.dispose();
    nonIdx.computeVertexNormals();
    return nonIdx;
  });
}

/**
 * Sculpted flowing trapezoidal cloak panel with subtle central ridge pleat (top y=+0.5, flared hem y=-0.5).
 */
function getCapeDrapeGeo() {
  return cachedGeometry('skin_cape_drape_v1', () => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.36, 0.50);
    sh.lineTo(0.36, 0.50);
    sh.lineTo(0.56, -0.46);
    sh.lineTo(0.16, -0.52);
    sh.lineTo(-0.22, -0.48);
    sh.lineTo(-0.52, -0.42);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: 0.10,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1,
    });
    g.translate(0, 0, -0.05);
    const nonIdx = g.toNonIndexed();
    g.dispose();
    nonIdx.computeVertexNormals();
    return nonIdx;
  });
}

/**
 * Builds Aurelius Concept A3 ("Heraldo del Crepúsculo") multi-layered Obsidian & Molten-Gold Seraph Wing!
 * Splits Outer Molten-Gold Pinions and Inner Dark-Obsidian Feathers into TWO independently outlined
 * cel-shaded meshes so crisp comic ink lines cleanly separate obsidian roots from blazing gold tips!
 */
function makeTwilightSeraphWing(side, p) {
  const pivot = new THREE.Group();
  const s = side; // -1 = left, +1 = right
  const featherGeo = getFeatherBladeGeo();
  const ebony = 0x352e46;
  const ebonyDark = 0x231d32;
  const gold = p.wingEdge || 0xf7be4b;
  const goldBright = p.trimBright || 0xffdf7a;
  const goldDeep = p.trimDeep || 0xd98f2b;

  const goldParts = [];
  const obsidianParts = [
    // Armored obsidian wing mount joint
    { g: PRIM.box(), c: ebonyDark, p: [s * 0.10, 0.02, 0.0], r: [0, 0, s * 0.25], s: [0.22, 0.20, 0.13] },
  ];
  goldParts.push(
    { g: PRIM.octa(), c: gold, p: [s * 0.14, 0.04, 0.04], s: [0.16, 0.16, 0.10] }
  );

  // Primary Outer Pinion Fan (5 majestic high-soaring layered feathers framing his helmet & crown!)
  const primarySpecs = [
    { ang: 0.72, len: 1.46, w: 1.06, zOff: -0.02, tipCol: goldBright },
    { ang: 0.44, len: 1.34, w: 1.00, zOff: -0.04, tipCol: gold },
    { ang: 0.16, len: 1.16, w: 0.94, zOff: -0.055, tipCol: goldBright },
    { ang: -0.12, len: 0.96, w: 0.88, zOff: -0.07, tipCol: gold },
    { ang: -0.40, len: 0.78, w: 0.80, zOff: -0.085, tipCol: goldDeep },
  ];

  for (const sp of primarySpecs) {
    const dx = Math.cos(sp.ang) * s;
    const dy = Math.sin(sp.ang);
    const rotZ = Math.atan2(dy, dx) - Math.PI / 2;
    const rootX = s * 0.16;
    const rootY = 0.06 + sp.ang * 0.15;

    // 1) Long molten-gold outer pinion blade
    goldParts.push({
      g: featherGeo,
      c: sp.tipCol,
      p: [rootX, rootY, sp.zOff],
      r: [0.06, -s * 0.14, rotZ],
      s: [sp.w * 1.02, sp.len, 0.92],
    });
    // 2) Crisp separately-outlined obsidian inner feather casing covering proximal 58%
    obsidianParts.push({
      g: featherGeo,
      c: ebony,
      p: [rootX - dx * 0.02, rootY - dy * 0.02, sp.zOff + 0.018],
      r: [0.06, -s * 0.14, rotZ],
      s: [sp.w * 1.10, sp.len * 0.58, 1.24],
    });
  }

  // Secondary Staggered Covert Row (4 crisp obsidian-to-gold feathers adding rich feathered wing depth!)
  const covertSpecs = [
    { ang: 0.58, len: 0.84, w: 0.90, zOff: 0.045, col: gold },
    { ang: 0.28, len: 0.76, w: 0.86, zOff: 0.035, col: goldBright },
    { ang: -0.02, len: 0.66, w: 0.82, zOff: 0.025, col: gold },
    { ang: -0.30, len: 0.54, w: 0.76, zOff: 0.015, col: goldDeep },
  ];
  for (const cv of covertSpecs) {
    const dx = Math.cos(cv.ang) * s;
    const dy = Math.sin(cv.ang);
    const rotZ = Math.atan2(dy, dx) - Math.PI / 2;
    const rootX = s * 0.14;
    const rootY = 0.04 + cv.ang * 0.11;
    goldParts.push({
      g: featherGeo,
      c: cv.col,
      p: [rootX, rootY, cv.zOff],
      r: [0.09, -s * 0.10, rotZ],
      s: [cv.w * 0.90, cv.len, 0.88],
    });
    obsidianParts.push({
      g: featherGeo,
      c: ebonyDark,
      p: [rootX, rootY, cv.zOff + 0.016],
      r: [0.09, -s * 0.10, rotZ],
      s: [cv.w * 0.98, cv.len * 0.64, 1.16],
    });
  }

  // Gold feathers gleam warmly; Obsidian feathers stay crisp cool slate-ebony (ZERO muddy brown tint!)
  const goldMesh = buildMergedParts(goldParts, 0.030, true, 0xffb347, 0.11);
  const obsidianMesh = buildMergedParts(obsidianParts, 0.028, true, 0x1e1830, 0.04);
  goldMesh.userData.noFlash = true;
  obsidianMesh.userData.noFlash = true;
  pivot.add(goldMesh, obsidianMesh);

  // Fury-Only Sleek Twilight Solar-Magenta Pinion Energy Sheens (100% hidden in idle; ignite along every golden pinion during Furia del Crepúsculo!)
  const wingOverdriveMeshes = [];
  for (let i = 0; i < primarySpecs.length; i++) {
    const sp = primarySpecs[i];
    const dx = Math.cos(sp.ang) * s;
    const dy = Math.sin(sp.ang);
    const rotZ = Math.atan2(dy, dx) - Math.PI / 2;
    const rootX = s * 0.16;
    const rootY = 0.06 + sp.ang * 0.15;
    const ovMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xffdb73 : 0xe879f9,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ov = new THREE.Mesh(featherGeo, ovMat);
    ov.position.set(rootX, rootY, sp.zOff - 0.01);
    ov.rotation.set(0.06, -s * 0.14, rotZ);
    ov.userData.bx = sp.w * 1.14;
    ov.userData.by = sp.len * 1.07;
    ov.userData.bz = 1.18;
    ov.userData.baseOpacity = 0.46;
    ov.scale.set(ov.userData.bx, ov.userData.by, ov.userData.bz);
    ov.visible = false;
    ov.userData.noFlash = true;
    pivot.add(ov);
    wingOverdriveMeshes.push(ov);
  }
  pivot.userData.wingOverdriveMeshes = wingOverdriveMeshes;
  return pivot;
}

/**
 * Builds Aurelius Concept A3 Floating Overhead Twilight Eclipse Crown Halo:
 * - Horizontal ornate molten-gold & violet-penumbra halo ring orbiting straight around Y
 * - Pitch-black eclipsed sun orb framed in blazing molten-gold corona + tall central golden crown spike
 * - 4 orbiting twilight diamond sparks + hidden Fury-only solar-eclipse sunburst rays & shockwave ring!
 * Tagged `userData.orbitY = true` so Player, Lobby & 3D Previewer orbit it gracefully around Y!
 */
function makeTwilightEclipseCrownHalo(p) {
  const halo = new THREE.Group();
  const gold = p.halo || 0xffb838;
  const goldBright = p.trimBright || 0xffdb73;
  const violet = p.haloInner || 0xd946ef;

  // Strictly level horizontal stage so the crown orbits straight above his helmet without ever tilting!
  const ringRig = new THREE.Group();
  ringRig.rotation.x = 0.0;
  halo.add(ringRig);

  // 1) Central Pitch-Black Eclipsed Sun Orb (facing forward cleanly above the crown!)
  const sunGroup = new THREE.Group();
  sunGroup.position.set(0, 0.12, 0.06);
  const darkOrb = new THREE.Mesh(
    cachedGeometry('a3_eclipse_sun_orb', () => new THREE.IcosahedronGeometry(0.115, 1)),
    new THREE.MeshBasicMaterial({ color: 0x12081e })
  );
  const coronaRing = addOutline(
    new THREE.Mesh(
      cachedGeometry('a3_eclipse_sun_corona', () => new THREE.TorusGeometry(0.145, 0.032, 6, 18)),
      new THREE.MeshBasicMaterial({ color: goldBright })
    ),
    0.018,
    INK_HEX
  );
  const violetGlow = new THREE.Mesh(
    cachedGeometry('a3_eclipse_sun_glow', () => new THREE.TorusGeometry(0.195, 0.028, 6, 18)),
    new THREE.MeshBasicMaterial({
      color: violet,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  // Tall top solar-crown spire + bottom mini spike directly on the eclipsed sun!
  const topSpike = addOutline(
    new THREE.Mesh(
      cachedGeometry('a3_eclipse_top_spike', () => new THREE.ConeGeometry(0.062, 0.28, 4)),
      new THREE.MeshBasicMaterial({ color: goldBright })
    ),
    0.018,
    INK_HEX
  );
  topSpike.position.y = 0.28;
  const botSpike = new THREE.Mesh(
    cachedGeometry('a3_eclipse_bot_spike', () => new THREE.ConeGeometry(0.042, 0.14, 4)),
    new THREE.MeshBasicMaterial({ color: gold })
  );
  botSpike.rotation.z = Math.PI;
  botSpike.position.y = -0.20;
  sunGroup.add(darkOrb, coronaRing, violetGlow, topSpike, botSpike);

  // Fury-Only Overhead Twilight Eclipse Sunburst Rays + Pulsing Corona Ring (100% hidden in idle!)
  const solarBurstRays = new THREE.Group();
  solarBurstRays.visible = false;
  const rayMatGold = new THREE.MeshBasicMaterial({
    color: 0xffcf4d,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rayMatViolet = new THREE.MeshBasicMaterial({
    color: 0xc026d3,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const a3RayGeo = cachedGeometry('a3_crown_fury_ray', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.16);
    sh.lineTo(0.055, 0.36);
    sh.lineTo(0.0, 0.82);
    sh.lineTo(-0.055, 0.36);
    sh.closePath();
    return new THREE.ShapeGeometry(sh);
  });
  for (let i = 0; i < 8; i++) {
    const ray = new THREE.Mesh(a3RayGeo, i % 2 === 0 ? rayMatGold : rayMatViolet);
    ray.rotation.z = (i / 8) * Math.PI * 2;
    solarBurstRays.add(ray);
  }
  sunGroup.add(solarBurstRays);

  const shockMat = new THREE.MeshBasicMaterial({
    color: violet,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const crownShockRing = new THREE.Mesh(
    cachedGeometry('a3_crown_fury_shock', () => new THREE.TorusGeometry(0.46, 0.044, 8, 28)),
    shockMat
  );
  crownShockRing.rotation.x = Math.PI / 2;
  crownShockRing.visible = false;
  halo.add(crownShockRing);
  halo.add(sunGroup);

  // 2) Horizontal Ornate Golden-Violet Eclipse Crown Ring (orbits around Y!)
  const orbitRing = new THREE.Group();
  const mainTorus = addOutline(
    new THREE.Mesh(
      cachedGeometry('a3_crown_ring_main', () => new THREE.TorusGeometry(0.46, 0.036, 6, 22)),
      new THREE.MeshBasicMaterial({ color: gold })
    ),
    0.018,
    INK_HEX
  );
  mainTorus.rotation.x = Math.PI / 2;
  const penumbraTorus = new THREE.Mesh(
    cachedGeometry('a3_crown_ring_violet', () => new THREE.TorusGeometry(0.51, 0.026, 6, 22)),
    new THREE.MeshBasicMaterial({
      color: violet,
      transparent: true,
      opacity: 0.80,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  penumbraTorus.rotation.x = Math.PI / 2;
  orbitRing.add(mainTorus, penumbraTorus);

  // 6 outward golden-violet crown spikes + 4 orbiting diamond twilight sparks
  const spGeo = cachedGeometry('a3_crown_spike', () => new THREE.ConeGeometry(0.044, 0.18, 4));
  const gemGeo = cachedGeometry('a3_crown_spark', () => new THREE.OctahedronGeometry(0.052, 0));
  const spMatGold = new THREE.MeshBasicMaterial({ color: goldBright });
  const spMatViolet = new THREE.MeshBasicMaterial({ color: violet });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sp = new THREE.Mesh(spGeo, i % 2 === 0 ? spMatGold : spMatViolet);
    sp.position.set(Math.cos(a) * 0.54, 0.03, Math.sin(a) * 0.54);
    sp.rotation.z = -Math.cos(a) * 1.15;
    sp.rotation.x = Math.sin(a) * 1.15;
    orbitRing.add(sp);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const gm = new THREE.Mesh(gemGeo, i % 2 === 0 ? spMatViolet : spMatGold);
    gm.position.set(Math.cos(a) * 0.64, (i % 2 === 0 ? 0.08 : -0.04), Math.sin(a) * 0.64);
    orbitRing.add(gm);
  }
  ringRig.add(orbitRing);

  halo.userData.orbitY = true;
  halo.userData.orbitRing = orbitRing;
  halo.userData.sunGroup = sunGroup;
  halo.userData.baseY = 2.38;
  halo.userData.crownOverdrive = {
    solarBurstRays,
    rayMatGold,
    rayMatViolet,
    crownShockRing,
    shockMat,
  };
  halo.traverse((c) => {
    c.userData.noFlash = true;
  });
  return halo;
}

/**
 * Builds Aurelius Concept A3 Ascended Ground Twilight Flame Crown (subtle burning amber-violet
 * ring framing his boots just like the approved A3 Ascended turnaround!)
 */
function makeTwilightFootFlameCrown(p) {
  const grp = new THREE.Group();
  grp.position.y = 0.055;
  const gold = p.halo || 0xffb838;
  const violet = p.haloInner || 0xd946ef;

  const baseRing = new THREE.Mesh(
    cachedGeometry('a3_foot_flame_ring', () => new THREE.RingGeometry(0.58, 0.78, 20)),
    new THREE.MeshBasicMaterial({
      color: gold,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  baseRing.rotation.x = -Math.PI / 2;
  grp.add(baseRing);

  const outerViolet = new THREE.Mesh(
    cachedGeometry('a3_foot_flame_ring_v', () => new THREE.RingGeometry(0.72, 0.90, 20)),
    new THREE.MeshBasicMaterial({
      color: violet,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  outerViolet.rotation.x = -Math.PI / 2;
  outerViolet.position.y = -0.004;
  grp.add(outerViolet);

  const tongueGeo = cachedGeometry('a3_foot_flame_tongue', () => new THREE.ConeGeometry(0.095, 0.36, 4));
  const matGold = new THREE.MeshBasicMaterial({
    color: 0xffcf54,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const matViolet = new THREE.MeshBasicMaterial({
    color: violet,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const rad = i % 2 === 0 ? 0.72 : 0.79;
    const t = new THREE.Mesh(tongueGeo, i % 2 === 0 ? matGold : matViolet);
    t.position.set(Math.cos(a) * rad, 0.16, Math.sin(a) * rad);
    t.scale.set(1.0, i % 2 === 0 ? 0.95 : 1.18, 0.75);
    t.rotation.z = -Math.cos(a) * 0.24;
    t.rotation.x = Math.sin(a) * 0.24;
    grp.add(t);
  }
  grp.traverse((c) => {
    c.userData.noFlash = true;
  });
  return grp;
}

/**
 * Builds Aurelius Concept A3 ("Heraldo del Crepúsculo") Bespoke 3D God Model — Base & Ascended!
 * Faithfully matches approved sheet `aurelius_lv1_prop_c_1798470482161.jpg` & base Aurelius chibi-Olympian proportions.
 */
function buildAureliusTwilightHeraldModel(ascended, skin) {
  const p = skin.palette;
  // Crisp cool obsidian-slate values (paired with ZERO orange emissive so ebony NEVER turns muddy brown!)
  const ebony = 0x3f3952;
  const ebonyLight = 0x564f6d;
  const ebonyDark = 0x262136;
  const gold = p.trim || 0xf5b841;
  const goldBright = p.trimBright || 0xffdf7a;
  const goldDeep = p.trimDeep || 0xd48b28;
  const indigo = p.cape || 0x5748ad;
  const indigoDark = p.capeInner || 0x3a2e7d;
  const plasma = p.plasma || 0xd946ef;
  const chinCol = p.chin || 0xf4c7ae;

  const featherGeo = getFeatherBladeGeo();
  const tabardGeo = getPointedTabardGeo();
  const capeGeo = getCapeDrapeGeo();

  const root = new THREE.Group();

  // 1) Ground foot disc + Eclipse Rune Ring
  const footMat = new THREE.MeshBasicMaterial({
    map: getFootRingTexture(ascended ? '#ffb347' : '#d946ef', '#161221'),
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(
    cachedGeometry('god_foot_disc', () => new THREE.PlaneGeometry(1.52, 1.52)),
    footMat
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.035;
  shadowBlob.userData.noFlash = true;
  root.add(shadowBlob);

  const auraMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture(ascended ? '#ffb347' : '#d946ef'),
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(
    cachedGeometry('god_aura_plane', () => new THREE.PlaneGeometry(2.32, 2.32)),
    auraMat
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.055;
  auraRing.userData.noFlash = true;
  root.add(auraRing);

  // Subtle burning amber-violet flame crown around Ascended Aurelius's boots (exact A3 turnaround!)
  let footFlameCrown = null;
  if (ascended) {
    footFlameCrown = makeTwilightFootFlameCrown(p);
    root.add(footFlameCrown);
  }

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 2) Chunky Armored Ebony & Molten-Gold Boots with Diamond Knee Guards (cool slate emissive = true obsidian!)
  const buildLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.25, 0.36, 0);
    const legParts = [
      // Cool obsidian thigh & shin greave
      { g: PRIM.box(), c: ebonyDark, p: [0, -0.04, 0], s: [0.31, 0.24, 0.34] },
      // Iconic golden diamond knee guard plate!
      { g: PRIM.octa(), c: gold, p: [0, -0.01, 0.19], s: [0.16, 0.19, 0.09] },
      { g: PRIM.octa(), c: goldBright, p: [0, 0.00, 0.22], s: [0.08, 0.10, 0.05] },
      // Armored obsidian boot + sleek golden ankle cuff & toe cap
      { g: PRIM.box(), c: ebony, p: [0, -0.22, 0.04], s: [0.34, 0.18, 0.44] },
      { g: PRIM.box(), c: gold, p: [0, -0.14, 0.03], s: [0.35, 0.05, 0.38] },
      { g: PRIM.box(), c: gold, p: [0, -0.23, 0.21], s: [0.26, 0.10, 0.16] },
      { g: PRIM.box(), c: goldDeep, p: [0, -0.30, 0.05], s: [0.35, 0.045, 0.45] },
    ];
    legPivot.add(buildMergedParts(legParts, 0.038, true, 0x1d1730, 0.04));
    return legPivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // 3) Sculpted Heroic Obsidian-and-Gold Breastplate, Royal-Indigo Tabard, Horned Pauldrons, Gauntlets & Cloak!
  const torsoParts = [
    // Tapered faceted obsidian cuirass (cool charcoal-ebony chest dominating, edged in razor-crisp gold!)
    { g: PRIM.cyl(8, 0.56, 0.44), c: ebony, p: [0, 0.85, 0], s: [0.98, 0.48, 0.66] },
    { g: PRIM.box(), c: ebonyDark, p: [0, 0.58, 0], s: [0.80, 0.26, 0.56] },
    // Royal-indigo scarf/collar wrap across throat + front-left golden circular cloak pin!
    { g: PRIM.cyl(8, 0.44, 0.48), c: indigo, p: [0, 1.07, 0.04], s: [0.80, 0.13, 0.62] },
    { g: PRIM.cyl(10, 0.5, 0.5), c: goldBright, p: [0.23, 1.01, 0.30], r: [Math.PI / 2 - 0.18, 0.18, 0], s: [0.15, 0.055, 0.15] },
    { g: PRIM.cyl(10, 0.5, 0.5), c: ebonyDark, p: [0.24, 1.01, 0.33], r: [Math.PI / 2 - 0.18, 0.18, 0], s: [0.085, 0.035, 0.085] },
    // Sleek crisp Golden V-Chevron Chest Armor Trims (leaves rich dark obsidian chest facets clearly visible!)
    { g: PRIM.box(), c: gold, p: [-0.21, 0.94, 0.31], r: [0, 0, -0.42], s: [0.34, 0.052, 0.06] },
    { g: PRIM.box(), c: gold, p: [0.21, 0.94, 0.31], r: [0, 0, 0.42], s: [0.34, 0.052, 0.06] },
    { g: PRIM.box(), c: gold, p: [-0.19, 0.72, 0.30], r: [0, 0, -0.34], s: [0.32, 0.048, 0.06] },
    { g: PRIM.box(), c: gold, p: [0.19, 0.72, 0.30], r: [0, 0, 0.34], s: [0.32, 0.048, 0.06] },
    // Central Faceted Golden-Amber Chest Diamond Crest!
    { g: PRIM.octa(), c: gold, p: [0, 0.87, 0.34], s: [0.22, 0.26, 0.10] },
    { g: PRIM.octa(), c: goldBright, p: [0, 0.87, 0.38], s: [0.12, 0.14, 0.06] },
    // Gilded Armored Waist Belt + Bold Diamond Belt Buckle
    { g: PRIM.box(), c: gold, p: [0, 0.57, 0.01], s: [0.85, 0.095, 0.61] },
    { g: PRIM.box(), c: ebonyDark, p: [0, 0.57, 0.01], s: [0.87, 0.040, 0.62] },
    { g: PRIM.octa(), c: goldBright, p: [0, 0.57, 0.34], s: [0.22, 0.23, 0.10] },
    { g: PRIM.octa(), c: goldDeep, p: [0, 0.57, 0.38], s: [0.11, 0.12, 0.05] },
    // Iconic Royal-Indigo Pointed Front Tabard with Crisp V-Shaped Golden Border!
    { g: tabardGeo, c: gold, p: [0, 0.34, 0.30], r: [-0.08, 0, 0], s: [0.46, 0.46, 0.48] },
    { g: tabardGeo, c: indigo, p: [0, 0.35, 0.325], r: [-0.08, 0, 0], s: [0.37, 0.40, 0.52] },
    // Layered Obsidian & Gold Armored Hip Tassets flanking both thighs
    { g: PRIM.box(), c: gold, p: [-0.36, 0.43, 0.16], r: [0.08, 0.28, -0.22], s: [0.28, 0.29, 0.13] },
    { g: PRIM.box(), c: ebony, p: [-0.37, 0.44, 0.185], r: [0.08, 0.28, -0.22], s: [0.23, 0.24, 0.13] },
    { g: PRIM.box(), c: gold, p: [0.36, 0.43, 0.16], r: [0.08, -0.28, 0.22], s: [0.28, 0.29, 0.13] },
    { g: PRIM.box(), c: ebony, p: [0.37, 0.44, 0.185], r: [0.08, -0.28, 0.22], s: [0.23, 0.24, 0.13] },
    // Back Hip Armor + Royal-Indigo Pointed Back Tabard (clean back silhouette!)
    { g: tabardGeo, c: gold, p: [0, 0.36, -0.29], r: [0.10, Math.PI, 0], s: [0.44, 0.42, 0.46] },
    { g: tabardGeo, c: indigo, p: [0, 0.37, -0.315], r: [0.10, Math.PI, 0], s: [0.35, 0.36, 0.48] },
    // Multi-Tiered Horned Obsidian & Molten-Gold Pauldrons (bold obsidian body + sharp golden border & spike!)
    { g: PRIM.box(), c: ebony, p: [-0.58, 0.96, 0], r: [0, 0, 0.26], s: [0.42, 0.26, 0.50] },
    { g: PRIM.box(), c: gold, p: [-0.61, 1.07, 0], r: [0, 0, 0.28], s: [0.45, 0.065, 0.54] },
    { g: PRIM.box(), c: gold, p: [-0.58, 0.85, 0.02], r: [0, 0, 0.22], s: [0.39, 0.050, 0.48] },
    { g: featherGeo, c: goldBright, p: [-0.68, 1.04, -0.02], r: [0, 0, 0.72], s: [0.68, ascended ? 0.42 : 0.32, 0.82] },
    { g: PRIM.box(), c: ebony, p: [0.58, 0.96, 0], r: [0, 0, -0.26], s: [0.42, 0.26, 0.50] },
    { g: PRIM.box(), c: gold, p: [0.61, 1.07, 0], r: [0, 0, -0.28], s: [0.45, 0.065, 0.54] },
    { g: PRIM.box(), c: gold, p: [0.58, 0.85, 0.02], r: [0, 0, -0.22], s: [0.39, 0.050, 0.48] },
    { g: featherGeo, c: goldBright, p: [0.68, 1.04, -0.02], r: [0, 0, -0.72], s: [0.68, ascended ? 0.42 : 0.32, 0.82] },
    // Armored Obsidian Forearms & Gauntlets with Sleek Golden Chevron Cuffs & Knuckle Diamonds
    { g: PRIM.box(), c: ebonyDark, p: [-0.54, 0.72, 0.12], s: [0.27, 0.34, 0.32] },
    { g: PRIM.box(), c: gold, p: [-0.54, 0.75, 0.25], s: [0.29, 0.08, 0.10] },
    { g: PRIM.octa(), c: goldBright, p: [-0.55, 0.64, 0.28], s: [0.11, 0.13, 0.07] },
    { g: PRIM.box(), c: ebonyDark, p: [0.54, 0.72, 0.12], s: [0.27, 0.34, 0.32] },
    { g: PRIM.box(), c: gold, p: [0.54, 0.75, 0.25], s: [0.29, 0.08, 0.10] },
    { g: PRIM.octa(), c: goldBright, p: [0.55, 0.64, 0.28], s: [0.11, 0.13, 0.07] },
  ];

  // Back Sculpting: Asymmetric Royal-Indigo Cloak + Circular Golden Eclipse Medallion Clasp (Base) vs Sculpted Backplate (Ascended)!
  if (!ascended) {
    torsoParts.push(
      // Diagonal shoulder-drape sash across upper back
      { g: PRIM.box(), c: indigo, p: [0.04, 0.96, -0.34], r: [0.12, 0, -0.22], s: [0.72, 0.22, 0.12] },
      // Asymmetric flowing Royal-Indigo Cape with faceted cloth fold layers!
      { g: capeGeo, c: indigo, p: [0.02, 0.56, -0.41], r: [0.20, 0, 0.04], s: [0.96, 0.82, 0.90] },
      { g: capeGeo, c: indigoDark, p: [-0.14, 0.54, -0.38], r: [0.16, 0.08, 0.08], s: [0.56, 0.76, 0.85] },
      { g: capeGeo, c: indigoDark, p: [0.18, 0.52, -0.39], r: [0.18, -0.06, -0.04], s: [0.50, 0.78, 0.85] },
      // Iconic Circular Golden Eclipse Medallion Clasp pinned on left shoulder blade + 2 hanging golden ribbon tails!
      { g: PRIM.torus(12, 0.24), c: goldBright, p: [-0.24, 0.94, -0.41], r: [0.12, 0, 0], s: [0.26, 0.26, 0.18] },
      { g: PRIM.cyl(10, 0.5, 0.5), c: ebonyDark, p: [-0.24, 0.94, -0.40], r: [Math.PI / 2 + 0.12, 0, 0], s: [0.16, 0.06, 0.16] },
      { g: PRIM.box(), c: gold, p: [-0.28, 0.74, -0.44], r: [0.18, 0, 0.12], s: [0.08, 0.28, 0.05] },
      { g: PRIM.box(), c: goldDeep, p: [-0.20, 0.73, -0.44], r: [0.20, 0, -0.10], s: [0.08, 0.26, 0.05] }
    );
  } else {
    // Ascended Backplate (exact A3 bottom-right!): sleek sculpted V-chevron obsidian-and-gold back harness
    // + tailored symmetric obsidian-gold back hip plates flanking the royal-indigo back tabard!
    torsoParts.push(
      { g: PRIM.box(), c: gold, p: [-0.17, 0.84, -0.32], r: [0, 0, 0.36], s: [0.34, 0.055, 0.06] },
      { g: PRIM.box(), c: gold, p: [0.17, 0.84, -0.32], r: [0, 0, -0.36], s: [0.34, 0.055, 0.06] },
      { g: PRIM.box(), c: gold, p: [0, 0.68, -0.33], s: [0.74, 0.06, 0.06] },
      { g: PRIM.box(), c: gold, p: [-0.34, 0.43, -0.22], r: [-0.08, -0.28, -0.20], s: [0.26, 0.28, 0.12] },
      { g: PRIM.box(), c: ebony, p: [-0.35, 0.44, -0.24], r: [-0.08, -0.28, -0.20], s: [0.21, 0.23, 0.12] },
      { g: PRIM.box(), c: gold, p: [0.34, 0.43, -0.22], r: [-0.08, 0.28, 0.20], s: [0.26, 0.28, 0.12] },
      { g: PRIM.box(), c: ebony, p: [0.35, 0.44, -0.24], r: [-0.08, 0.28, 0.20], s: [0.21, 0.23, 0.12] }
    );
  }

  // Cool twilight-slate emissive keeps obsidian charcoal crisp while gold stays bright!
  const torsoMesh = buildMergedParts(torsoParts, 0.045, true, 0x1d1730, 0.05);
  bodyGroup.add(torsoMesh);

  // 4) Iconic Chibi-Hoplite Helmet: Cool Faceted Obsidian Dome + Sleek Sweeping Gold Crest + V-Peak Brow + 3-Feather Wing-Fins!
  const cheekScale = ascended ? 1.12 : 0.98;
  const headParts = [
    // Large iconic faceted chibi hoplite helmet dome in rich cool slate-obsidian!
    { g: PRIM.ico1(), c: ebony, p: [0, 1.48, -0.02], s: [1.14, 1.04, 1.10] },
    // Subtle lighter slate-ebony upper dome facet cap for crisp cel-shaded specular highlight
    { g: PRIM.cyl(6, 0.42, 0.54), c: ebonyLight, p: [0, 1.78, -0.02], s: [0.90, 0.26, 0.88] },
    // Sleek golden bottom helmet rim wrapping cleanly around neck & rear
    { g: PRIM.cyl(8, 0.54, 0.56), c: gold, p: [0, 1.16, -0.04], s: [1.01, 0.085, 0.97] },
    // ONE Smooth Sleek Sculpted Central Golden Helmet Crest Ridge (front brow diamond -> curved arch -> rear blade!)
    { g: PRIM.octa(), c: goldBright, p: [0, 1.82, 0.43], s: [0.22, 0.34, 0.16] },
    { g: PRIM.box(), c: gold, p: [0, 1.94, 0.04], s: [0.16, 0.24, 0.68] },
    { g: PRIM.box(), c: goldBright, p: [0, 1.98, 0.08], s: [0.11, 0.18, 0.54] },
    { g: PRIM.box(), c: gold, p: [0, 1.74, -0.42], r: [-0.46, 0, 0], s: [0.15, 0.34, 0.16] },
    // Razor-Crisp Golden V-Peak Brow Guard framing the visor opening (exact A3 front silhouette!)
    { g: PRIM.box(), c: goldBright, p: [-0.21, 1.62, 0.48], r: [0, 0.18, -0.34], s: [0.44, 0.095, 0.13] },
    { g: PRIM.box(), c: goldBright, p: [0.21, 1.62, 0.48], r: [0, -0.18, 0.34], s: [0.44, 0.095, 0.13] },
    { g: PRIM.cone(4), c: goldBright, p: [0, 1.54, 0.53], r: [Math.PI, 0, 0], s: [0.20, 0.22, 0.12] },
    // Obsidian Cheek-Guards edged with razor-thin Golden Trim framing the black visor!
    { g: PRIM.box(), c: ebony, p: [-0.40, 1.36, 0.41], r: [0, 0.24, 0], s: [0.18, 0.40, 0.20] },
    { g: PRIM.box(), c: gold, p: [-0.34, 1.36, 0.47], r: [0, 0.22, 0], s: [0.065, 0.38, 0.08] },
    { g: PRIM.box(), c: ebony, p: [0.40, 1.36, 0.41], r: [0, -0.24, 0], s: [0.18, 0.40, 0.20] },
    { g: PRIM.box(), c: gold, p: [0.34, 1.36, 0.47], r: [0, -0.22, 0], s: [0.065, 0.38, 0.08] },
    // Warm subtle peach-cream chin strip peeking cleanly under the dark visor (exact A3 chibi detail!)
    { g: PRIM.box(), c: chinCol, p: [0, 1.19, 0.44], s: [0.50, 0.15, 0.20] },
    // Golden Ear-Hinge Bosses (left & right sides of helmet)
    { g: PRIM.cyl(8, 0.5, 0.5), c: gold, p: [-0.57, 1.40, 0.06], r: [0, 0, Math.PI / 2], s: [0.22, 0.09, 0.22] },
    { g: PRIM.cyl(8, 0.5, 0.5), c: ebonyDark, p: [-0.60, 1.40, 0.06], r: [0, 0, Math.PI / 2], s: [0.12, 0.05, 0.12] },
    { g: PRIM.cyl(8, 0.5, 0.5), c: gold, p: [0.57, 1.40, 0.06], r: [0, 0, Math.PI / 2], s: [0.22, 0.09, 0.22] },
    { g: PRIM.cyl(8, 0.5, 0.5), c: ebonyDark, p: [0.60, 1.40, 0.06], r: [0, 0, Math.PI / 2], s: [0.12, 0.05, 0.12] },
  ];

  // Sweeping 3-Feather Golden Helmet Wing-Fins on BOTH sides (exact match to A3!)
  for (const s of [-1, 1]) {
    headParts.push(
      {
        g: featherGeo,
        c: goldBright,
        p: [s * 0.57, 1.46, 0.04],
        r: [-0.22, -s * 0.14, -s * 0.30],
        s: [0.60 * cheekScale, 0.66 * cheekScale, 0.70],
      },
      {
        g: featherGeo,
        c: gold,
        p: [s * 0.58, 1.42, -0.02],
        r: [-0.34, -s * 0.18, -s * 0.54],
        s: [0.50 * cheekScale, 0.52 * cheekScale, 0.64],
      },
      {
        g: featherGeo,
        c: goldDeep,
        p: [s * 0.56, 1.38, -0.07],
        r: [-0.46, -s * 0.22, -s * 0.80],
        s: [0.40 * cheekScale, 0.38 * cheekScale, 0.58],
      }
    );
  }

  const headMesh = buildMergedParts(headParts, 0.048, true, 0x1d1730, 0.05);
  bodyGroup.add(headMesh);

  // 5) Iconic Jet-Black Deep Visor Recess + TWO Tall Bright Glowing Amber-Gold Square Eyes!
  const visorGroup = new THREE.Group();
  visorGroup.position.set(0, 1.38, 0.44);
  const visorBox = buildMergedParts(
    [{ g: PRIM.box(), c: 0x130e1c, s: [0.64, 0.34, 0.22] }],
    0.032,
    false
  );
  visorGroup.add(visorBox);
  const eyeGeo = cachedGeometry('a3_visor_eye', () => new THREE.BoxGeometry(0.135, 0.195, 0.055));
  const eyeMat = new THREE.MeshBasicMaterial({ color: p.visor || 0xffe37d });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(s * 0.165, 0.015, 0.125);
    eye.userData.noFlash = true;
    visorGroup.add(eye);
  }
  bodyGroup.add(visorGroup);

  // 6) Ascended Exclusives: Colossal Dual-Outlined Obsidian & Molten-Gold Seraph Wings + Overhead Twilight Eclipse Crown Halo!
  let ascendedHalo = null;
  let fairyWingL = null;
  let fairyWingR = null;
  if (ascended) {
    fairyWingL = makeTwilightSeraphWing(-1, p);
    fairyWingL.position.set(-0.24, 1.05, -0.34);
    fairyWingR = makeTwilightSeraphWing(1, p);
    fairyWingR.position.set(0.24, 1.05, -0.34);
    bodyGroup.add(fairyWingL, fairyWingR);

    ascendedHalo = makeTwilightEclipseCrownHalo(p);
    ascendedHalo.position.set(0, 2.38, -0.02);
    bodyGroup.add(ascendedHalo);
  }

  // 7) Bespoke "Furia del Crepúsculo" 3D Battle Aura (Tier-S BP Lv.1):
  // Enlarged royal-purple & molten-gold Twilight Mandala + dual counter-rotating feathered flame-cyclone veils (ZERO blunt rim!) + 6 faceted twilight crystals + 10 dancing spires!
  const dualFuryAura = new THREE.Group();
  dualFuryAura.visible = false;
  dualFuryAura.userData.noFlash = true;
  const primaryAuraHex = 0xf5b841;
  const accentAuraHex = 0xc026d3;

  const discSize = ascended ? 3.95 : 3.25;
  const ringGround = new THREE.Mesh(
    cachedGeometry(ascended ? 'a3_fury_purple_gold_disc_v2_asc' : 'a3_fury_purple_gold_disc_v2_base', () => new THREE.PlaneGeometry(discSize, discSize)),
    new THREE.MeshBasicMaterial({
      map: getTwilightFuryAuraTexture(),
      transparent: true,
      opacity: ascended ? 0.98 : 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ringGround.rotation.x = -Math.PI / 2;
  ringGround.position.y = 0.088;

  const ringInner = new THREE.Mesh(
    cachedGeometry('a3_fury_ring_inner_v2', () => new THREE.RingGeometry(0.76, 1.08, 24)),
    new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: ascended ? 0.72 : 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ringInner.rotation.x = -Math.PI / 2;
  ringInner.position.y = 0.098;

  // Dual counter-rotating feathered Twilight Flame Cyclone Veils (0% alpha top & bottom — wide framing so A3 stays crystal-clear!)
  const auraShell = new THREE.Mesh(
    cachedGeometry('a3_fury_veil_v3', () => new THREE.CylinderGeometry(1.66, 1.18, 2.38, 20, 1, true)),
    new THREE.MeshBasicMaterial({
      map: getTwilightFuryVortexTexture(),
      transparent: true,
      opacity: ascended ? 0.50 : 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  auraShell.position.y = 1.18;

  const auraShellInner = new THREE.Mesh(
    cachedGeometry('a3_fury_veil_inner_v3', () => new THREE.CylinderGeometry(1.24, 0.86, 2.52, 16, 1, true)),
    new THREE.MeshBasicMaterial({
      map: getTwilightFuryVortexTexture(),
      color: 0xffe49e,
      transparent: true,
      opacity: ascended ? 0.28 : 0.20,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  auraShellInner.position.y = 1.26;
  auraShellInner.rotation.y = Math.PI * 0.5;

  const orbitRingA = new THREE.Mesh(
    cachedGeometry('a3_fury_orbit_a_v2', () => new THREE.TorusGeometry(1.28, 0.056, 8, 28)),
    new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  );
  orbitRingA.position.y = 1.02;
  orbitRingA.rotation.x = Math.PI / 2.8;

  const orbitRingB = new THREE.Mesh(
    cachedGeometry('a3_fury_orbit_b_v2', () => new THREE.TorusGeometry(1.40, 0.048, 8, 28)),
    new THREE.MeshBasicMaterial({
      color: primaryAuraHex,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    })
  );
  orbitRingB.position.y = 1.12;
  orbitRingB.rotation.x = -Math.PI / 2.6;
  orbitRingB.rotation.y = Math.PI / 4;

  // 6 Faceted Twilight Amethyst & Molten-Gold Orbiting Crystal Prisms (crisp silhouette on every biome floor!)
  const shardGroup = new THREE.Group();
  shardGroup.position.y = 1.18;
  const shardGeo = cachedGeometry('a3_fury_shard_v2', () => new THREE.OctahedronGeometry(0.15, 0));
  const shardMatA = new THREE.MeshBasicMaterial({ color: 0xffdb73 });
  const shardMatB = new THREE.MeshBasicMaterial({ color: 0xe879f9 });
  const shardCount = ascended ? 6 : 4;
  for (let i = 0; i < shardCount; i++) {
    const ang = (i / shardCount) * Math.PI * 2;
    const sh = addOutline(new THREE.Mesh(shardGeo, i % 2 === 0 ? shardMatA : shardMatB), 0.018, INK_HEX);
    sh.position.set(Math.cos(ang) * 1.44, i % 2 === 0 ? 0.24 : -0.14, Math.sin(ang) * 1.44);
    sh.scale.set(0.74, 1.56, 0.74);
    shardGroup.add(sh);
  }

  // 10 Jagged Twilight Flame Spires dancing around Aurelius during Furia del Crepúsculo!
  const flares = [];
  const flareCount = ascended ? 10 : 6;
  const flareGeo = cachedGeometry('a3_fury_flare_v2', () => new THREE.ConeGeometry(0.17, 0.96, 4));
  for (let i = 0; i < flareCount; i++) {
    const ang = (i / flareCount) * Math.PI * 2;
    const fm = new THREE.Mesh(
      flareGeo,
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? primaryAuraHex : accentAuraHex,
        transparent: true,
        opacity: ascended ? 0.74 : 0.54,
        depthWrite: false,
      })
    );
    const rad = ascended ? 1.18 : 1.02;
    fm.position.set(Math.cos(ang) * rad, 0.72, Math.sin(ang) * rad);
    fm.userData.baseAngle = ang;
    fm.userData.baseRad = rad;
    fm.userData.phase = i * 0.92;
    dualFuryAura.add(fm);
    flares.push(fm);
  }
  dualFuryAura.add(ringGround, ringInner, auraShell, auraShellInner, orbitRingA, orbitRingB, shardGroup);
  dualFuryAura.userData = {
    noFlash: true,
    ascended,
    ringGround,
    ringInner,
    auraShell,
    auraShellInner,
    orbitRingA,
    orbitRingB,
    shardGroup,
    flares,
  };
  dualFuryAura.traverse((c) => {
    c.userData.noFlash = true;
  });
  bodyGroup.add(dualFuryAura);

  // 8) Shared Paralysis Bolt Icon
  const paralysisIcon = new THREE.Group();
  paralysisIcon.position.set(0, 2.72, 0);
  paralysisIcon.visible = false;
  const boltParts = [
    { g: PRIM.box(), c: 0xff66c4, p: [0.06, 0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
    { g: PRIM.box(), c: 0xffe45e, p: [0.0, 0.0, 0], r: [0, 0, 0.36], s: [0.26, 0.13, 0.10] },
    { g: PRIM.box(), c: 0xd07cff, p: [-0.06, -0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
  ];
  const boltMesh = buildMergedParts(boltParts, 0.022, false, 0xff66c4, 0.65);
  boltMesh.userData.noFlash = true;
  paralysisIcon.add(boltMesh);
  root.add(paralysisIcon);

  // 9) Weapon Pivots (matching models.js Aurelius coordinates cleanly)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.56, 0.74, 0.15);
  bodyGroup.add(weaponPivot);

  const offhandWeaponPivot = new THREE.Group();
  offhandWeaponPivot.position.set(-0.56, 0.74, 0.15);
  offhandWeaponPivot.visible = false;
  bodyGroup.add(offhandWeaponPivot);

  root.userData.skinId = skin.id;
  root.userData.ascendedVisual = Boolean(ascended);

  return {
    root,
    bodyGroup,
    weaponPivot,
    offhandWeaponPivot,
    leftLeg,
    rightLeg,
    auraRing,
    shadowBlob,
    footFlameCrown,
    ascendedHalo,
    runeOrbGroup: null,
    runeOrbGroup2: null,
    dualFuryAura,
    fairyWingL,
    fairyWingR,
    paralysisIcon,
    skinId: skin.id,
  };
}

/**
 * Builds Aurelius Concept A3 Weapon Skin ("Espadón-Cañón Llamarada Solar" / `wskin_aurelius_eclipse_solar`):
 * - Wrapped ebony hilt + faceted violet-gold diamond pommel
 * - Ornate sweeping winged golden crossguard housing a glowing violet-magenta diamond core gem
 * - Broad faceted obsidian greatsword-cannon body with 5 pairs of serrated molten-gold saw-teeth
 * - Luminous recessed violet-to-amber central plasma channel + bright white-lilac plasma beam core
 * - Flared hexagonal golden cannon muzzle crystal at tip (enhanced when forged to Lv.5!)
 */
function buildAureliusTwilightWeaponMesh(isEvolved = false) {
  const g = new THREE.Group();
  const sc = isEvolved ? 1.12 : 1.0;

  const ebony = 0x2e273a;
  const ebonyDark = 0x1b1526;
  const gold = 0xf5b841;
  const goldBright = 0xffdb73;
  const goldDeep = 0xd48b28;
  const violet = 0xd946ef;
  const lilac = 0xf6b8ff;

  const parts = [
    // 1) Wrapped Dark Ebony Grip + Ribbed Leather Rings + Faceted Violet-Gold Diamond Pommel
    { g: PRIM.cyl(6), c: ebonyDark, p: [0, 0, -0.06], r: [Math.PI / 2, 0, 0], s: [0.16, 0.44, 0.16] },
    { g: PRIM.cyl(6), c: goldDeep, p: [0, 0, -0.18], r: [Math.PI / 2, 0, 0], s: [0.18, 0.045, 0.18] },
    { g: PRIM.cyl(6), c: goldDeep, p: [0, 0, 0.04], r: [Math.PI / 2, 0, 0], s: [0.18, 0.045, 0.18] },
    { g: PRIM.octa(), c: gold, p: [0, 0, -0.32], s: [0.22, 0.20, 0.24] },
    { g: PRIM.octa(), c: violet, p: [0, 0, -0.36], s: [0.13, 0.13, 0.13] },

    // 2) Ornate Winged Gold-and-Obsidian Crossguard + Prominent Central Faceted Violet Diamond Core!
    { g: PRIM.box(), c: gold, p: [0, 0, 0.22], s: [0.70, 0.16, 0.18] },
    { g: PRIM.box(), c: ebonyDark, p: [0, 0, 0.22], s: [0.46, 0.19, 0.14] },
    // Forward-sweeping curved golden crossguard wings
    { g: PRIM.box(), c: goldBright, p: [-0.36, 0, 0.28], r: [0, 0.48, 0], s: [0.22, 0.13, 0.14] },
    { g: PRIM.box(), c: goldBright, p: [0.36, 0, 0.28], r: [0, -0.48, 0], s: [0.22, 0.13, 0.14] },
    { g: PRIM.cone(4), c: gold, p: [-0.45, 0, 0.36], r: [Math.PI / 2, 0, 0.55], s: [0.12, 0.22, 0.11] },
    { g: PRIM.cone(4), c: gold, p: [0.45, 0, 0.36], r: [Math.PI / 2, 0, -0.55], s: [0.12, 0.22, 0.11] },
    // Guard collar chevron bracing the blade root
    { g: PRIM.octa(), c: goldBright, p: [0, 0, 0.26], s: [0.28, 0.22, 0.26] },

    // 3) Broad Faceted Obsidian Greatsword-Cannon Barrel + Twin Molten-Gold Beveled Edge Rails
    { g: PRIM.box(), c: ebony, p: [0, 0, 0.84], s: [0.34, 0.15, 1.08] },
    { g: PRIM.box(), c: ebonyDark, p: [0, 0, 0.84], s: [0.20, 0.17, 1.02] },
    // Continuous thick golden beveled blade rails along BOTH left & right edges
    { g: PRIM.box(), c: gold, p: [-0.19, 0, 0.84], s: [0.09, 0.12, 1.04] },
    { g: PRIM.box(), c: gold, p: [0.19, 0, 0.84], s: [0.09, 0.12, 1.04] },

    // 4) Flared Hexagonal Golden Cannon Muzzle Frame at Blade Tip (exact match to A3 muzzle cross-section!)
    { g: PRIM.cyl(6, 0.52, 0.46), c: goldBright, p: [0, 0, 1.39], r: [Math.PI / 2, 0, 0], s: [0.42, 0.16, 0.24] },
    { g: PRIM.cyl(6, 0.44, 0.42), c: ebonyDark, p: [0, 0, 1.44], r: [Math.PI / 2, 0, 0], s: [0.34, 0.10, 0.20] },
    // Tapered twin golden cannon-prong jaws flanking the glowing muzzle crystal
    { g: PRIM.cone(4), c: goldBright, p: [-0.18, 0, 1.50], r: [Math.PI / 2, Math.PI / 4, 0.18], s: [0.14, 0.30, 0.13] },
    { g: PRIM.cone(4), c: goldBright, p: [0.18, 0, 1.50], r: [Math.PI / 2, Math.PI / 4, -0.18], s: [0.14, 0.30, 0.13] },
  ];

  // 5 Pairs of Crisp Serrated Molten-Gold Saw-Teeth along BOTH outer blade edges (exact match to A3!)
  const toothZs = [0.44, 0.64, 0.84, 1.04, 1.24];
  for (let i = 0; i < toothZs.length; i++) {
    const tz = toothZs[i];
    const tCol = i % 2 === 0 ? goldBright : gold;
    parts.push(
      { g: PRIM.cone(4), c: tCol, p: [-0.26, 0, tz], r: [0.22, 0, Math.PI / 2], s: [0.10, 0.15, 0.12] },
      { g: PRIM.cone(4), c: tCol, p: [0.26, 0, tz], r: [0.22, 0, -Math.PI / 2], s: [0.10, 0.15, 0.12] }
    );
  }

  // Evolved Lv.5 bonus twin solar-flare side stabilizer fins!
  if (isEvolved) {
    parts.push(
      { g: PRIM.cone(4), c: goldBright, p: [-0.30, 0.04, 1.32], r: [Math.PI / 2, 0, 0.42], s: [0.11, 0.34, 0.10] },
      { g: PRIM.cone(4), c: goldBright, p: [0.30, 0.04, 1.32], r: [Math.PI / 2, 0, -0.42], s: [0.11, 0.34, 0.10] }
    );
  }

  const bodyMesh = buildMergedParts(parts, 0.036, true, 0x241738, isEvolved ? 0.10 : 0.06);
  bodyMesh.scale.setScalar(sc);
  g.add(bodyMesh);

  // 5) Unlit Self-Illuminated Penumbral Violet-to-Amber Plasma Core Assembly (bright & unmistakable!)
  const glowGroup = new THREE.Group();
  glowGroup.scale.setScalar(sc);

  // Crossguard faceted glowing violet diamond crystal
  const guardGem = new THREE.Mesh(
    cachedGeometry('a3_wpn_guard_gem', () => new THREE.OctahedronGeometry(0.115, 0)),
    new THREE.MeshBasicMaterial({ color: violet })
  );
  guardGem.position.set(0, 0, 0.26);
  guardGem.scale.set(0.95, 1.35, 1.15);

  const guardGemCore = new THREE.Mesh(
    cachedGeometry('a3_wpn_guard_gem_core', () => new THREE.OctahedronGeometry(0.068, 0)),
    new THREE.MeshBasicMaterial({ color: lilac })
  );
  guardGemCore.position.set(0, 0, 0.27);
  guardGemCore.scale.set(0.9, 1.48, 1.0);

  // Central luminous violet plasma channel running down BOTH top & bottom of the greatsword barrel
  const plasmaOuter = new THREE.Mesh(
    cachedGeometry('a3_wpn_plasma_channel', () => new THREE.BoxGeometry(0.115, 0.185, 0.96)),
    new THREE.MeshBasicMaterial({ color: violet })
  );
  plasmaOuter.position.set(0, 0, 0.85);

  const plasmaCore = new THREE.Mesh(
    cachedGeometry('a3_wpn_plasma_beam', () => new THREE.BoxGeometry(0.055, 0.198, 0.88)),
    new THREE.MeshBasicMaterial({ color: lilac })
  );
  plasmaCore.position.set(0, 0, 0.87);

  // Glowing Hexagonal Energy Muzzle Crystal at tip (violet rim + blazing white-amber discharge core!)
  const muzzleOuter = new THREE.Mesh(
    cachedGeometry('a3_wpn_muzzle_outer', () => new THREE.OctahedronGeometry(0.145, 0)),
    new THREE.MeshBasicMaterial({ color: violet })
  );
  muzzleOuter.position.set(0, 0, 1.44);
  muzzleOuter.scale.set(1.05, 0.85, 1.25);

  const muzzleCore = new THREE.Mesh(
    cachedGeometry('a3_wpn_muzzle_core', () => new THREE.OctahedronGeometry(0.088, 0)),
    new THREE.MeshBasicMaterial({ color: isEvolved ? 0xffe485 : 0xfde8ff })
  );
  muzzleCore.position.set(0, 0, 1.48);

  glowGroup.add(guardGem, guardGemCore, plasmaOuter, plasmaCore, muzzleOuter, muzzleCore);
  glowGroup.traverse((c) => {
    c.userData.noFlash = true;
  });
  g.add(glowGroup);
  g.userData.muzzleCore = muzzleCore;
  g.userData.plasmaCore = plasmaCore;
  return g;
}

// ==================== AURELIUS STORE EPIC · EMPERADOR DEL ECLIPSE IMPERIAL (CONCEPTO P3 · SCULPTED v2) ====================

/**
 * Builds one wing-fan of 4 DETACHED INDIVIDUALLY LEVITATING IMPERIAL SWORD-BLADES (8 floating blades total!).
 * Exact 1-to-1 match to P3 sheet (`aurelius_lv30_prop_c_1798470516864.jpg`):
 * - Each sleek beveled champagne-gold lance-blade hovers with crisp daylight separation in a regal fan
 * - Bold double-sided glowing crimson-ruby diamond core visible cleanly from BOTH front & rear views!
 * - Tagged `isFloatingShards = true` with staggered phase offsets so every blade levitates independently
 *   and fans outward dynamically during Furia del Trono Imperial!
 */
function makeImperialFloatingBladesWing(side, p) {
  const pivot = new THREE.Group();
  const s = side; // -1 = left, +1 = right
  const featherGeo = getFeatherBladeGeo();
  const gold = p.trim || 0xeec86c;
  const goldBright = p.trimBright || 0xffe8a3;
  const ruby = p.ruby || 0xff3855;
  const rubyCore = p.rubyCore || 0xffdfd0;

  // 4 Detached Sleek Levitating Imperial Sword-Blades per side (crisp daylight gaps — zero fused overlap!)
  const bladeSpecs = [
    { ang: 0.78, dist: 0.68, len: 0.96, w: 0.66, zOff: -0.02, ph: 0.0 },
    { ang: 0.34, dist: 0.76, len: 0.90, w: 0.64, zOff: -0.05, ph: 1.2 },
    { ang: -0.10, dist: 0.74, len: 0.84, w: 0.60, zOff: -0.07, ph: 2.4 },
    { ang: -0.50, dist: 0.64, len: 0.74, w: 0.54, zOff: -0.09, ph: 3.6 },
  ];

  const rubyMat = new THREE.MeshBasicMaterial({ color: ruby });
  const rubyHotMat = new THREE.MeshBasicMaterial({ color: rubyCore });
  const coreGeo = cachedGeometry('p3_blade_ruby_core_v2', () => new THREE.OctahedronGeometry(0.11, 0));
  const gemGeo = cachedGeometry('p3_blade_root_gem_v2', () => new THREE.OctahedronGeometry(0.062, 0));
  const floatingShards = [];

  for (let i = 0; i < bladeSpecs.length; i++) {
    const sp = bladeSpecs[i];
    const dx = Math.cos(sp.ang) * s;
    const dy = Math.sin(sp.ang);
    const rotZ = Math.atan2(dy, dx) - Math.PI / 2;

    const bladeGrp = new THREE.Group();
    const rx = dx * sp.dist;
    const ry = dy * sp.dist + 0.08;
    bladeGrp.position.set(rx, ry, sp.zOff);
    bladeGrp.rotation.set(0.05, -s * 0.14, rotZ);
    bladeGrp.userData.basePos = [rx, ry, sp.zOff];
    bladeGrp.userData.phase = sp.ph + (s > 0 ? 0.65 : 0);

    // 1) Sleek beveled champagne-gold blade frame + sculpted golden hilt guard diamond
    const frameMesh = buildMergedParts(
      [
        {
          g: featherGeo,
          c: i % 2 === 0 ? goldBright : gold,
          p: [0, 0, 0],
          s: [sp.w, sp.len, 0.88],
        },
        {
          g: PRIM.octa(),
          c: gold,
          p: [0, 0.14, 0],
          s: [0.20 * sp.w, 0.15, 0.10],
        },
      ],
      0.022,
      true,
      0xf2cf7e,
      0.16
    );
    bladeGrp.add(frameMesh);

    // 2) Bold Double-Sided Glowing Crimson-Ruby Diamond Crystal Core (pops crisply on BOTH front & back!)
    const core = addOutline(new THREE.Mesh(coreGeo, rubyMat), 0.014, INK_HEX);
    core.position.set(0, sp.len * 0.36, 0);
    core.scale.set(0.62 * sp.w, sp.len * 2.25, 0.96);
    bladeGrp.add(core);

    const hotFront = new THREE.Mesh(coreGeo, rubyHotMat);
    hotFront.position.set(0, sp.len * 0.37, 0.042);
    hotFront.scale.set(0.28 * sp.w, sp.len * 1.45, 0.45);
    const hotBack = new THREE.Mesh(coreGeo, rubyHotMat);
    hotBack.position.set(0, sp.len * 0.37, -0.042);
    hotBack.scale.set(0.28 * sp.w, sp.len * 1.45, 0.45);
    bladeGrp.add(hotFront, hotBack);

    // 3) Detached hovering scarlet-gold energy root spark floating behind blade hilt!
    const rootGem = new THREE.Mesh(gemGeo, i % 2 === 0 ? rubyMat : rubyHotMat);
    rootGem.position.set(0, -0.14, 0);
    bladeGrp.add(rootGem);

    bladeGrp.traverse((c) => {
      c.userData.noFlash = true;
    });
    pivot.add(bladeGrp);
    floatingShards.push(bladeGrp);
  }

  pivot.userData.isFloatingShards = true;
  pivot.userData.floatingShards = floatingShards;
  pivot.userData.baseY = 1.06;
  return pivot;
}

/**
 * Builds Aurelius P3 Colossal Radiant Imperial Eclipse Crown-Halo behind his head:
 * - Upright double champagne-gold radiant ring with 7 sharp imperial sunburst spikes
 *   (tallest grand imperial spire dead-center at 12 o'clock!)
 * - Counter-rotating inner glowing scarlet-gold halo energy ring (`userData.innerSpinRing`)
 * - Tagged `userData.fixedSpireBackHalo = true` so the 12 o'clock spire stays regally upright!
 */
function makeImperialCrownHalo(p) {
  const halo = new THREE.Group();
  const gold = p.trim || 0xeec86c;
  const goldBright = p.trimBright || 0xffe8a3;
  const ruby = p.ruby || 0xff3855;

  // Outer grand golden-white halo ring + dark comic outline
  const outerRing = addOutline(
    new THREE.Mesh(
      cachedGeometry('p3_halo_outer', () => new THREE.TorusGeometry(0.76, 0.055, 7, 28)),
      new THREE.MeshBasicMaterial({ color: goldBright })
    ),
    0.024,
    INK_HEX
  );
  // Inner warm champagne-gold secondary ring
  const midRing = addOutline(
    new THREE.Mesh(
      cachedGeometry('p3_halo_mid', () => new THREE.TorusGeometry(0.60, 0.032, 6, 24)),
      new THREE.MeshBasicMaterial({ color: gold })
    ),
    0.018,
    INK_HEX
  );
  // Subtle radiant scarlet-amber additive corona aura behind rings
  const coronaGlow = new THREE.Mesh(
    cachedGeometry('p3_halo_glow', () => new THREE.RingGeometry(0.54, 0.90, 28)),
    new THREE.MeshBasicMaterial({
      color: 0xff9b42,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  coronaGlow.position.z = -0.02;

  // 7 Imperial Sunburst Spikes framing the top & sides (tallest spire dead-center at 12 o'clock = Math.PI / 2!)
  const spikeAngles = [
    Math.PI * 0.50, // 12 o'clock — TALLEST GRAND IMPERIAL SPIRE!
    Math.PI * 0.30,
    Math.PI * 0.70,
    Math.PI * 0.08,
    Math.PI * 0.92,
    -Math.PI * 0.16,
    -Math.PI * 0.84,
  ];
  const spikeParts = [];
  for (let i = 0; i < spikeAngles.length; i++) {
    const a = spikeAngles[i];
    const isTop = i === 0;
    const isUpper = i <= 2;
    const len = isTop ? 0.44 : isUpper ? 0.28 : 0.22;
    const rad = 0.78 + len * 0.45;
    spikeParts.push({
      g: PRIM.cone(4),
      c: isTop ? 0xfff4cc : isUpper ? goldBright : gold,
      p: [Math.cos(a) * rad, Math.sin(a) * rad, 0],
      r: [0, 0, a - Math.PI / 2],
      s: [isTop ? 0.17 : 0.12, len, isTop ? 0.10 : 0.08],
    });
  }
  const spikesMesh = buildMergedParts(spikeParts, 0.024, false, 0xffe08a, 0.35);

  // Inner spinning scarlet-gold arcane ring + 4 tiny ruby star-gems rotating smoothly inside!
  const innerSpinRing = new THREE.Group();
  const spinTorus = new THREE.Mesh(
    cachedGeometry('p3_halo_spin', () => new THREE.TorusGeometry(0.68, 0.022, 6, 24)),
    new THREE.MeshBasicMaterial({
      color: ruby,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const gemGeo = cachedGeometry('p3_halo_gem', () => new THREE.OctahedronGeometry(0.055, 0));
  const gemMat = new THREE.MeshBasicMaterial({ color: ruby });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const gm = new THREE.Mesh(gemGeo, gemMat);
    gm.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.02);
    innerSpinRing.add(gm);
  }
  innerSpinRing.add(spinTorus);

  halo.add(coronaGlow, outerRing, midRing, spikesMesh, innerSpinRing);
  halo.userData.fixedSpireBackHalo = true;
  halo.userData.innerSpinRing = innerSpinRing;
  halo.traverse((c) => {
    c.userData.noFlash = true;
  });
  return halo;
}

/**
 * Builds Aurelius P3 Ascended Ground "Imperial Throne Mandala" beneath his boots!
 */
function makeImperialThroneMandala() {
  const grp = new THREE.Group();
  grp.position.y = 0.058;
  const disc = new THREE.Mesh(
    cachedGeometry('p3_mandala_idle_plane', () => new THREE.PlaneGeometry(2.45, 2.45)),
    new THREE.MeshBasicMaterial({
      map: getImperialMandalaTexture(false),
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  grp.add(disc);
  grp.userData.isMandala = true;
  grp.traverse((c) => {
    c.userData.noFlash = true;
  });
  return grp;
}

/**
 * Builds Aurelius Concept P3 ("Emperador del Eclipse Imperial") Sculpted Organic 3D God Model!
 * Faithfully matches approved sheet `aurelius_lv30_prop_c_1798470516864.jpg` using A3/P1v3/S1 organic DNA:
 * - Zero boxy blocks: rounded `PRIM.ico1()` obsidian dome helmet & pauldrons, tapered `PRIM.cyl(8)` cuirass & limbs.
 * - True articulated multi-panel FLUID ASYMMETRIC IMPERIAL CRIMSON MANTLE (`capePivot` + `capeLowerPivot` + hip drape):
 *   cascades over LEFT hip on Ascended (visible front & back!) and over RIGHT hip on Base (exact sheet turnaround!).
 * - Base: Sculpted onyx & champagne-gold hoplite armor, golden laurel wreath & crown spire, enclosed glowing amber visor.
 * - Ascended: Comic-outlined faceted crimson rubies (crown, winged chest, belt, pauldrons, gauntlets, knees),
 *   sweeping winged golden pauldrons, upright Imperial Sunburst Crown-Halo, 8 INDIVIDUALLY LEVITATING RUBY-GOLD
 *   IMPERIAL SWORD-BLADES, and the Imperial Throne Mandala!
 */
function buildAureliusImperialEmperorModel(ascended, skin) {
  const p = skin.palette;
  const onyx = 0x2e2b39;
  const onyxLight = 0x454155;
  const onyxDark = 0x1b1824;
  const gold = p.trim || 0xeec86c;
  const goldBright = p.trimBright || 0xffe8a3;
  const goldDeep = p.trimDeep || 0xc4923a;
  const crimson = p.cape || 0xb5243b;
  const crimsonDark = p.capeInner || 0x7a1426;
  const ruby = p.ruby || 0xff3855;
  const rubyCore = p.rubyCore || 0xffdfd0;

  const featherGeo = getFeatherBladeGeo();
  const tabardGeo = getPointedTabardGeo();
  const capeGeo = getCapeDrapeGeo();

  const root = new THREE.Group();

  // 1) Foot disc + Imperial Rune Ring
  const footMat = new THREE.MeshBasicMaterial({
    map: getFootRingTexture(ascended ? '#f2cf7e' : '#ff3855', '#171018'),
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(
    cachedGeometry('god_foot_disc', () => new THREE.PlaneGeometry(1.54, 1.54)),
    footMat
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.035;
  shadowBlob.userData.noFlash = true;
  root.add(shadowBlob);

  const auraMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture(ascended ? '#ffe8a3' : '#ff3855'),
    transparent: true,
    opacity: ascended ? 0.62 : 0.84,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(
    cachedGeometry('god_aura_plane', () => new THREE.PlaneGeometry(2.36, 2.36)),
    auraMat
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.048;
  auraRing.userData.noFlash = true;
  root.add(auraRing);

  // Ascended Prestige Imperial Throne Mandala glowing beneath his boots!
  let footFlameCrown = null;
  if (ascended) {
    footFlameCrown = makeImperialThroneMandala();
    root.add(footFlameCrown);
  }

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 2) Sculpted Contoured Obsidian-and-Gold Armored Legs (ZERO Minecraft box bricks — matches P1 v3 / A3!)
  const buildLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.24, 0.42, 0);
    const legParts = [
      // Tapered contoured dark-obsidian armored thigh
      { g: PRIM.cyl(8, 0.46, 0.42), c: onyxDark, p: [0, 0.02, 0], s: [0.34, 0.24, 0.34] },
      // Tapered obsidian shin greave
      { g: PRIM.cyl(8, 0.42, 0.48), c: onyx, p: [0, -0.15, 0.02], s: [0.34, 0.22, 0.36] },
      // Pointed champagne-gold imperial diamond kneepad bezel
      { g: PRIM.octa(), c: gold, p: [0, -0.04, 0.19], s: [0.16, 0.19, 0.09] },
      // Sculpted heroic obsidian armored boot + curved golden ankle cuff & rounded golden toe-cap!
      { g: PRIM.cyl(8, 0.46, 0.52), c: onyxDark, p: [0, -0.29, 0.05], s: [0.36, 0.16, 0.46] },
      { g: PRIM.cyl(8, 0.50, 0.50), c: gold, p: [0, -0.21, 0.03], s: [0.36, 0.052, 0.38] },
      { g: PRIM.ico1(), c: gold, p: [0, -0.30, 0.23], s: [0.24, 0.11, 0.16] },
    ];
    if (!ascended) {
      legParts.push({ g: PRIM.octa(), c: goldBright, p: [0, -0.04, 0.225], s: [0.08, 0.10, 0.055] });
    }
    legPivot.add(buildMergedParts(legParts, 0.034, true, 0x1e1624, 0.05));
    if (ascended) {
      const kGem = addOutline(new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: ruby })), 0.016, INK_HEX);
      kGem.position.set(0, -0.04, 0.23);
      kGem.scale.set(0.092, 0.125, 0.068);
      kGem.userData.noFlash = true;
      const kCore = new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: rubyCore }));
      kCore.position.set(0, -0.025, 0.26);
      kCore.scale.set(0.042, 0.058, 0.034);
      kCore.userData.noFlash = true;
      legPivot.add(kGem, kCore);
    }
    return legPivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // 3) Organic Sculpted Tapered Obsidian Cuirass, Rounded Dome Pauldrons, Contoured Arms & Crimson Heraldic Tabard!
  const torsoParts = [
    // Tapered sculpted octagonal obsidian breastplate (heroic athletic silhouette!)
    { g: PRIM.cyl(8, 0.56, 0.44), c: onyx, p: [0, 0.88, 0], s: [0.96, 0.48, 0.66] },
    // Contoured tapered dark-obsidian waist under-armor
    { g: PRIM.cyl(8, 0.46, 0.42), c: onyxDark, p: [0, 0.60, 0], s: [0.80, 0.24, 0.56] },
    // Draped crimson imperial neck scarf wrap peeking beneath collar + golden gorget rim
    { g: PRIM.cyl(8, 0.45, 0.50), c: crimson, p: [0, 1.09, 0.01], s: [0.80, 0.13, 0.62] },
    { g: PRIM.cyl(8, 0.48, 0.50), c: gold, p: [0, 1.13, 0.02], s: [0.74, 0.050, 0.56] },
    // Crisp champagne-gold V-chevron cuirass armor trim across chest
    { g: PRIM.box(), c: goldBright, p: [-0.20, 0.96, 0.31], r: [0, 0.12, -0.42], s: [0.30, 0.048, 0.055] },
    { g: PRIM.box(), c: goldBright, p: [0.20, 0.96, 0.31], r: [0, -0.12, 0.42], s: [0.30, 0.048, 0.055] },
    { g: PRIM.box(), c: gold, p: [-0.18, 0.77, 0.30], r: [0, 0.10, -0.34], s: [0.24, 0.044, 0.05] },
    { g: PRIM.box(), c: gold, p: [0.18, 0.77, 0.30], r: [0, -0.10, 0.34], s: [0.24, 0.044, 0.05] },
    // Central Imperial Chest Diamond Bezel
    { g: PRIM.octa(), c: goldBright, p: [0, 0.89, 0.34], s: [0.21, 0.25, 0.09] },

    // Contoured golden waist belt + diamond buckle + Pointed Crimson Heraldic Tabard (`tabardGeo`!)
    { g: PRIM.cyl(8, 0.48, 0.49), c: gold, p: [0, 0.58, 0.01], s: [0.86, 0.10, 0.62] },
    { g: PRIM.cyl(8, 0.49, 0.50), c: onyxDark, p: [0, 0.58, 0.01], s: [0.88, 0.036, 0.63] },
    { g: PRIM.octa(), c: goldBright, p: [0, 0.58, 0.34], s: [0.21, 0.22, 0.09] },
    // Front Pointed Crimson Tabard with crisp gold border & central embroidered gold ridge
    { g: tabardGeo, c: goldBright, p: [0, 0.35, 0.31], r: [-0.08, 0, 0], s: [0.45, 0.46, 0.46] },
    { g: tabardGeo, c: crimson, p: [0, 0.36, 0.335], r: [-0.08, 0, 0], s: [0.36, 0.40, 0.50] },
    { g: PRIM.box(), c: gold, p: [0, 0.39, 0.35], r: [-0.08, 0, 0], s: [0.036, 0.28, 0.04] },
    // Angled Obsidian & Gold Hip Tassets flanking both thighs
    { g: PRIM.box(), c: gold, p: [-0.36, 0.44, 0.15], r: [0.08, 0.28, -0.22], s: [0.28, 0.29, 0.12] },
    { g: PRIM.box(), c: onyx, p: [-0.37, 0.45, 0.175], r: [0.08, 0.28, -0.22], s: [0.23, 0.24, 0.12] },
    { g: PRIM.box(), c: gold, p: [0.36, 0.44, 0.15], r: [0.08, -0.28, 0.22], s: [0.28, 0.29, 0.12] },
    { g: PRIM.box(), c: onyx, p: [0.37, 0.45, 0.175], r: [0.08, -0.28, 0.22], s: [0.23, 0.24, 0.12] },
    // Rear Pointed Crimson Back Tabard + Sculpted V-chevron Rear Backplate Trim
    { g: tabardGeo, c: gold, p: [0, 0.36, -0.29], r: [0.10, Math.PI, 0], s: [0.43, 0.42, 0.46] },
    { g: tabardGeo, c: crimson, p: [0, 0.37, -0.315], r: [0.10, Math.PI, 0], s: [0.34, 0.36, 0.48] },
    { g: PRIM.box(), c: gold, p: [-0.17, 0.86, -0.32], r: [0, 0, 0.36], s: [0.32, 0.048, 0.055] },
    { g: PRIM.box(), c: gold, p: [0.17, 0.86, -0.32], r: [0, 0, -0.36], s: [0.32, 0.048, 0.055] },
    { g: PRIM.box(), c: gold, p: [0, 0.70, -0.33], s: [0.72, 0.052, 0.055] },

    // Organic Rounded-Dome Layered Obsidian Pauldrons (`PRIM.ico1()` caps + curved golden double rims!)
    { g: PRIM.ico1(), c: onyx, p: [-0.56, 1.00, 0.0], r: [0, 0, 0.24], s: [0.46, 0.34, 0.52] },
    { g: PRIM.cyl(8, 0.46, 0.50), c: goldBright, p: [-0.56, 1.08, 0.0], r: [0, 0, 0.24], s: [0.42, 0.064, 0.48] },
    { g: PRIM.cyl(8, 0.52, 0.56), c: gold, p: [-0.59, 0.88, 0.0], r: [0, 0, 0.24], s: [0.46, 0.072, 0.50] },
    { g: PRIM.ico1(), c: onyx, p: [0.56, 1.00, 0.0], r: [0, 0, -0.24], s: [0.46, 0.34, 0.52] },
    { g: PRIM.cyl(8, 0.46, 0.50), c: goldBright, p: [0.56, 1.08, 0.0], r: [0, 0, -0.24], s: [0.42, 0.064, 0.48] },
    { g: PRIM.cyl(8, 0.52, 0.56), c: gold, p: [0.59, 0.88, 0.0], r: [0, 0, -0.24], s: [0.46, 0.072, 0.50] },

    // Contoured Tapered Cylindrical Arms + Sculpted Armored Gauntlets & Rounded Fists!
    { g: PRIM.cyl(8, 0.44, 0.42), c: onyxDark, p: [-0.54, 0.77, 0.04], r: [0.08, 0, 0.08], s: [0.28, 0.24, 0.28] },
    { g: PRIM.cyl(8, 0.46, 0.42), c: onyx, p: [-0.55, 0.58, 0.09], r: [0.12, 0, 0.05], s: [0.30, 0.24, 0.30] },
    { g: PRIM.cyl(8, 0.50, 0.50), c: gold, p: [-0.55, 0.68, 0.08], r: [0.10, 0, 0.06], s: [0.32, 0.062, 0.32] },
    { g: PRIM.cyl(8, 0.48, 0.48), c: gold, p: [-0.55, 0.49, 0.11], r: [0.12, 0, 0.05], s: [0.30, 0.048, 0.30] },
    { g: PRIM.ico1(), c: onyxDark, p: [-0.55, 0.43, 0.12], s: [0.22, 0.16, 0.22] },

    { g: PRIM.cyl(8, 0.44, 0.42), c: onyxDark, p: [0.54, 0.77, 0.04], r: [0.08, 0, -0.08], s: [0.28, 0.24, 0.28] },
    { g: PRIM.cyl(8, 0.46, 0.42), c: onyx, p: [0.55, 0.58, 0.09], r: [0.12, 0, -0.05], s: [0.30, 0.24, 0.30] },
    { g: PRIM.cyl(8, 0.50, 0.50), c: gold, p: [0.55, 0.68, 0.08], r: [0.10, 0, -0.06], s: [0.32, 0.062, 0.32] },
    { g: PRIM.cyl(8, 0.48, 0.48), c: gold, p: [0.55, 0.49, 0.11], r: [0.12, 0, -0.05], s: [0.30, 0.048, 0.30] },
    { g: PRIM.ico1(), c: onyxDark, p: [0.55, 0.43, 0.12], s: [0.22, 0.16, 0.22] },
  ];

  if (ascended) {
    // Ascended Sweeping Imperial Golden Shoulder-Wings + Miniature Winged Chest Emblem!
    torsoParts.push(
      { g: featherGeo, c: goldBright, p: [-0.12, 0.90, 0.34], r: [0, 0, 1.15], s: [0.36, 0.24, 0.45] },
      { g: featherGeo, c: goldBright, p: [0.12, 0.90, 0.34], r: [0, 0, -1.15], s: [0.36, 0.24, 0.45] },
      { g: featherGeo, c: goldBright, p: [-0.66, 1.06, -0.02], r: [0, 0, 0.62], s: [0.64, 0.44, 0.78] },
      { g: featherGeo, c: gold, p: [-0.64, 0.98, -0.06], r: [0, 0, 0.96], s: [0.50, 0.32, 0.70] },
      { g: featherGeo, c: goldBright, p: [0.66, 1.06, -0.02], r: [0, 0, -0.62], s: [0.64, 0.44, 0.78] },
      { g: featherGeo, c: gold, p: [0.64, 0.98, -0.06], r: [0, 0, -0.96], s: [0.50, 0.32, 0.70] }
    );
  }
  bodyGroup.add(buildMergedParts(torsoParts, 0.040, true, 0x1d1524, 0.05));

  // 3B) TRUE ARTICULATED FLUID ASYMMETRIC IMPERIAL CRIMSON MANTLE (`capePivot` + `capeLowerPivot` + hip wind drape)!
  // Exact 1-to-1 match to `aurelius_lv30_prop_c_1798470516864.jpg`:
  // - Ascended sweeps dynamically down over the LEFT hip (visible from BOTH Front Showcase & Rear View!)
  // - Base sweeps dynamically down over the RIGHT hip (exact Top-Right Base Back Turnaround!)
  const capeSide = ascended ? -1 : 1;
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.07, -0.25);
  capePivot.userData.baseRotX = 0.16;
  capePivot.userData.baseRotZ = capeSide * 0.05;

  // Sculpted crimson shoulder collar cowl + diagonal draped upper mantle sweeping smoothly toward `capeSide`
  const capeUpperParts = [
    { g: PRIM.cyl(8, 0.48, 0.54), c: crimson, p: [0, 0.01, -0.02], s: [0.76, 0.15, 0.26] },
    { g: PRIM.cyl(8, 0.46, 0.50), c: crimsonDark, p: [0, -0.06, -0.04], r: [0.06, 0, -capeSide * 0.22], s: [0.68, 0.10, 0.22] },
    // Seamless sweeping diagonal crimson mantle upper body (cleanly tapers into lower hem!)
    { g: capeGeo, c: gold, p: [capeSide * 0.18, -0.24, -0.085], r: [0.07, -capeSide * 0.14, capeSide * 0.18], s: [0.64, 0.50, 0.78] },
    { g: capeGeo, c: crimson, p: [capeSide * 0.18, -0.24, -0.105], r: [0.07, -capeSide * 0.14, capeSide * 0.18], s: [0.55, 0.46, 0.82] },
    { g: PRIM.box(), c: goldBright, p: [capeSide * 0.02, -0.07, -0.135], r: [0.08, 0, -capeSide * 0.36], s: [0.50, 0.044, 0.05] },
  ];
  capePivot.add(buildMergedParts(capeUpperParts, 0.028, true, 0x300912, 0.05));

  // Secondary lower cape hem pivot (tucked seamlessly beneath upper fold & lagging -0.95 rad for fluid cloth ripple!)
  const capeLowerPivot = new THREE.Group();
  capeLowerPivot.position.set(capeSide * 0.24, -0.35, -0.095);
  capeLowerPivot.userData.baseRotX = 0.09;
  capeLowerPivot.userData.baseRotZ = capeSide * 0.07;
  const capeLowerParts = [
    { g: capeGeo, c: gold, p: [capeSide * 0.04, -0.26, -0.005], r: [0.08, -capeSide * 0.16, capeSide * 0.10], s: [0.68, 0.56, 0.76] },
    { g: capeGeo, c: crimson, p: [capeSide * 0.04, -0.26, -0.025], r: [0.08, -capeSide * 0.16, capeSide * 0.10], s: [0.59, 0.52, 0.80] },
    // Crisp sculpted golden lower hem trim + iconic golden imperial flame/crest embroidery!
    { g: PRIM.box(), c: goldBright, p: [capeSide * 0.07, -0.50, -0.04], r: [0.08, -capeSide * 0.16, capeSide * 0.10], s: [0.64, 0.054, 0.085] },
    { g: PRIM.octa(), c: goldBright, p: [capeSide * 0.05, -0.22, -0.075], r: [0.08, -capeSide * 0.16, capeSide * 0.10], s: [0.11, 0.19, 0.045] },
    { g: PRIM.box(), c: gold, p: [capeSide * 0.15, -0.34, -0.07], r: [0.08, -capeSide * 0.16, -capeSide * 0.42], s: [0.16, 0.036, 0.04] },
    { g: PRIM.box(), c: gold, p: [-capeSide * 0.05, -0.34, -0.07], r: [0.08, -capeSide * 0.16, capeSide * 0.42], s: [0.16, 0.036, 0.04] },
  ];
  capeLowerPivot.add(buildMergedParts(capeLowerParts, 0.026, true, 0x300912, 0.05));
  capePivot.add(capeLowerPivot);

  // Articulated Asymmetric Side Mantle Wind-Drape (peeks dramatically behind his hip from Front View & flares in motion!)
  const hipDrape = new THREE.Group();
  hipDrape.position.set(capeSide * 0.25, -0.14, -0.02);
  hipDrape.userData.baseRotZ = capeSide * (ascended ? 0.30 : 0.22);
  hipDrape.userData.baseRotX = 0.15;
  const drapeParts = [
    { g: capeGeo, c: gold, p: [capeSide * 0.16, -0.38, 0.04], r: [0.04, -capeSide * 0.44, 0], s: [ascended ? 0.46 : 0.38, 0.80, 0.68] },
    { g: capeGeo, c: crimson, p: [capeSide * 0.16, -0.38, 0.02], r: [0.04, -capeSide * 0.44, 0], s: [ascended ? 0.38 : 0.31, 0.74, 0.72] },
    { g: capeGeo, c: crimsonDark, p: [capeSide * 0.22, -0.44, 0.08], r: [0.02, -capeSide * 0.56, 0], s: [ascended ? 0.28 : 0.22, 0.62, 0.58] },
    { g: PRIM.octa(), c: goldBright, p: [capeSide * 0.22, -0.62, 0.03], r: [0.04, -capeSide * 0.44, 0], s: [0.075, 0.13, 0.042] },
  ];
  hipDrape.add(buildMergedParts(drapeParts, 0.024, true, 0x300912, 0.05));
  capePivot.add(hipDrape);
  bodyGroup.add(capePivot);

  const capeWingL = ascended ? hipDrape : null;
  const capeWingR = ascended ? null : hipDrape;

  // 4) SCULPTED ORGANIC OBSIDIAN IMPERIAL HELMET (`PRIM.ico1()` rounded dome!) + GOLDEN LAUREL WREATH + CROWN SPIRE!
  const headParts = [
    // Smooth faceted rounded dark-obsidian paladin dome (EXACT A3/P1v3 chibi curvature — ZERO flat square cube!)
    { g: PRIM.ico1(), c: onyx, p: [0, 1.52, -0.02], s: [1.12, 1.04, 1.08] },
    { g: PRIM.cyl(8, 0.40, 0.52), c: onyxLight, p: [0, 1.84, -0.02], s: [0.88, 0.26, 0.86] },
    // Sleek champagne-gold bottom collar rim around neck & rear
    { g: PRIM.cyl(8, 0.54, 0.56), c: gold, p: [0, 1.19, -0.03], s: [0.99, 0.082, 0.95] },
    // Champagne-gold imperial rear headband wrapping cleanly around helmet + rear diamond crest!
    { g: PRIM.cyl(8, 0.56, 0.56), c: gold, p: [0, 1.63, -0.02], s: [1.06, 0.092, 1.03] },
    { g: PRIM.octa(), c: goldBright, p: [0, 1.63, -0.57], s: [0.19, 0.24, 0.10] },
    // Tall Sharp Central Imperial Forehead Crown Spire + central dorsal ridge + flanking crown peaks!
    { g: PRIM.cone(4), c: goldBright, p: [0, 2.06, 0.36], r: [0.12, Math.PI / 4, 0], s: [0.28, 0.56, 0.17] },
    { g: PRIM.box(), c: gold, p: [0, 1.92, -0.02], s: [0.12, 0.18, 0.54] },
    { g: PRIM.cone(4), c: gold, p: [-0.26, 1.88, 0.35], r: [0.10, 0, 0.34], s: [0.13, 0.26, 0.11] },
    { g: PRIM.cone(4), c: gold, p: [0.26, 1.88, 0.35], r: [0.10, 0, -0.34], s: [0.13, 0.26, 0.11] },
    // Razor-crisp champagne-gold V-peak brow diadem framing the recessed visor!
    { g: PRIM.box(), c: goldBright, p: [-0.22, 1.65, 0.47], r: [0, 0.18, -0.30], s: [0.43, 0.086, 0.12] },
    { g: PRIM.box(), c: goldBright, p: [0.22, 1.65, 0.47], r: [0, -0.18, 0.30], s: [0.43, 0.086, 0.12] },
    { g: PRIM.cone(4), c: goldBright, p: [0, 1.56, 0.52], r: [Math.PI, 0, 0], s: [0.19, 0.21, 0.11] },
    // Sleek Contoured Obsidian-and-Gold Cheek-Guards & Enclosed Chin Guard hugging the rounded dome!
    { g: PRIM.box(), c: onyx, p: [-0.37, 1.38, 0.39], r: [0, 0.30, 0], s: [0.16, 0.38, 0.18] },
    { g: PRIM.box(), c: gold, p: [-0.33, 1.38, 0.45], r: [0, 0.28, 0], s: [0.052, 0.36, 0.07] },
    { g: PRIM.box(), c: onyx, p: [0.37, 1.38, 0.39], r: [0, -0.30, 0], s: [0.16, 0.38, 0.18] },
    { g: PRIM.box(), c: gold, p: [0.33, 1.38, 0.45], r: [0, -0.28, 0], s: [0.052, 0.36, 0.07] },
    { g: PRIM.cyl(8, 0.44, 0.40), c: onyxDark, p: [0, 1.21, 0.35], s: [0.54, 0.14, 0.26] },
    { g: PRIM.box(), c: gold, p: [0, 1.16, 0.43], s: [0.34, 0.042, 0.12] },
    // Sculpted Round Champagne-Gold Ear Medallions
    { g: PRIM.cyl(8, 0.5, 0.5), c: gold, p: [-0.56, 1.43, 0.05], r: [0, 0, Math.PI / 2], s: [0.23, 0.095, 0.23] },
    { g: PRIM.cyl(8, 0.5, 0.5), c: onyxDark, p: [-0.60, 1.43, 0.05], r: [0, 0, Math.PI / 2], s: [0.12, 0.05, 0.12] },
    { g: PRIM.cyl(8, 0.5, 0.5), c: gold, p: [0.56, 1.43, 0.05], r: [0, 0, Math.PI / 2], s: [0.23, 0.095, 0.23] },
    { g: PRIM.cyl(8, 0.5, 0.5), c: onyxDark, p: [0.60, 1.43, 0.05], r: [0, 0, Math.PI / 2], s: [0.12, 0.05, 0.12] },
  ];

  // Iconic Imperial Golden Laurel Wreath curving proudly upward along BOTH temples (6 sculpted leaves per side!)
  const laurelScale = ascended ? 1.14 : 1.00;
  for (const s of [-1, 1]) {
    headParts.push(
      { g: featherGeo, c: goldBright, p: [s * 0.48, 1.72, 0.26], r: [0.16, s * 0.24, -s * 0.22], s: [0.40 * laurelScale, 0.36 * laurelScale, 0.55] },
      { g: featherGeo, c: gold, p: [s * 0.56, 1.64, 0.18], r: [0.10, s * 0.20, -s * 0.32], s: [0.44 * laurelScale, 0.40 * laurelScale, 0.58] },
      { g: featherGeo, c: goldBright, p: [s * 0.60, 1.56, 0.06], r: [-0.04, s * 0.06, -s * 0.44], s: [0.44 * laurelScale, 0.42 * laurelScale, 0.58] },
      { g: featherGeo, c: gold, p: [s * 0.59, 1.50, -0.06], r: [-0.18, -s * 0.10, -s * 0.56], s: [0.42 * laurelScale, 0.38 * laurelScale, 0.56] },
      { g: featherGeo, c: goldBright, p: [s * 0.55, 1.46, -0.18], r: [-0.32, -s * 0.24, -s * 0.68], s: [0.38 * laurelScale, 0.34 * laurelScale, 0.52] },
      { g: featherGeo, c: goldDeep, p: [s * 0.48, 1.44, -0.28], r: [-0.44, -s * 0.36, -s * 0.80], s: [0.34 * laurelScale, 0.28 * laurelScale, 0.48] }
    );
  }

  const headMesh = buildMergedParts(headParts, 0.044, true, 0x1d1524, 0.05);
  bodyGroup.add(headMesh);

  // 5) Recessed Jet-Black Imperial Visor + Blazing Warm Amber-Coral Glowing Eyes!
  const visorGroup = new THREE.Group();
  visorGroup.position.set(0, 1.42, 0.41);
  const visorBox = buildMergedParts(
    [{ g: PRIM.box(), c: 0x0f0a15, s: [0.60, 0.32, 0.19] }],
    0.028,
    false
  );
  visorGroup.add(visorBox);
  const eyeOuterGeo = cachedGeometry('p3_visor_eye_outer', () => new THREE.BoxGeometry(0.145, 0.195, 0.052));
  const eyeCoreGeo = cachedGeometry('p3_visor_eye_core', () => new THREE.BoxGeometry(0.085, 0.130, 0.058));
  const eyeOuterMat = new THREE.MeshBasicMaterial({ color: 0xff6238 });
  const eyeCoreMat = new THREE.MeshBasicMaterial({ color: 0xffebd2 });
  for (const s of [-1, 1]) {
    const eo = new THREE.Mesh(eyeOuterGeo, eyeOuterMat);
    eo.position.set(s * 0.16, 0.015, 0.112);
    const ec = new THREE.Mesh(eyeCoreGeo, eyeCoreMat);
    ec.position.set(s * 0.16, 0.015, 0.116);
    eo.userData.noFlash = true;
    ec.userData.noFlash = true;
    visorGroup.add(eo, ec);
  }
  bodyGroup.add(visorGroup);

  // 6) Bold Comic-Outlined Faceted Imperial Ruby Gemstones (Ascended: Crown, Chest, Belt, Shoulders & Gauntlets!)
  if (ascended) {
    const gemGroup = new THREE.Group();
    const rubyMat = new THREE.MeshBasicMaterial({ color: ruby });
    const hotMat = new THREE.MeshBasicMaterial({ color: rubyCore });
    const addRubyGem = (x, y, z, sx, sy, sz) => {
      const gem = addOutline(new THREE.Mesh(PRIM.octa(), rubyMat), 0.017, INK_HEX);
      gem.position.set(x, y, z);
      gem.scale.set(sx, sy, sz);
      const core = new THREE.Mesh(PRIM.octa(), hotMat);
      core.position.set(x, y + sy * 0.14, z + sz * 0.42);
      core.scale.set(sx * 0.46, sy * 0.46, sz * 0.44);
      gemGroup.add(gem, core);
    };
    // Forehead crown ruby, winged chest ruby, belt ruby, shoulder clasp rubies & gauntlet rubies!
    addRubyGem(0, 1.90, 0.47, 0.125, 0.185, 0.08);
    addRubyGem(0, 0.89, 0.39, 0.125, 0.175, 0.08);
    addRubyGem(0, 0.58, 0.39, 0.108, 0.138, 0.076);
    addRubyGem(-0.46, 1.06, 0.25, 0.088, 0.105, 0.075);
    addRubyGem(0.46, 1.06, 0.25, 0.088, 0.105, 0.075);
    addRubyGem(-0.67, 0.58, 0.16, 0.086, 0.120, 0.072);
    addRubyGem(0.67, 0.58, 0.16, 0.086, 0.120, 0.072);
    gemGroup.traverse((c) => {
      c.userData.noFlash = true;
    });
    bodyGroup.add(gemGroup);
  }

  // 7) Ascended Exclusives: Colossal Upright Imperial Eclipse Crown-Halo + 8 Individually Levitating Ruby-Gold Sword-Blades!
  let ascendedHalo = null;
  let fairyWingL = null;
  let fairyWingR = null;
  if (ascended) {
    fairyWingL = makeImperialFloatingBladesWing(-1, p);
    fairyWingL.position.set(-0.24, 1.06, -0.30);
    fairyWingR = makeImperialFloatingBladesWing(1, p);
    fairyWingR.position.set(0.24, 1.06, -0.30);
    bodyGroup.add(fairyWingL, fairyWingR);

    ascendedHalo = makeImperialCrownHalo(p);
    ascendedHalo.position.set(0, 1.66, -0.36);
    bodyGroup.add(ascendedHalo);
  }

  // 8) Bespoke "Furia del Trono Imperial" 3D Battle Aura (Supercharged Imperial Throne Mandala + 8 Crimson-Gold Spires!)
  const dualFuryAura = new THREE.Group();
  dualFuryAura.visible = false;
  dualFuryAura.userData.noFlash = true;

  const ringGround = new THREE.Mesh(
    cachedGeometry('p3_fury_mandala_plane', () => new THREE.PlaneGeometry(3.55, 3.55)),
    new THREE.MeshBasicMaterial({
      map: getImperialMandalaTexture(true),
      transparent: true,
      opacity: ascended ? 0.98 : 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ringGround.rotation.x = -Math.PI / 2;
  ringGround.position.y = 0.090;

  const ringInner = new THREE.Mesh(
    cachedGeometry('p3_fury_ring_inner', () => new THREE.RingGeometry(0.66, 0.96, 20)),
    new THREE.MeshBasicMaterial({
      color: ruby,
      transparent: true,
      opacity: ascended ? 0.64 : 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ringInner.rotation.x = -Math.PI / 2;
  ringInner.position.y = 0.100;

  const auraShell = new THREE.Mesh(
    cachedGeometry('p3_fury_veil', () => new THREE.CylinderGeometry(1.20, 0.90, 2.15, 10, 1, true)),
    new THREE.MeshBasicMaterial({
      color: ruby,
      transparent: true,
      opacity: ascended ? 0.22 : 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  auraShell.position.y = 1.06;

  const orbitRingA = new THREE.Mesh(
    cachedGeometry('p3_fury_orbit_a', () => new THREE.TorusGeometry(1.18, 0.052, 6, 24)),
    new THREE.MeshBasicMaterial({
      color: goldBright,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  );
  orbitRingA.position.y = 0.98;
  orbitRingA.rotation.x = Math.PI / 2.8;

  const orbitRingB = new THREE.Mesh(
    cachedGeometry('p3_fury_orbit_b', () => new THREE.TorusGeometry(1.30, 0.044, 6, 24)),
    new THREE.MeshBasicMaterial({
      color: ruby,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
  );
  orbitRingB.position.y = 1.08;
  orbitRingB.rotation.x = -Math.PI / 2.6;
  orbitRingB.rotation.y = Math.PI / 4;

  const shardGroup = new THREE.Group();
  shardGroup.position.y = 1.18;
  const shardGeo = cachedGeometry('p3_fury_shard', () => new THREE.OctahedronGeometry(0.16, 0));
  const shardMatA = new THREE.MeshBasicMaterial({
    color: goldBright,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const shardMatB = new THREE.MeshBasicMaterial({
    color: ruby,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const sh = new THREE.Mesh(shardGeo, i % 2 === 0 ? shardMatA : shardMatB);
    sh.position.set(Math.cos(ang) * 1.28, i % 2 === 0 ? 0.24 : -0.14, Math.sin(ang) * 1.28);
    sh.scale.set(0.75, 1.52, 0.75);
    shardGroup.add(sh);
  }

  const flares = [];
  const flareCount = ascended ? 8 : 6;
  const flareGeo = cachedGeometry('p3_fury_flare', () => new THREE.ConeGeometry(0.15, 0.98, 4));
  for (let i = 0; i < flareCount; i++) {
    const ang = (i / flareCount) * Math.PI * 2;
    const fm = new THREE.Mesh(
      flareGeo,
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? ruby : goldBright,
        transparent: true,
        opacity: ascended ? 0.70 : 0.50,
        depthWrite: false,
      })
    );
    const rad = ascended ? 1.10 : 0.96;
    fm.position.set(Math.cos(ang) * rad, 0.74, Math.sin(ang) * rad);
    fm.userData.baseAngle = ang;
    fm.userData.baseRad = rad;
    fm.userData.phase = i * 0.85;
    dualFuryAura.add(fm);
    flares.push(fm);
  }
  dualFuryAura.add(ringGround, ringInner, auraShell, orbitRingA, orbitRingB, shardGroup);
  dualFuryAura.userData = {
    noFlash: true,
    ascended,
    ringGround,
    ringInner,
    auraShell,
    orbitRingA,
    orbitRingB,
    shardGroup,
    flares,
  };
  dualFuryAura.traverse((c) => {
    c.userData.noFlash = true;
  });
  bodyGroup.add(dualFuryAura);

  // 9) Shared Paralysis Bolt Icon
  const paralysisIcon = new THREE.Group();
  paralysisIcon.position.set(0, 2.75, 0);
  paralysisIcon.visible = false;
  const boltParts = [
    { g: PRIM.box(), c: 0xff3855, p: [0.06, 0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
    { g: PRIM.box(), c: 0xffe8a3, p: [0.0, 0.0, 0], r: [0, 0, 0.36], s: [0.26, 0.13, 0.10] },
    { g: PRIM.box(), c: 0xff6b81, p: [-0.06, -0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
  ];
  const boltMesh = buildMergedParts(boltParts, 0.022, false, 0xff3855, 0.65);
  boltMesh.userData.noFlash = true;
  paralysisIcon.add(boltMesh);
  root.add(paralysisIcon);

  // 10) Weapon Pivots
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.56, 0.74, 0.15);
  bodyGroup.add(weaponPivot);

  const offhandWeaponPivot = new THREE.Group();
  offhandWeaponPivot.position.set(-0.56, 0.74, 0.15);
  offhandWeaponPivot.visible = false;
  const offGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.045, 6, 16),
    new THREE.MeshBasicMaterial({ color: ruby })
  );
  offGlowRing.position.set(0, 0, 0.12);
  offGlowRing.userData.noFlash = true;
  offhandWeaponPivot.add(offGlowRing);
  offhandWeaponPivot.userData.glowRing = offGlowRing;
  bodyGroup.add(offhandWeaponPivot);

  root.userData.skinId = skin.id;
  root.userData.ascendedVisual = Boolean(ascended);

  return {
    root,
    bodyGroup,
    weaponPivot,
    offhandWeaponPivot,
    leftLeg,
    rightLeg,
    auraRing,
    shadowBlob,
    footFlameCrown,
    ascendedHalo,
    runeOrbGroup: null,
    runeOrbGroup2: null,
    dualFuryAura,
    fairyWingL,
    fairyWingR,
    capePivot,
    capeLowerPivot,
    capeWingL,
    capeWingR,
    paralysisIcon,
    skinId: skin.id,
  };
}

/**
 * Builds Aurelius P3 Prestige Weapon ("Hoja-Riel del Eclipse Imperial" / `wskin_aurelius_eclipse_astral`):
 * - Crimson-wrapped onyx hilt + ruby-gold diamond pommel
 * - Angular champagne-gold winged crossguard housing a blazing scarlet-ruby crystal diamond
 * - Split Twin-Rail Faceted Onyx & Champagne-Gold Blade surrounding an open incandescent scarlet-orange
 *   railgun energy channel converging to a razor spear-point
 * - SIGNATURE PRESTIGE FEATURE: Floating rotating scarlet-gold accelerator ring (`userData.railRing`)
 *   orbiting diagonally around the rail-blade with 2 glowing orb nodes (2 counter-rotating rings on Lv.5!)
 */
function buildAureliusImperialRailBladeMesh(isEvolved = false) {
  const g = new THREE.Group();
  const sc = isEvolved ? 1.12 : 1.0;

  const onyx = 0x2d2938;
  const onyxDark = 0x191622;
  const gold = 0xeec86c;
  const goldBright = 0xffe8a3;
  const crimson = 0xa31f34;
  const ruby = 0xff3855;
  const rubyHot = 0xffe5b4;

  const parts = [
    // 1) Crimson-wrapped Onyx Grip + Golden Bands + Faceted Ruby-Gold Diamond Pommel
    { g: PRIM.cyl(6), c: crimson, p: [0, 0, -0.06], r: [Math.PI / 2, 0, 0], s: [0.15, 0.44, 0.15] },
    { g: PRIM.cyl(6), c: gold, p: [0, 0, -0.20], r: [Math.PI / 2, 0, 0], s: [0.18, 0.045, 0.18] },
    { g: PRIM.cyl(6), c: gold, p: [0, 0, 0.05], r: [Math.PI / 2, 0, 0], s: [0.18, 0.045, 0.18] },
    { g: PRIM.octa(), c: goldBright, p: [0, 0, -0.32], s: [0.22, 0.19, 0.24] },
    { g: PRIM.octa(), c: ruby, p: [0, 0, -0.36], s: [0.12, 0.12, 0.12] },

    // 2) Sweeping Angular Imperial Champagne-Gold Crossguard + Central Ruby Bezel
    { g: PRIM.box(), c: gold, p: [0, 0, 0.22], s: [0.74, 0.15, 0.16] },
    { g: PRIM.box(), c: onyxDark, p: [0, 0, 0.22], s: [0.46, 0.18, 0.13] },
    { g: PRIM.cone(4), c: goldBright, p: [-0.42, 0, 0.28], r: [Math.PI / 2, 0, 0.62], s: [0.14, 0.28, 0.11] },
    { g: PRIM.cone(4), c: goldBright, p: [0.42, 0, 0.28], r: [Math.PI / 2, 0, -0.62], s: [0.14, 0.28, 0.11] },
    { g: PRIM.octa(), c: goldBright, p: [0, 0, 0.26], s: [0.29, 0.21, 0.28] },

    // 3) Split Twin-Rail Faceted Onyx & Champagne-Gold Blade (distinct open glowing railgun slot down center!)
    // Left Onyx Rail + Outer Champagne-Gold Bevel Edge
    { g: PRIM.box(), c: onyx, p: [-0.145, 0, 0.86], s: [0.12, 0.13, 1.06] },
    { g: PRIM.box(), c: gold, p: [-0.215, 0, 0.88], s: [0.065, 0.10, 1.04] },
    // Right Onyx Rail + Outer Champagne-Gold Bevel Edge
    { g: PRIM.box(), c: onyx, p: [0.145, 0, 0.86], s: [0.12, 0.13, 1.06] },
    { g: PRIM.box(), c: gold, p: [0.215, 0, 0.88], s: [0.065, 0.10, 1.04] },
    // Converging Razor Imperial Spear-Point Tip (faceted onyx core + blazing champagne-gold edges!)
    { g: PRIM.cone(4), c: goldBright, p: [-0.12, 0, 1.54], r: [Math.PI / 2, Math.PI / 4, -0.18], s: [0.16, 0.42, 0.11] },
    { g: PRIM.cone(4), c: goldBright, p: [0.12, 0, 1.54], r: [Math.PI / 2, Math.PI / 4, 0.18], s: [0.16, 0.42, 0.11] },
    { g: PRIM.cone(4), c: onyxDark, p: [0, 0, 1.48], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.20, 0.34, 0.10] },
  ];

  // Angular golden rail-clamp fins near blade root (extra imperial wing-fins on Lv.5!)
  parts.push(
    { g: PRIM.box(), c: goldBright, p: [-0.24, 0, 0.48], r: [0, 0.25, 0], s: [0.10, 0.12, 0.22] },
    { g: PRIM.box(), c: goldBright, p: [0.24, 0, 0.48], r: [0, -0.25, 0], s: [0.10, 0.12, 0.22] }
  );
  if (isEvolved) {
    parts.push(
      { g: PRIM.cone(4), c: goldBright, p: [-0.29, 0.02, 1.18], r: [Math.PI / 2, 0, 0.36], s: [0.10, 0.34, 0.09] },
      { g: PRIM.cone(4), c: goldBright, p: [0.29, 0.02, 1.18], r: [Math.PI / 2, 0, -0.36], s: [0.10, 0.34, 0.09] }
    );
  }

  const bodyMesh = buildMergedParts(parts, 0.036, true, 0x201324, isEvolved ? 0.10 : 0.05);
  bodyMesh.scale.setScalar(sc);
  g.add(bodyMesh);

  // 4) Self-Illuminated Scarlet-Ruby Core Gem + Open Incandescent Railgun Energy Channel + Floating Accelerator Ring!
  const glowGroup = new THREE.Group();
  glowGroup.scale.setScalar(sc);

  // Blazing crossguard ruby diamond
  const guardGem = new THREE.Mesh(
    cachedGeometry('p3_wpn_guard_gem', () => new THREE.OctahedronGeometry(0.115, 0)),
    new THREE.MeshBasicMaterial({ color: ruby })
  );
  guardGem.position.set(0, 0, 0.26);
  guardGem.scale.set(0.95, 1.32, 1.15);

  const guardGemCore = new THREE.Mesh(
    cachedGeometry('p3_wpn_guard_gem_core', () => new THREE.OctahedronGeometry(0.065, 0)),
    new THREE.MeshBasicMaterial({ color: rubyHot })
  );
  guardGemCore.position.set(0, 0, 0.27);
  guardGemCore.scale.set(0.9, 1.45, 1.0);

  // Incandescent Scarlet-Orange Railgun Energy Core beaming down the open split channel!
  const plasmaOuter = new THREE.Mesh(
    cachedGeometry('p3_wpn_rail_outer', () => new THREE.BoxGeometry(0.11, 0.14, 1.04)),
    new THREE.MeshBasicMaterial({ color: ruby })
  );
  plasmaOuter.position.set(0, 0, 0.90);

  const plasmaCore = new THREE.Mesh(
    cachedGeometry('p3_wpn_rail_core', () => new THREE.BoxGeometry(0.052, 0.165, 0.98)),
    new THREE.MeshBasicMaterial({ color: rubyHot })
  );
  plasmaCore.position.set(0, 0, 0.92);

  // Glowing Spear-Tip Emitter Prism
  const muzzleCore = new THREE.Mesh(
    cachedGeometry('p3_wpn_tip_core', () => new THREE.OctahedronGeometry(0.095, 0)),
    new THREE.MeshBasicMaterial({ color: rubyHot })
  );
  muzzleCore.position.set(0, 0, 1.48);

  // SIGNATURE PRESTIGE FLOATING ACCELERATOR RING orbiting diagonally around the rail-blade!
  const railRingStage = new THREE.Group();
  railRingStage.position.set(0, 0, 0.94);
  railRingStage.rotation.set(0.32, 0.42, 0);

  const railRing = new THREE.Group();
  const ringTorus = new THREE.Mesh(
    cachedGeometry('p3_wpn_accel_ring', () => new THREE.TorusGeometry(0.38, 0.026, 6, 22)),
    new THREE.MeshBasicMaterial({ color: goldBright })
  );
  const ringGlow = new THREE.Mesh(
    cachedGeometry('p3_wpn_accel_ring_glow', () => new THREE.TorusGeometry(0.41, 0.020, 6, 22)),
    new THREE.MeshBasicMaterial({
      color: ruby,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const orbGeo = cachedGeometry('p3_wpn_accel_orb', () => new THREE.OctahedronGeometry(0.055, 0));
  const orbA = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: rubyHot }));
  orbA.position.set(0.38, 0, 0);
  const orbB = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: ruby }));
  orbB.position.set(-0.38, 0, 0);
  railRing.add(ringTorus, ringGlow, orbA, orbB);
  railRingStage.add(railRing);

  // Lv.5 Evolved bonus SECOND counter-rotating golden accelerator ring near the muzzle!
  let railRing2 = null;
  if (isEvolved) {
    const stage2 = new THREE.Group();
    stage2.position.set(0, 0, 1.24);
    stage2.rotation.set(-0.26, -0.36, 0);
    railRing2 = new THREE.Group();
    const ring2Torus = new THREE.Mesh(
      cachedGeometry('p3_wpn_accel_ring2', () => new THREE.TorusGeometry(0.30, 0.020, 6, 20)),
      new THREE.MeshBasicMaterial({ color: 0xffc875 })
    );
    const orbC = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: goldBright }));
    orbC.position.set(0, 0.30, 0);
    railRing2.add(ring2Torus, orbC);
    stage2.add(railRing2);
    glowGroup.add(stage2);
  }

  glowGroup.add(guardGem, guardGemCore, plasmaOuter, plasmaCore, muzzleCore, railRingStage);
  glowGroup.traverse((c) => {
    c.userData.noFlash = true;
  });
  g.add(glowGroup);
  g.userData.muzzleCore = muzzleCore;
  g.userData.plasmaCore = plasmaCore;
  g.userData.railRing = railRing;
  g.userData.railRing2 = railRing2;
  return g;
}

// =================================================================================================
// BESPOKE 3D BUILDER: AURELIUS PASS LV. 30 PRESTIGE — PROPUESTA P1 ("Soberano de Porcelana y Rubí")
// =================================================================================================

/**
 * Compact 3-feather porcelain-white & warm-gold shoulder wings for P1 Base Form
 * (matches top-right "BASE FORM - TURNAROUND" front & back views!).
 */
function makePorcelainBaseShoulderWing(side, p) {
  const pivot = new THREE.Group();
  const s = side;
  const parts = [
    // Golden shoulder scroll mount (matches Base Front & Back turnaround!)
    { g: PRIM.cyl(8), c: p.gold, p: [s * 0.10, 0.04, -0.02], r: [Math.PI / 2, 0, 0], s: [0.17, 0.10, 0.17] },
    { g: PRIM.octa(), c: p.goldBright, p: [s * 0.13, 0.05, 0.03], s: [0.09, 0.09, 0.08] },
    // 3 sculpted overlapping porcelain-white angled feathers with golden roots
    { g: PRIM.box(), c: p.porcelain, p: [s * 0.36, 0.25, -0.05], r: [0.05, -s * 0.16, s * 0.56], s: [0.46, 0.13, 0.055] },
    { g: PRIM.cone(4), c: p.porcelainBright, p: [s * 0.58, 0.38, -0.06], r: [0, 0, -s * 1.00], s: [0.10, 0.26, 0.05] },
    { g: PRIM.box(), c: p.gold, p: [s * 0.22, 0.15, -0.03], r: [0.05, -s * 0.16, s * 0.56], s: [0.18, 0.09, 0.068] },
    { g: PRIM.box(), c: p.porcelain, p: [s * 0.36, 0.09, -0.05], r: [0.04, -s * 0.14, s * 0.22], s: [0.42, 0.115, 0.052] },
    { g: PRIM.cone(4), c: p.porcelainBright, p: [s * 0.56, 0.14, -0.06], r: [0, 0, -s * 1.36], s: [0.088, 0.22, 0.048] },
    { g: PRIM.box(), c: p.porcelainShade, p: [s * 0.30, -0.06, -0.04], r: [0.02, -s * 0.12, -s * 0.12], s: [0.32, 0.098, 0.048] },
    { g: PRIM.cone(4), c: p.porcelain, p: [s * 0.46, -0.08, -0.05], r: [0, 0, -s * 1.70], s: [0.075, 0.18, 0.045] },
  ];
  const m = buildMergedParts(parts, 0.026, false, 0x1e2433, 0.05);
  pivot.add(m);
  pivot.userData.isCrystalWing = true;
  pivot.traverse((c) => {
    c.userData.noFlash = true;
  });
  return pivot;
}

/**
 * Ascended P1 Lush Molten-Ruby Crystalline Seraph Wings (5 broad overlapping ruby-crystal blades per side = 10 total!)
 * Anchored directly on a sculpted bent golden L-frame wing-arm with zero awkward gaps and true ruby-crimson-to-ivory facets!
 */
function makePorcelainRubyCrystalWing(side, p) {
  const pivot = new THREE.Group();
  const s = side;

  // 1) Sleek, compact bent golden shoulder wing-arm tucked cleanly behind the pauldron (matches P1 Hero Showcase!)
  const frameParts = [
    // Shoulder clasp socket hidden cleanly behind pauldron
    { g: PRIM.octa(), c: p.gold, p: [s * 0.04, 0.02, -0.06], s: [0.16, 0.16, 0.12] },
    // Short lower angled golden strut out to elbow
    { g: PRIM.box(), c: p.gold, p: [s * 0.18, 0.04, -0.09], r: [0.04, -s * 0.14, s * 0.24], s: [0.28, 0.095, 0.075] },
    // Elbow joint diamond
    { g: PRIM.octa(), c: p.goldBright, p: [s * 0.30, 0.11, -0.11], s: [0.12, 0.14, 0.09] },
    // Graceful upper golden wing-bone arching up & slightly out along inner edge of crystal feathers
    { g: PRIM.box(), c: p.gold, p: [s * 0.39, 0.30, -0.12], r: [0.04, -s * 0.14, s * 1.12], s: [0.40, 0.095, 0.075] },
    // Crisp small golden wing-hook finial (stops cleanly between upper feathers — never pokes awkwardly in front!)
    { g: PRIM.cone(4), c: p.goldBright, p: [s * 0.48, 0.50, -0.12], r: [0, 0, -s * 0.48], s: [0.078, 0.20, 0.068] },
  ];
  pivot.add(buildMergedParts(frameParts, 0.024, false, 0x4a2c0c, 0.08));

  // 2) 5 Sleek Faceted Translucent Ruby-Rose Crystal Feather Blades radiating directly behind the golden wing-arm!
  const featherSpecs = [
    { x: s * 0.84, y: 0.58, z: -0.16, rotZ: -s * 0.88, len: 1.56, wid: 0.30 }, // Towering upper ruby spear-crystal!
    { x: s * 0.94, y: 0.28, z: -0.17, rotZ: -s * 1.18, len: 1.48, wid: 0.29 }, // Upper-mid sweeping ruby crystal
    { x: s * 0.86, y: -0.02, z: -0.17, rotZ: -s * 1.48, len: 1.32, wid: 0.27 }, // Mid horizontal crystal blade
    { x: s * 0.72, y: -0.28, z: -0.16, rotZ: -s * 1.80, len: 1.06, wid: 0.23 }, // Lower-angled crystal blade
    { x: s * 0.54, y: -0.45, z: -0.15, rotZ: -s * 2.12, len: 0.80, wid: 0.19 }, // Bottom inner crystal plume
  ];

  // Rich luminous coral-rose edge + molten ruby-crimson body + deep ruby root + ivory specular ridge (1-to-1 P1!)
  const outerRubyMat = new THREE.MeshBasicMaterial({ color: 0xffb3bf });
  const midRubyMat = new THREE.MeshBasicMaterial({ color: 0xee3352 });
  const deepRubyMat = new THREE.MeshBasicMaterial({ color: 0xb81634 });
  const specMat = new THREE.MeshBasicMaterial({ color: 0xfff4f5 });
  const sparkMat = new THREE.MeshBasicMaterial({ color: p.goldBright });
  const crystalOverdriveMeshes = [];

  for (let i = 0; i < featherSpecs.length; i++) {
    const f = featherSpecs[i];
    const bladeGrp = new THREE.Group();
    bladeGrp.position.set(f.x, f.y, f.z);
    bladeGrp.rotation.set(0.05, -s * 0.16, f.rotZ);

    // Outer faceted coral-rose crystal edge + crisp dark outline
    const shell = addOutline(new THREE.Mesh(PRIM.octa(), outerRubyMat), 0.024, INK_HEX);
    shell.scale.set(f.wid, f.len * 0.54, 0.072);
    bladeGrp.add(shell);

    // Mid blazing ruby faceted body
    const heart = new THREE.Mesh(PRIM.octa(), midRubyMat);
    heart.position.set(0, -f.len * 0.03, 0.008);
    heart.scale.set(f.wid * 0.74, f.len * 0.45, 0.086);
    bladeGrp.add(heart);

    // Deep crimson ruby shadow root facet
    const rootGem = new THREE.Mesh(PRIM.octa(), deepRubyMat);
    rootGem.position.set(0, -f.len * 0.17, 0.014);
    rootGem.scale.set(f.wid * 0.52, f.len * 0.25, 0.092);
    bladeGrp.add(rootGem);

    // Crisp luminous white-ivory specular highlight along upper crystal edge
    const glint = new THREE.Mesh(PRIM.octa(), specMat);
    glint.position.set(-s * 0.025, f.len * 0.14, 0.018);
    glint.scale.set(f.wid * 0.26, f.len * 0.28, 0.096);
    bladeGrp.add(glint);

    // Fury-Only Sleek Molten Champagne-Gold & Radiant Ruby Crystal Sheen (tightly hugs each blade — 100% hidden in idle!)
    const ovMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xffe696 : 0xff6b8b,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ov = new THREE.Mesh(PRIM.octa(), ovMat);
    ov.userData.bx = f.wid * 0.90;
    ov.userData.by = f.len * 0.56;
    ov.userData.bz = 0.11;
    ov.userData.baseOpacity = 0.48;
    ov.scale.set(ov.userData.bx, ov.userData.by, ov.userData.bz);
    ov.visible = false;
    bladeGrp.add(ov);
    crystalOverdriveMeshes.push(ov);

    if (i < 3) {
      const mote = new THREE.Mesh(PRIM.octa(), sparkMat);
      mote.position.set(s * 0.05, f.len * 0.54, 0.03);
      mote.scale.set(0.038, 0.056, 0.038);
      bladeGrp.add(mote);
    }

    pivot.add(bladeGrp);
  }

  pivot.userData.isCrystalWing = true;
  pivot.userData.crystalOverdriveMeshes = crystalOverdriveMeshes;
  pivot.traverse((c) => {
    c.userData.noFlash = true;
  });
  return pivot;
}

/**
 * Ascended P1 Warm Coral-Gold 7-Spike Solar Halo (`fixedSpireBackHalo: true`):
 * Exact match to the wide luminous coral-gold double ring & 7 broad diamond spikes framing the crown in P1 —
 * PLUS full hidden Prestige Total Crimson-Gold Eclipse `eclipseCastFX` that erupts behind Sovereign Aurelius
 * whenever "Furia de la Corona Carmesí" is unleashed! (100% clean in idle: `idleAuraOpacity: 0.0`).
 */
function makePorcelainRubyCrownHalo(p) {
  const halo = new THREE.Group();

  // Outer warm coral-gold halo ring with crisp dark ink outline
  const outerRing = addOutline(
    new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.064, 7, 30),
      new THREE.MeshBasicMaterial({ color: 0xffd288 })
    ),
    0.026,
    INK_HEX
  );
  halo.add(outerRing);

  // Luminous warm coral-ruby outer rim glow
  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.036, 6, 30),
    new THREE.MeshBasicMaterial({ color: 0xff6b72, transparent: true, opacity: 0.62 })
  );
  halo.add(glowRing);

  // Inner counter-rotating luminous ivory-gold ring with 8 radiant diamond nodes
  const innerSpinRing = new THREE.Group();
  const innerTorus = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.032, 6, 26),
    new THREE.MeshBasicMaterial({ color: 0xff9a8a, transparent: true, opacity: 0.90 })
  );
  innerSpinRing.add(innerTorus);
  const nodeMat = new THREE.MeshBasicMaterial({ color: 0xfff0c4 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const node = new THREE.Mesh(PRIM.octa(), nodeMat);
    node.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.01);
    node.scale.set(0.045, 0.045, 0.035);
    innerSpinRing.add(node);
  }
  halo.add(innerSpinRing);

  // 7 Broad Diamond-Spire Sunburst Spikes fused around the upper 240° arc (tallest upright at 12 o'clock!)
  const spikeCount = 7;
  const startAng = Math.PI / 2 - (Math.PI * 2) / 3;
  const endAng = Math.PI / 2 + (Math.PI * 2) / 3;
  const spikeOuterMat = new THREE.MeshBasicMaterial({ color: 0xffcc78 });
  const spikeInnerMat = new THREE.MeshBasicMaterial({ color: 0xfff5e4 });
  const spikeGeo = new THREE.ConeGeometry(0.112, 0.42, 4);

  for (let i = 0; i < spikeCount; i++) {
    const t = i / (spikeCount - 1);
    const a = startAng + t * (endAng - startAng);
    const isTop = i === 3;
    const sp = addOutline(new THREE.Mesh(spikeGeo, spikeOuterMat), 0.024, INK_HEX);
    const lenSc = isTop ? 1.48 : i === 2 || i === 4 ? 1.12 : 0.98;
    const rad = 0.94 + (isTop ? 0.11 : 0.03);
    sp.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
    sp.rotation.z = a - Math.PI / 2;
    sp.scale.set(isTop ? 1.24 : 1.0, lenSc, 0.60);
    halo.add(sp);

    // Luminous ivory-gold inner diamond core streak on each spike
    const innerSp = new THREE.Mesh(spikeGeo, spikeInnerMat);
    innerSp.position.set(Math.cos(a) * (rad - 0.02), Math.sin(a) * (rad - 0.02), 0.03);
    innerSp.rotation.z = a - Math.PI / 2;
    innerSp.scale.set(isTop ? 0.56 : 0.46, lenSc * 0.74, 0.42);
    halo.add(innerSp);
  }

  for (const sx of [-1, 1]) {
    const spark = new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: p.goldBright }));
    spark.position.set(sx * 1.08, 0.72, 0.02);
    spark.scale.set(0.055, 0.095, 0.045);
    halo.add(spark);
  }

  // === PRESTIGE LV.30 FURY-ONLY TOTAL CRIMSON-GOLD ECLIPSE BACK-HALO OVERDRIVE (`eclipseCastFX`) ===
  // 100% invisible in idle (`idleAuraOpacity: 0.0`) -> blazes magnificently during "Furia de la Corona Carmesí"!

  // 1) Radiant Back-Halo Sovereign Seal Corona Disc
  const coronaAuraMat = new THREE.MeshBasicMaterial({
    map: getPorcelainRubyCrownSealTexture(),
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coronaAuraMesh = new THREE.Mesh(
    cachedGeometry('p1_cast_back_corona_plane', () => new THREE.PlaneGeometry(2.68, 2.68)),
    coronaAuraMat
  );
  coronaAuraMesh.position.z = -0.07;
  coronaAuraMesh.visible = false;
  halo.add(coronaAuraMesh);

  // 2) Total Crimson-Gold Eclipse Singularity Core (velvet-crimson void core + blazing champagne-gold diamond ring!)
  const eclipseSingularity = new THREE.Group();
  eclipseSingularity.position.z = -0.03;
  eclipseSingularity.visible = false;
  const singVoid = new THREE.Mesh(
    cachedGeometry('p1_cast_sing_void', () => new THREE.CircleGeometry(0.47, 26)),
    new THREE.MeshBasicMaterial({
      color: 0x24040e,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const eclipseDiamondMat = new THREE.MeshBasicMaterial({
    color: 0xffe89e,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const singGoldRing = new THREE.Mesh(
    cachedGeometry('p1_cast_sing_ring', () => new THREE.TorusGeometry(0.51, 0.062, 8, 28)),
    eclipseDiamondMat
  );
  const singRubyRing = new THREE.Mesh(
    cachedGeometry('p1_cast_sing_ruby', () => new THREE.TorusGeometry(0.60, 0.044, 8, 28)),
    new THREE.MeshBasicMaterial({
      color: 0xff385c,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const singFlare = new THREE.Mesh(
    cachedGeometry('p1_cast_sing_flare', () => new THREE.OctahedronGeometry(0.16, 0)),
    new THREE.MeshBasicMaterial({
      color: 0xfffaf0,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  singFlare.position.set(0.36, 0.36, 0.03);
  singFlare.scale.set(1.35, 1.35, 0.4);
  eclipseSingularity.add(singVoid, singGoldRing, singRubyRing, singFlare);
  halo.add(eclipseSingularity);

  // 3) 8 Spinning Imperial Champagne-Gold & Molten-Ruby Sunburst Prominence Rays bursting outward (high-contrast on bright marble!)
  const eclipseRays = new THREE.Group();
  eclipseRays.position.z = -0.05;
  eclipseRays.visible = false;
  const rayMatGold = new THREE.MeshBasicMaterial({
    color: 0xffd66b,
    transparent: true,
    opacity: 0.90,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rayMatViolet = new THREE.MeshBasicMaterial({
    color: 0xff2b55,
    transparent: true,
    opacity: 0.90,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const p1RayGeo = cachedGeometry('p1_cast_sunburst_ray', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.64);
    sh.lineTo(0.13, 1.24);
    sh.lineTo(0.0, 2.42);
    sh.lineTo(-0.13, 1.24);
    sh.closePath();
    return new THREE.ShapeGeometry(sh);
  });
  for (let i = 0; i < 8; i++) {
    const ray = new THREE.Mesh(p1RayGeo, i % 2 === 0 ? rayMatGold : rayMatViolet);
    ray.rotation.z = (i / 8) * Math.PI * 2;
    eclipseRays.add(ray);
  }
  halo.add(eclipseRays);

  // 4) 4 Orbiting 3D Porcelain-Gold Sovereign Lance-Tips + 4 Faceted Cut Ruby Octahedron Jewels circling the Halo!
  const orbitingCrescents = new THREE.Group();
  orbitingCrescents.visible = false;
  const orbPorcelainMat = new THREE.MeshBasicMaterial({ color: 0xfafbfd });
  const orbGoldMat = new THREE.MeshBasicMaterial({ color: 0xffe696 });
  const orbRubyMat = new THREE.MeshBasicMaterial({ color: 0xff2b55 });
  const miniLanceGeo = cachedGeometry('p1_cast_orbit_lance', () => new THREE.ConeGeometry(0.095, 0.44, 4));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    const lanceGrp = new THREE.Group();
    const blade = addOutline(new THREE.Mesh(miniLanceGeo, orbPorcelainMat), 0.014, INK_HEX);
    const guard = new THREE.Mesh(PRIM.box(), orbGoldMat);
    guard.position.y = -0.14;
    guard.scale.set(0.24, 0.055, 0.055);
    const gem = new THREE.Mesh(PRIM.octa(), orbRubyMat);
    gem.position.y = -0.05;
    gem.scale.set(0.055, 0.11, 0.055);
    lanceGrp.add(blade, guard, gem);
    lanceGrp.position.set(Math.cos(a) * 1.28, Math.sin(a) * 1.28, 0.05);
    lanceGrp.rotation.z = a - Math.PI / 2;
    orbitingCrescents.add(lanceGrp);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const cr = addOutline(new THREE.Mesh(PRIM.octa(), k % 2 === 0 ? orbRubyMat : orbGoldMat), 0.014, INK_HEX);
    cr.scale.set(0.11, 0.24, 0.09);
    cr.position.set(Math.cos(a) * 1.20, Math.sin(a) * 1.20, 0.05);
    cr.rotation.z = a - Math.PI / 2;
    orbitingCrescents.add(cr);
  }
  halo.add(orbitingCrescents);

  // 5) Expanding Vertical Crimson-Gold Sovereign Shockwave Ring pulsing off Aurelius's back!
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: 0xff4d6d,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const eclipseShockRing = new THREE.Mesh(
    cachedGeometry('p1_cast_back_shockring', () => new THREE.TorusGeometry(0.92, 0.078, 10, 34)),
    shockRingMat
  );
  eclipseShockRing.visible = false;
  halo.add(eclipseShockRing);

  halo.userData.fixedSpireBackHalo = true;
  halo.userData.innerSpinRing = innerSpinRing;
  halo.userData.baseY = 1.62;
  halo.userData.eclipseCastFX = {
    triggerOnDual: true,
    coronaAuraMesh,
    coronaAuraMat,
    idleAuraOpacity: 0.0,
    idleSideOpacity: 0.0,
    eclipseSingularity,
    eclipseDiamondMat,
    eclipseRays,
    rayMatGold,
    rayMatViolet,
    orbitingCrescents,
    eclipseShockRing,
    shockRingMat,
  };
  halo.traverse((c) => {
    c.userData.noFlash = true;
  });
  return halo;
}

/**
 * Ascended P1 Crimson Corona Mandala rotating gracefully under Sovereign Aurelius's boots!
 */
function makePorcelainRubyMandala() {
  const grp = new THREE.Group();
  const disc = new THREE.Mesh(
    cachedGeometry('p1_mandala_plane', () => new THREE.PlaneGeometry(2.68, 2.68)),
    new THREE.MeshBasicMaterial({
      map: getPorcelainRubyMandalaTexture(false),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.048;
  grp.add(disc);
  grp.userData.isMandala = true;
  grp.traverse((c) => {
    c.userData.noFlash = true;
  });
  return grp;
}

/**
 * Builds Aurelius Pass Lv. 30 Prestige — Propuesta P1 ("Soberano de Porcelana y Rubí")!
 * Sculpted with the same organic chibi-Olympian silhouette DNA as Concept A3 (rounded `PRIM.ico1()` ceramic dome,
 * tapered `PRIM.cyl(8)` breastplate & limbs, rounded pauldrons, `getPointedTabardGeo()` tabard) — ZERO boxy cubes!
 * Plus a TRUE articulated multi-panel crimson velvet cape (`capePivot` + `capeLowerPivot` + `capeWingL/R`)
 * that flows gracefully in the wind and billows dynamically during movement & combat!
 */
function buildAureliusPorcelainRubyModel(ascended, skin) {
  const p = skin.palette;
  const tabardGeo = getPointedTabardGeo();
  const capeGeo = getCapeDrapeGeo();
  const featherGeo = getFeatherBladeGeo();
  const root = new THREE.Group();

  // 1) Foot shadow ring + subtle porcelain-ruby aura ring
  const footMat = new THREE.MeshBasicMaterial({
    map: getFootRingTexture(ascended ? '#f7cf78' : '#ff4d6d', '#241118'),
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(
    cachedGeometry('god_foot_disc', () => new THREE.PlaneGeometry(1.56, 1.56)),
    footMat
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.035;
  shadowBlob.userData.noFlash = true;
  root.add(shadowBlob);

  const auraRing = new THREE.Mesh(
    cachedGeometry('god_aura_plane', () => new THREE.PlaneGeometry(2.40, 2.40)),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(ascended ? '#ffd782' : '#ff6b82'),
      transparent: true,
      opacity: ascended ? 0.56 : 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.04;
  auraRing.userData.noFlash = true;
  root.add(auraRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 2) Sculpted Contoured Burgundy-Thigh + Rounded Porcelain Greave Legs (with LARGE Ascended Knee Ruby Shields!)
  const makeLeg = (xOff) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.42, 0);
    const parts = [
      // Rounded contoured wine-burgundy armored thigh
      { g: PRIM.cyl(8, 0.46, 0.42), c: p.underSuit, p: [0, 0.02, 0], s: [0.34, 0.24, 0.34] },
      // Tapered pure-white porcelain shin greave
      { g: PRIM.cyl(8, 0.42, 0.48), c: p.porcelainBright, p: [0, -0.15, 0.02], s: [0.34, 0.22, 0.36] },
      // Golden diamond kneepad bezel
      { g: PRIM.octa(), c: p.gold, p: [0, -0.04, 0.19], s: [0.16, 0.19, 0.09] },
      // Chunky sculpted heroic porcelain boot + curved golden ankle cuff & toe cap (A3 silhouette!)
      { g: PRIM.cyl(8, 0.46, 0.52), c: p.porcelainShade, p: [0, -0.29, 0.05], s: [0.36, 0.16, 0.46] },
      { g: PRIM.cyl(8, 0.50, 0.50), c: p.gold, p: [0, -0.21, 0.03], s: [0.36, 0.05, 0.38] },
      { g: PRIM.ico1(), c: p.gold, p: [0, -0.30, 0.23], s: [0.24, 0.11, 0.16] },
    ];
    leg.add(buildMergedParts(parts, 0.032, true, 0x1e2433, 0.05));
    if (ascended) {
      const kGem = addOutline(
        new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: p.ruby })),
        0.018,
        INK_HEX
      );
      kGem.position.set(0, -0.04, 0.23);
      kGem.scale.set(0.11, 0.142, 0.074);
      kGem.userData.noFlash = true;
      const kCore = new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: p.rubyCore }));
      kCore.position.set(0, -0.02, 0.265);
      kCore.scale.set(0.048, 0.064, 0.038);
      kCore.userData.noFlash = true;
      leg.add(kGem, kCore);
    }
    return leg;
  };
  const leftLeg = makeLeg(-0.24);
  const rightLeg = makeLeg(0.24);
  bodyGroup.add(leftLeg, rightLeg);

  // 3) Organic Sculpted Tapered Porcelain Cuirass, Rounded Dome Pauldrons, Contoured Arms & Heraldic Crimson Tabard!
  const torsoParts = [
    // Tapered sculpted octagonal porcelain cuirass (A3 athletic silhouette — NOT a flat square block!)
    { g: PRIM.cyl(8, 0.56, 0.44), c: p.porcelainBright, p: [0, 0.88, 0.0], s: [0.96, 0.48, 0.66] },
    // Deep wine-burgundy contoured waist under-tunic
    { g: PRIM.cyl(8, 0.46, 0.42), c: p.underSuit, p: [0, 0.60, 0.0], s: [0.80, 0.24, 0.56] },
    // Sculpted ceramic collar mantle + slim golden neck ring
    { g: PRIM.cyl(8, 0.44, 0.50), c: p.porcelain, p: [0, 1.09, 0.02], s: [0.78, 0.13, 0.60] },
    { g: PRIM.cyl(8, 0.47, 0.49), c: p.gold, p: [0, 1.13, 0.03], s: [0.74, 0.055, 0.56] },
    // Delicate golden V-chevron sunburst trim framing the central chest ruby (pure white porcelain shines clearly!)
    { g: PRIM.box(), c: p.goldBright, p: [-0.20, 0.96, 0.31], r: [0, 0.12, -0.44], s: [0.28, 0.048, 0.055] },
    { g: PRIM.box(), c: p.goldBright, p: [0.20, 0.96, 0.31], r: [0, -0.12, 0.44], s: [0.28, 0.048, 0.055] },
    { g: PRIM.box(), c: p.gold, p: [-0.17, 0.78, 0.30], r: [0, 0.10, -0.34], s: [0.22, 0.042, 0.05] },
    { g: PRIM.box(), c: p.gold, p: [0.17, 0.78, 0.30], r: [0, -0.10, 0.34], s: [0.22, 0.042, 0.05] },
    { g: PRIM.octa(), c: p.goldBright, p: [0, 0.89, 0.34], s: [0.19, 0.22, 0.08] },

    // Contoured golden waist belt + diamond buckle + Extruded Pointed Crimson Heraldic Tabard (`tabardGeo`!)
    { g: PRIM.cyl(8, 0.48, 0.49), c: p.gold, p: [0, 0.58, 0.01], s: [0.86, 0.10, 0.62] },
    { g: PRIM.octa(), c: p.goldBright, p: [0, 0.58, 0.34], s: [0.20, 0.21, 0.09] },
    { g: tabardGeo, c: p.goldBright, p: [0, 0.35, 0.31], r: [-0.08, 0, 0], s: [0.44, 0.46, 0.46] },
    { g: tabardGeo, c: p.cape, p: [0, 0.36, 0.335], r: [-0.08, 0, 0], s: [0.35, 0.40, 0.50] },
    // Sculpted white porcelain angled hip tassets trimmed in gold
    { g: PRIM.box(), c: p.gold, p: [-0.36, 0.44, 0.15], r: [0.08, 0.28, -0.22], s: [0.28, 0.29, 0.12] },
    { g: PRIM.box(), c: p.porcelainBright, p: [-0.37, 0.45, 0.175], r: [0.08, 0.28, -0.22], s: [0.23, 0.24, 0.12] },
    { g: PRIM.box(), c: p.gold, p: [0.36, 0.44, 0.15], r: [0.08, -0.28, 0.22], s: [0.28, 0.29, 0.12] },
    { g: PRIM.box(), c: p.porcelainBright, p: [0.37, 0.45, 0.175], r: [0.08, -0.28, 0.22], s: [0.23, 0.24, 0.12] },

    // Organic Rounded-Dome Porcelain Pauldrons (`PRIM.ico1()` caps + curved gold lower rim — ZERO square blocks!)
    { g: PRIM.ico1(), c: p.porcelainBright, p: [-0.56, 1.00, 0.0], r: [0, 0, 0.24], s: [0.46, 0.34, 0.52] },
    { g: PRIM.cyl(8, 0.52, 0.56), c: p.gold, p: [-0.59, 0.88, 0.0], r: [0, 0, 0.24], s: [0.46, 0.072, 0.50] },
    { g: PRIM.ico1(), c: p.porcelainBright, p: [0.56, 1.00, 0.0], r: [0, 0, -0.24], s: [0.46, 0.34, 0.52] },
    { g: PRIM.cyl(8, 0.52, 0.56), c: p.gold, p: [0.59, 0.88, 0.0], r: [0, 0, -0.24], s: [0.46, 0.072, 0.50] },

    // Tapered Contoured Wine-Burgundy Upper Arms + Rounded Porcelain Gauntlets & Burgundy Fists!
    { g: PRIM.cyl(8, 0.44, 0.42), c: p.underSuit, p: [-0.54, 0.77, 0.04], r: [0.08, 0, 0.08], s: [0.28, 0.24, 0.28] },
    { g: PRIM.cyl(8, 0.46, 0.42), c: p.porcelainBright, p: [-0.55, 0.58, 0.09], r: [0.12, 0, 0.05], s: [0.30, 0.24, 0.30] },
    { g: PRIM.cyl(8, 0.50, 0.50), c: p.gold, p: [-0.55, 0.68, 0.08], r: [0.10, 0, 0.06], s: [0.32, 0.062, 0.32] },
    { g: PRIM.ico1(), c: p.underSuit, p: [-0.55, 0.44, 0.12], s: [0.22, 0.16, 0.22] },
    { g: PRIM.cyl(8, 0.44, 0.42), c: p.underSuit, p: [0.54, 0.77, 0.04], r: [0.08, 0, -0.08], s: [0.28, 0.24, 0.28] },
    { g: PRIM.cyl(8, 0.46, 0.42), c: p.porcelainBright, p: [0.55, 0.58, 0.09], r: [0.12, 0, -0.05], s: [0.30, 0.24, 0.30] },
    { g: PRIM.cyl(8, 0.50, 0.50), c: p.gold, p: [0.55, 0.68, 0.08], r: [0.10, 0, -0.06], s: [0.32, 0.062, 0.32] },
    { g: PRIM.ico1(), c: p.underSuit, p: [0.55, 0.44, 0.12], s: [0.22, 0.16, 0.22] },
  ];

  if (ascended) {
    // Sleek curved golden pauldron crest fins (A3-style feather blades!)
    torsoParts.push(
      { g: featherGeo, c: p.goldBright, p: [-0.64, 1.06, -0.02], r: [0, 0, 0.64], s: [0.54, 0.34, 0.72] },
      { g: featherGeo, c: p.goldBright, p: [0.64, 1.06, -0.02], r: [0, 0, -0.64], s: [0.54, 0.34, 0.72] }
    );
  }
  bodyGroup.add(buildMergedParts(torsoParts, 0.040, true, 0x1e2433, 0.05));

  // 3B) TRUE ARTICULATED FLOWING IMPERIAL CRIMSON VELVET CAPE (`capePivot` + `capeLowerPivot` + `capeWingL/R`)!
  // Pivots smoothly from shoulder mantle with delayed secondary lower-hem wave + billowing wind side drapes!
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.08, -0.26);
  capePivot.userData.baseRotX = 0.16;

  // Upper crimson velvet mantle + ornate sculpted golden filigree swirl embroidery
  const capeUpperParts = [
    { g: PRIM.cyl(8, 0.50, 0.54), c: p.capeDeep, p: [0, 0.02, -0.02], s: [0.76, 0.14, 0.24] },
    { g: capeGeo, c: p.cape, p: [0, -0.24, -0.08], r: [0.06, 0, 0], s: [0.88, 0.48, 0.78] },
    // Ornate golden filigree swirl embroidery on upper back!
    { g: PRIM.octa(), c: p.goldBright, p: [0, -0.18, -0.14], s: [0.10, 0.16, 0.055] },
    { g: PRIM.box(), c: p.gold, p: [-0.15, -0.13, -0.13], r: [0.06, 0, 0.52], s: [0.24, 0.048, 0.045] },
    { g: PRIM.box(), c: p.gold, p: [0.15, -0.13, -0.13], r: [0.06, 0, -0.52], s: [0.24, 0.048, 0.045] },
    { g: PRIM.box(), c: p.gold, p: [-0.11, -0.27, -0.14], r: [0.06, 0, -0.44], s: [0.19, 0.044, 0.045] },
    { g: PRIM.box(), c: p.gold, p: [0.11, -0.27, -0.14], r: [0.06, 0, 0.44], s: [0.19, 0.044, 0.045] },
  ];
  capePivot.add(buildMergedParts(capeUpperParts, 0.032, true, 0x300912, 0.05));

  // Secondary lower cape hem pivot (adds fluid lagging cloth-ripple undulation!)
  const capeLowerPivot = new THREE.Group();
  capeLowerPivot.position.set(0, -0.42, -0.11);
  capeLowerPivot.userData.baseRotX = 0.08;
  const capeLowerParts = [
    { g: capeGeo, c: p.cape, p: [0, -0.24, -0.02], r: [0.08, 0, 0], s: [ascended ? 1.24 : 1.04, 0.54, 0.80] },
    // Crisp sculpted golden lower hem trim
    { g: PRIM.box(), c: p.gold, p: [0, -0.48, -0.05], r: [0.08, 0, 0], s: [ascended ? 1.26 : 1.02, 0.068, 0.11] },
  ];
  if (ascended) {
    capeLowerParts.push(
      { g: PRIM.octa(), c: p.goldBright, p: [-0.26, -0.18, -0.08], s: [0.044, 0.044, 0.04] },
      { g: PRIM.octa(), c: p.goldBright, p: [0.24, -0.14, -0.08], s: [0.044, 0.044, 0.04] },
      { g: PRIM.octa(), c: p.goldBright, p: [0.02, -0.32, -0.09], s: [0.05, 0.05, 0.04] },
      { g: PRIM.octa(), c: p.goldBright, p: [-0.40, -0.34, -0.08], s: [0.042, 0.042, 0.04] },
      { g: PRIM.octa(), c: p.goldBright, p: [0.40, -0.32, -0.08], s: [0.042, 0.042, 0.04] }
    );
  }
  capeLowerPivot.add(buildMergedParts(capeLowerParts, 0.030, true, 0x300912, 0.05));
  capePivot.add(capeLowerPivot);

  // Articulated Left & Right Billowing Crimson Side Drapes (visible framing BOTH legs from Front & Back View!)
  const makeCapeWing = (side) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.30, -0.06, -0.02);
    wg.userData.baseRotZ = side * (ascended ? 0.30 : 0.22);
    wg.userData.baseRotX = 0.14;
    const wParts = [
      { g: capeGeo, c: p.cape, p: [side * 0.18, -0.40, 0.02], r: [0.04, -side * 0.42, 0], s: [ascended ? 0.58 : 0.44, 0.86, 0.72] },
      { g: capeGeo, c: p.capeDeep, p: [side * 0.26, -0.46, 0.08], r: [0.02, -side * 0.56, 0], s: [ascended ? 0.38 : 0.28, 0.68, 0.62] },
      { g: PRIM.box(), c: p.gold, p: [side * (ascended ? 0.40 : 0.31), -0.42, 0.04], r: [0.04, -side * 0.45, -side * 0.10], s: [0.058, 0.80, 0.085] },
    ];
    wg.add(buildMergedParts(wParts, 0.028, true, 0x300912, 0.05));
    return wg;
  };
  const capeWingL = makeCapeWing(-1);
  const capeWingR = makeCapeWing(1);
  capePivot.add(capeWingL, capeWingR);
  bodyGroup.add(capePivot);

  // 4) SCULPTED ORGANIC CHIBI-PALADIN DOME HELMET (A3 `PRIM.ico1()` rounded cranium!) + WIDE-SET CURVED LYRE HORNS!
  const headParts = [
    // Smooth faceted rounded pure-white ceramic paladin dome (EXACT A3 chibi shape — ZERO flat Minecraft cube!)
    { g: PRIM.ico1(), c: p.porcelainBright, p: [0, 1.52, -0.02], s: [1.12, 1.04, 1.08] },
    // Crisp luminous porcelain upper crown dome cap shining cleanly between the wide-set golden horns!
    { g: PRIM.cyl(8, 0.40, 0.52), c: p.porcelainBright, p: [0, 1.84, -0.02], s: [0.88, 0.26, 0.86] },
    // Sleek golden helmet bottom neck rim
    { g: PRIM.cyl(8, 0.54, 0.56), c: p.gold, p: [0, 1.19, -0.03], s: [0.98, 0.08, 0.94] },
    // Rounded porcelain cheek-guards framing the dark recessed visor opening
    { g: PRIM.box(), c: p.porcelainBright, p: [-0.39, 1.39, 0.40], r: [0, 0.24, 0], s: [0.17, 0.38, 0.19] },
    { g: PRIM.box(), c: p.porcelainBright, p: [0.39, 1.39, 0.40], r: [0, -0.24, 0], s: [0.17, 0.38, 0.19] },
    // Warm subtle peach-cream chin peeking cleanly beneath the dark visor
    { g: PRIM.box(), c: p.chin, p: [0, 1.22, 0.43], s: [0.48, 0.14, 0.18] },
    // Sculpted golden ear-guard medallions + rear golden band
    { g: PRIM.cyl(8, 0.5, 0.5), c: p.gold, p: [-0.56, 1.43, 0.04], r: [0, 0, Math.PI / 2], s: [0.22, 0.09, 0.22] },
    { g: PRIM.cyl(8, 0.5, 0.5), c: p.gold, p: [0.56, 1.43, 0.04], r: [0, 0, Math.PI / 2], s: [0.22, 0.09, 0.22] },
    { g: PRIM.cyl(8, 0.56, 0.56), c: p.gold, p: [0, 1.62, -0.02], s: [1.06, 0.085, 1.02] },
    // Razor-crisp golden V-chevron brow band right above the visor (leaves the curved white dome shining above!)
    { g: PRIM.box(), c: p.goldBright, p: [-0.22, 1.64, 0.47], r: [0, 0.18, -0.28], s: [0.42, 0.082, 0.12] },
    { g: PRIM.box(), c: p.goldBright, p: [0.22, 1.64, 0.47], r: [0, -0.18, 0.28], s: [0.42, 0.082, 0.12] },
  ];

  if (ascended) {
    // OPEN-DOME 5-PRONGED CURVED LYRE-HORN IMPERIAL CROWN framing the rounded white ceramic dome!
    headParts.push(
      // Sleek sculpted golden diamond crest bezel framing ONLY the HUGE central crimson ruby
      { g: PRIM.octa(), c: p.goldBright, p: [0, 1.82, 0.48], s: [0.22, 0.30, 0.12] },
      { g: PRIM.cone(4), c: p.goldBright, p: [0, 2.04, 0.46], s: [0.12, 0.22, 0.10] },
      // Left WIDE-SET curved golden lyre-horn sweeping cleanly out, then curving smoothly up & inward!
      { g: PRIM.box(), c: p.gold, p: [-0.36, 1.82, 0.36], r: [-0.04, 0.10, 0.34], s: [0.125, 0.32, 0.115] },
      { g: PRIM.box(), c: p.goldBright, p: [-0.41, 2.08, 0.32], r: [-0.04, 0.08, -0.10], s: [0.115, 0.30, 0.105] },
      { g: PRIM.cone(4), c: p.goldBright, p: [-0.33, 2.34, 0.29], r: [-0.04, 0.06, -0.36], s: [0.095, 0.30, 0.095] },
      // Right WIDE-SET curved golden lyre-horn (exact mirror!)
      { g: PRIM.box(), c: p.gold, p: [0.36, 1.82, 0.36], r: [-0.04, -0.10, -0.34], s: [0.125, 0.32, 0.115] },
      { g: PRIM.box(), c: p.goldBright, p: [0.41, 2.08, 0.32], r: [-0.04, -0.08, 0.10], s: [0.115, 0.30, 0.105] },
      { g: PRIM.cone(4), c: p.goldBright, p: [0.33, 2.34, 0.29], r: [-0.04, -0.06, 0.36], s: [0.095, 0.30, 0.095] },
      // Outer flanking temple crown points
      { g: PRIM.cone(4), c: p.gold, p: [-0.52, 1.80, 0.16], r: [0, 0, 0.58], s: [0.11, 0.28, 0.10] },
      { g: PRIM.cone(4), c: p.gold, p: [0.52, 1.80, 0.16], r: [0, 0, -0.58], s: [0.11, 0.28, 0.10] },
      // Rear golden tiara crest (visible in Rear View!)
      { g: PRIM.cone(4), c: p.gold, p: [0, 2.02, -0.34], r: [-0.18, 0, 0], s: [0.12, 0.28, 0.09] }
    );
  } else {
    // BASE FORM: Curved Sculpted Crimson Roman Plume Crest over the rounded porcelain dome!
    headParts.push(
      { g: PRIM.box(), c: p.gold, p: [0, 1.98, -0.02], s: [0.14, 0.10, 0.56] },
      { g: PRIM.box(), c: p.cape, p: [0, 2.14, -0.02], r: [0.08, 0, 0], s: [0.14, 0.26, 0.50] },
      { g: PRIM.box(), c: p.capeDeep, p: [0, 2.26, -0.06], r: [0.14, 0, 0], s: [0.12, 0.12, 0.40] },
      { g: PRIM.octa(), c: p.goldBright, p: [0, 1.78, 0.48], s: [0.17, 0.22, 0.10] }
    );
  }
  bodyGroup.add(buildMergedParts(headParts, 0.044, true, 0x1e2433, 0.05));

  // 5) Iconic Jet-Black Recessed Visor + Luminous Ivory-Gold Paladin Eyes + BOLD FACETED RUBY JEWELS!
  const visorGroup = new THREE.Group();
  visorGroup.position.set(0, 1.42, 0.43);
  const visorBox = buildMergedParts(
    [{ g: PRIM.box(), c: p.visorDark, s: [0.62, 0.32, 0.20] }],
    0.030,
    false
  );
  visorGroup.add(visorBox);
  const eyeGeo = cachedGeometry('p1_visor_eye', () => new THREE.BoxGeometry(0.13, 0.185, 0.055));
  const eyeMat = new THREE.MeshBasicMaterial({ color: p.eyeGlow });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(sx * 0.16, 0.015, 0.115);
    eye.userData.noFlash = true;
    visorGroup.add(eye);
  }
  bodyGroup.add(visorGroup);

  const glowGroup = new THREE.Group();
  const rubyMat = new THREE.MeshBasicMaterial({ color: p.ruby });
  const rubyCoreMat = new THREE.MeshBasicMaterial({ color: p.rubyCore });
  const addRubyGem = (x, y, z, sx, sy, sz) => {
    const gem = addOutline(new THREE.Mesh(PRIM.octa(), rubyMat), 0.017, INK_HEX);
    gem.position.set(x, y, z);
    gem.scale.set(sx, sy, sz);
    const core = new THREE.Mesh(PRIM.octa(), rubyCoreMat);
    core.position.set(x, y + sy * 0.14, z + sz * 0.42);
    core.scale.set(sx * 0.46, sy * 0.46, sz * 0.44);
    glowGroup.add(gem, core);
  };

  // HUGE Forehead/Crown Ruby, BOLD Chest Sunburst Ruby & BOLD Waist Belt Ruby!
  addRubyGem(0, ascended ? 1.82 : 1.77, 0.54, ascended ? 0.14 : 0.092, ascended ? 0.21 : 0.135, 0.085);
  addRubyGem(0, 0.89, 0.39, 0.13, 0.18, 0.08);
  addRubyGem(0, 0.58, 0.39, 0.115, 0.145, 0.078);

  if (ascended) {
    // BOLD Twin Collar Ruby Cabochons + LARGE Faceted Gauntlet Ruby Plates!
    addRubyGem(-0.34, 1.09, 0.28, 0.092, 0.102, 0.084);
    addRubyGem(0.34, 1.09, 0.28, 0.092, 0.102, 0.084);
    addRubyGem(-0.68, 0.58, 0.16, 0.102, 0.142, 0.08);
    addRubyGem(0.68, 0.58, 0.16, 0.102, 0.142, 0.08);
  }
  glowGroup.traverse((c) => {
    c.userData.noFlash = true;
  });
  bodyGroup.add(glowGroup);

  // 6) Weapon Pivots (Primary + Furia de la Corona Carmesí Offhand)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.56, 0.74, 0.15);
  bodyGroup.add(weaponPivot);

  const offhandWeaponPivot = new THREE.Group();
  offhandWeaponPivot.position.set(-0.56, 0.74, 0.15);
  offhandWeaponPivot.visible = false;
  const offGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.045, 6, 16),
    new THREE.MeshBasicMaterial({ color: p.rubyBright })
  );
  offGlowRing.position.set(0, 0, 0.12);
  offGlowRing.userData.noFlash = true;
  offhandWeaponPivot.add(offGlowRing);
  offhandWeaponPivot.userData.glowRing = offGlowRing;
  bodyGroup.add(offhandWeaponPivot);

  // 7) Wings (Base: Compact 3-Feather Porcelain Wings | Ascended: 10 Lush Molten-Ruby Crystal Seraph Wings!)
  const fairyWingL = ascended
    ? makePorcelainRubyCrystalWing(-1, p)
    : makePorcelainBaseShoulderWing(-1, p);
  const fairyWingR = ascended
    ? makePorcelainRubyCrystalWing(1, p)
    : makePorcelainBaseShoulderWing(1, p);
  const wingBaseY = ascended ? 1.05 : 1.06;
  fairyWingL.position.set(-0.40, wingBaseY, -0.24);
  fairyWingR.position.set(0.40, wingBaseY, -0.24);
  fairyWingL.userData.baseY = wingBaseY;
  fairyWingR.userData.baseY = wingBaseY;
  bodyGroup.add(fairyWingL, fairyWingR);

  // 8) Ascended Warm Coral-Gold 7-Spike Solar Halo + Crimson Corona Ground Mandala!
  let ascendedHalo = null;
  let footFlameCrown = null;
  if (ascended) {
    ascendedHalo = makePorcelainRubyCrownHalo(p);
    ascendedHalo.position.set(0, 1.62, -0.34);
    bodyGroup.add(ascendedHalo);

    footFlameCrown = makePorcelainRubyMandala();
    root.add(footFlameCrown);
  }

  // 9) Bespoke Prestige Lv.30 "Furia de la Corona Carmesí" Sovereign Overdrive Aura (`dualFuryAura`) — THE CROWN JEWEL!
  // Giant 512x512 Sovereign Crown Seal + dual counter-rotating feathered Crimson-Gold-Porcelain cyclone veils +
  // 4 levitating orbiting 3D Imperial Sword-Lances + twin gilded crown tori + 8 ruby-gold prisms + 12 flame spires!
  const dualFuryAura = new THREE.Group();
  dualFuryAura.visible = false;

  const p1SealSize = ascended ? 4.45 : 3.60;
  const ringGround = new THREE.Mesh(
    cachedGeometry(ascended ? 'p1_fury_sovereign_seal_asc' : 'p1_fury_sovereign_seal_base', () => new THREE.PlaneGeometry(p1SealSize, p1SealSize)),
    new THREE.MeshBasicMaterial({
      map: getPorcelainRubyCrownSealTexture(),
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ringGround.rotation.x = -Math.PI / 2;
  ringGround.position.y = 0.068;
  dualFuryAura.add(ringGround);

  const ringInner = new THREE.Mesh(
    cachedGeometry('p1_fury_ring_inner_v2', () => new THREE.RingGeometry(1.12, 1.38, 32)),
    new THREE.MeshBasicMaterial({
      color: p.goldBright,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ringInner.rotation.x = -Math.PI / 2;
  ringInner.position.y = 0.080;
  dualFuryAura.add(ringInner);

  // Dual counter-rotating feathered Imperial Crimson-Gold-Porcelain Cyclone Veils (0% alpha top & bottom — wide framing so P1 armor stays razor-sharp!)
  const auraShell = new THREE.Mesh(
    cachedGeometry('p1_fury_vortex_outer_v3', () => new THREE.CylinderGeometry(1.88, 1.36, 2.55, 24, 1, true)),
    new THREE.MeshBasicMaterial({
      map: getPorcelainRubyVortexTexture(),
      transparent: true,
      opacity: ascended ? 0.50 : 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  auraShell.position.y = 1.28;
  dualFuryAura.add(auraShell);

  const auraShellInner = new THREE.Mesh(
    cachedGeometry('p1_fury_vortex_inner_v3', () => new THREE.CylinderGeometry(1.38, 0.96, 2.75, 18, 1, true)),
    new THREE.MeshBasicMaterial({
      map: getPorcelainRubyVortexTexture(),
      color: 0xfff0cc,
      transparent: true,
      opacity: ascended ? 0.28 : 0.20,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  auraShellInner.position.y = 1.38;
  auraShellInner.rotation.y = Math.PI * 0.5;
  dualFuryAura.add(auraShellInner);

  const orbitRingA = new THREE.Mesh(
    cachedGeometry('p1_fury_orbit_ring_a_v2', () => new THREE.TorusGeometry(1.52, 0.058, 8, 32)),
    new THREE.MeshBasicMaterial({ color: p.goldBright, transparent: true, opacity: 0.95, depthWrite: false })
  );
  orbitRingA.position.y = 1.10;
  orbitRingA.rotation.x = 1.16;
  dualFuryAura.add(orbitRingA);

  const orbitRingB = new THREE.Mesh(
    cachedGeometry('p1_fury_orbit_ring_b_v2', () => new THREE.TorusGeometry(1.38, 0.050, 8, 30)),
    new THREE.MeshBasicMaterial({ color: 0xff385c, transparent: true, opacity: 0.92, depthWrite: false })
  );
  orbitRingB.position.y = 1.24;
  orbitRingB.rotation.x = -1.10;
  dualFuryAura.add(orbitRingB);

  // SIGNATURE PRESTIGE ARSENAL: 4 Levitating Orbiting 3D Miniature Crimson-Corona Sovereign Sword-Lances!
  const orbitSwordsGroup = new THREE.Group();
  orbitSwordsGroup.position.y = 1.26;
  const swCount = ascended ? 4 : 2;
  const swPorcelainMat = new THREE.MeshBasicMaterial({ color: 0xfafbfd });
  const swRubyMat = new THREE.MeshBasicMaterial({ color: 0xff2b55 });
  const swGoldMat = new THREE.MeshBasicMaterial({ color: 0xffe696 });
  const swCrimsonMat = new THREE.MeshBasicMaterial({ color: 0x7a1228 });
  const swTipGeo = cachedGeometry('p1_orbit_sword_tip', () => new THREE.ConeGeometry(0.11, 0.52, 4));
  const swBladeGeo = cachedGeometry('p1_orbit_sword_blade', () => new THREE.BoxGeometry(0.16, 0.58, 0.048));
  const swCoreGeo = cachedGeometry('p1_orbit_sword_core', () => new THREE.BoxGeometry(0.085, 0.62, 0.062));
  const orbitSwords = [];
  for (let i = 0; i < swCount; i++) {
    const a = (i / swCount) * Math.PI * 2 + Math.PI / 4;
    const sw = new THREE.Group();
    const bladeOuter = addOutline(new THREE.Mesh(swBladeGeo, swPorcelainMat), 0.014, INK_HEX);
    bladeOuter.position.y = 0.24;
    const bladeTip = addOutline(new THREE.Mesh(swTipGeo, swPorcelainMat), 0.014, INK_HEX);
    bladeTip.position.y = 0.78;
    bladeTip.rotation.y = Math.PI / 4;
    const rubyHeart = new THREE.Mesh(swCoreGeo, swRubyMat);
    rubyHeart.position.y = 0.30;
    const crossGuard = addOutline(new THREE.Mesh(PRIM.box(), swGoldMat), 0.014, INK_HEX);
    crossGuard.position.y = -0.06;
    crossGuard.scale.set(0.42, 0.085, 0.085);
    const guardWingL = new THREE.Mesh(PRIM.cone(4), swGoldMat);
    guardWingL.position.set(-0.24, 0.0, 0);
    guardWingL.rotation.z = 0.75;
    guardWingL.scale.set(0.055, 0.16, 0.055);
    const guardWingR = new THREE.Mesh(PRIM.cone(4), swGoldMat);
    guardWingR.position.set(0.24, 0.0, 0);
    guardWingR.rotation.z = -0.75;
    guardWingR.scale.set(0.055, 0.16, 0.055);
    const guardGem = new THREE.Mesh(PRIM.octa(), swRubyMat);
    guardGem.position.set(0, -0.06, 0.05);
    guardGem.scale.set(0.075, 0.11, 0.05);
    const hilt = new THREE.Mesh(PRIM.cyl(6), swCrimsonMat);
    hilt.position.y = -0.22;
    hilt.scale.set(0.055, 0.24, 0.055);
    const pommel = new THREE.Mesh(PRIM.octa(), swGoldMat);
    pommel.position.y = -0.35;
    pommel.scale.set(0.085, 0.085, 0.085);
    sw.add(bladeOuter, bladeTip, rubyHeart, crossGuard, guardWingL, guardWingR, guardGem, hilt, pommel);

    const rad = ascended ? 1.88 : 1.56;
    sw.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
    // Point radially outward & slightly skyward like an imperial throne halo of swords!
    sw.rotation.set(0, -a + Math.PI / 2, -0.36);
    sw.userData.baseAngle = a;
    sw.userData.baseRad = rad;
    sw.userData.phase = i * 1.57;
    orbitSwordsGroup.add(sw);
    orbitSwords.push(sw);
  }
  orbitSwordsGroup.userData.swords = orbitSwords;
  dualFuryAura.add(orbitSwordsGroup);

  // 8 Orbiting Faceted Cut Ruby & Champagne-Gold Crystal Prisms
  const shardGroup = new THREE.Group();
  shardGroup.position.y = 1.24;
  const shardMatA = new THREE.MeshBasicMaterial({ color: 0xff2b55 });
  const shardMatB = new THREE.MeshBasicMaterial({ color: p.goldBright });
  const shardMatC = new THREE.MeshBasicMaterial({ color: 0xfafbfd });
  const shardCount = ascended ? 8 : 6;
  for (let i = 0; i < shardCount; i++) {
    const a = (i / shardCount) * Math.PI * 2;
    const mat = i % 3 === 0 ? shardMatA : i % 3 === 1 ? shardMatB : shardMatC;
    const sh = addOutline(new THREE.Mesh(PRIM.octa(), mat), 0.018, INK_HEX);
    sh.position.set(Math.cos(a) * 1.54, i % 2 === 0 ? 0.28 : -0.14, Math.sin(a) * 1.54);
    sh.scale.set(0.12, 0.29, 0.085);
    shardGroup.add(sh);
  }
  dualFuryAura.add(shardGroup);

  // 12 Dancing Molten-Ruby & Champagne-Gold Imperial Flame Spires circling Sovereign Aurelius!
  const flares = [];
  const flareCount = ascended ? 12 : 8;
  const flareGeo = cachedGeometry('p1_fury_imperial_spire', () => new THREE.ConeGeometry(0.17, 1.06, 4));
  for (let i = 0; i < flareCount; i++) {
    const ang = (i / flareCount) * Math.PI * 2;
    const fm = new THREE.Mesh(
      flareGeo,
      new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffe696 : i % 3 === 1 ? 0xff385c : 0xfafbfd,
        transparent: true,
        opacity: ascended ? 0.78 : 0.56,
        depthWrite: false,
      })
    );
    const rad = ascended ? 1.32 : 1.12;
    fm.position.set(Math.cos(ang) * rad, 0.74, Math.sin(ang) * rad);
    fm.userData.baseAngle = ang;
    fm.userData.baseRad = rad;
    fm.userData.phase = i * 0.78;
    dualFuryAura.add(fm);
    flares.push(fm);
  }

  dualFuryAura.userData = {
    ascended,
    ringGround,
    ringInner,
    auraShell,
    auraShellInner,
    orbitRingA,
    orbitRingB,
    orbitSwordsGroup,
    shardGroup,
    flares,
  };
  dualFuryAura.traverse((c) => {
    c.userData.noFlash = true;
  });
  root.add(dualFuryAura);

  // Paralysis icon placeholder
  const paralysisIcon = new THREE.Group();
  paralysisIcon.position.set(0, 2.55, 0);
  paralysisIcon.visible = false;
  root.add(paralysisIcon);

  return {
    root,
    bodyGroup,
    weaponPivot,
    offhandWeaponPivot,
    leftLeg,
    rightLeg,
    auraRing,
    shadowBlob,
    ascendedHalo,
    footFlameCrown,
    capePivot,
    capeLowerPivot,
    capeWingL,
    capeWingR,
    runeOrbGroup: null,
    runeOrbGroup2: null,
    dualFuryAura,
    fairyWingL,
    fairyWingR,
    paralysisIcon,
    skinId: skin.id,
  };
}

/**
 * Builds Aurelius P1 Prestige Weapon ("Espada-Bláster Corona Carmesí" / `wskin_aurelius_eclipse_astral`):
 * Matches "WEAPON: CRIMSON CORONA SWORD-BLASTER" in Propuesta P1!
 * - Crimson leather grip + golden ruby pommel
 * - Ornate winged golden crossguard cradling a large glowing faceted ruby diamond
 * - Wide porcelain-white & warm-gold double-edged blade with an open molten-ruby crystalline energy core
 * - On Lv.5 (`isEvolved`): golden solar emitter wings & sleek floating rotating ruby focus crystal (`crystalFloat`)!
 */
function buildAureliusCrimsonCoronaBladeMesh(isEvolved = false) {
  const g = new THREE.Group();
  const sc = isEvolved ? 1.12 : 1.0;

  const porcelain = 0xfafbfd;
  const porcelainBright = 0xffffff;
  const gold = 0xefb842;
  const goldBright = 0xffe696;
  const grip = 0x82172a;
  const ruby = 0xff2b4e;
  const rubyBright = 0xff8ea6;
  const rubyCore = 0xfff0f4;

  // 1) Solid ceramic porcelain-white, warm-gold & crimson-grip sword chassis
  const chassisParts = [
    // Crimson ribbed grip + golden octagonal pommel
    { g: PRIM.cyl(8), c: grip, p: [0, 0, -0.34], r: [Math.PI / 2, 0, 0], s: [0.09, 0.56, 0.09] },
    { g: PRIM.box(), c: gold, p: [0, 0, -0.22], s: [0.12, 0.12, 0.05] },
    { g: PRIM.box(), c: gold, p: [0, 0, -0.44], s: [0.12, 0.12, 0.05] },
    { g: PRIM.octa(), c: goldBright, p: [0, 0, -0.66], s: [0.16, 0.16, 0.16] },
    // Ornate winged golden crossguard with swept quillons
    { g: PRIM.box(), c: gold, p: [0, 0, 0.04], s: [0.66, 0.18, 0.22] },
    { g: PRIM.box(), c: goldBright, p: [-0.36, 0, 0.08], r: [0, 0.34, 0], s: [0.24, 0.14, 0.16] },
    { g: PRIM.box(), c: goldBright, p: [0.36, 0, 0.08], r: [0, -0.34, 0], s: [0.24, 0.14, 0.16] },
    { g: PRIM.cone(4), c: goldBright, p: [-0.46, 0, 0.18], r: [Math.PI / 2, 0, 0.28], s: [0.10, 0.24, 0.10] },
    { g: PRIM.cone(4), c: goldBright, p: [0.46, 0, 0.18], r: [Math.PI / 2, 0, -0.28], s: [0.10, 0.24, 0.10] },
    // Wide porcelain-white & warm-gold double-edged blade cheeks framing the open ruby core!
    { g: PRIM.box(), c: porcelain, p: [-0.155, 0, 0.84], s: [0.125, 0.10, 1.38] },
    { g: PRIM.box(), c: porcelain, p: [0.155, 0, 0.84], s: [0.125, 0.10, 1.38] },
    // Crisp golden beveled inner rails along the ruby channel
    { g: PRIM.box(), c: gold, p: [-0.095, 0, 0.80], s: [0.055, 0.125, 1.34] },
    { g: PRIM.box(), c: gold, p: [0.095, 0, 0.80], s: [0.055, 0.125, 1.34] },
    // Upper golden blade shoulder bevels near guard
    { g: PRIM.box(), c: goldBright, p: [-0.20, 0, 0.30], r: [0, -0.22, 0], s: [0.10, 0.13, 0.36] },
    { g: PRIM.box(), c: goldBright, p: [0.20, 0, 0.30], r: [0, 0.22, 0], s: [0.10, 0.13, 0.36] },
    // Sharp porcelain-white & warm-gold diamond blade spear-tip!
    { g: PRIM.cone(4), c: porcelainBright, p: [0, 0, 1.72], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.24, 0.50, 0.10] },
    { g: PRIM.cone(4), c: goldBright, p: [0, 0, 1.62], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.22, 0.36, 0.12] },
  ];

  if (isEvolved) {
    // Lv.5 Evolved solar emitter wing-fins along upper guard shoulders!
    chassisParts.push(
      { g: PRIM.box(), c: goldBright, p: [-0.30, 0.08, 0.50], r: [0.16, 0.28, 0.22], s: [0.12, 0.07, 0.44] },
      { g: PRIM.box(), c: goldBright, p: [0.30, 0.08, 0.50], r: [0.16, -0.28, -0.22], s: [0.12, 0.07, 0.44] }
    );
  }

  const chassis = buildMergedParts(chassisParts, 0.028, true, 0x1e2433, 0.05);
  chassis.scale.setScalar(sc);
  g.add(chassis);

  // 2) Self-Luminous Molten-Ruby Energy Core Channel, Guard Ruby Diamond & Muzzle Crystal!
  const glowGroup = new THREE.Group();
  glowGroup.scale.setScalar(sc);

  // Large central faceted ruby diamond in the winged crossguard
  const guardRuby = addOutline(
    new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: ruby })),
    0.018,
    INK_HEX
  );
  guardRuby.position.set(0, 0.05, 0.05);
  guardRuby.scale.set(0.145, 0.145, 0.175);

  const guardRubyCore = new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: rubyCore }));
  guardRubyCore.position.set(0, 0.08, 0.05);
  guardRubyCore.scale.set(0.068, 0.068, 0.088);

  // Pommel ruby inset
  const pommelRuby = new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: ruby }));
  pommelRuby.position.set(0, 0, -0.74);
  pommelRuby.scale.set(0.08, 0.08, 0.08);

  // Full-length open incandescent molten-ruby energy channel down the blade!
  const plasmaOuter = new THREE.Mesh(
    PRIM.box(),
    new THREE.MeshBasicMaterial({ color: ruby, transparent: true, opacity: 0.94 })
  );
  plasmaOuter.position.set(0, 0, 0.88);
  plasmaOuter.scale.set(0.135, 0.095, 1.38);

  const plasmaCore = new THREE.Mesh(PRIM.box(), new THREE.MeshBasicMaterial({ color: rubyCore }));
  plasmaCore.position.set(0, 0.015, 0.88);
  plasmaCore.scale.set(0.062, 0.108, 1.32);

  // Blazing rose-ruby muzzle tip diamond crystal
  const muzzleCore = new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: rubyBright }));
  muzzleCore.position.set(0, 0, 1.66);
  muzzleCore.scale.set(0.105, 0.09, 0.24);

  glowGroup.add(guardRuby, guardRubyCore, pommelRuby, plasmaOuter, plasmaCore, muzzleCore);

  // On Lv.5 evolved: sleek small hovering faceted ruby diamond floating above the blade channel!
  let crystalFloat = null;
  if (isEvolved) {
    crystalFloat = addOutline(
      new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: ruby })),
      0.014,
      INK_HEX
    );
    crystalFloat.position.set(0, 0.24, 0.72);
    crystalFloat.scale.set(0.068, 0.115, 0.068);
    crystalFloat.userData.baseY = 0.24;
    crystalFloat.userData.baseScale = [0.068, 0.115, 0.068];
    glowGroup.add(crystalFloat);
  }

  glowGroup.traverse((c) => {
    c.userData.noFlash = true;
  });
  g.add(glowGroup);
  g.userData.muzzleCore = muzzleCore;
  g.userData.plasmaCore = plasmaCore;
  g.userData.crystalFloat = crystalFloat;
  return g;
}

function makeSolarEclipseHalo(outerHex, innerHex, discHex, isCrimson = false, ascended = false) {
  const halo = new THREE.Group();
  const scale = ascended ? 1.18 : 0.92;
  // Dark eclipsed sun core disc
  const coreDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.32 * scale, 20),
    new THREE.MeshBasicMaterial({ color: discHex, side: THREE.DoubleSide })
  );
  halo.add(coreDisc);
  // Blazing corona ring around eclipsed disc
  const corona = new THREE.Mesh(
    new THREE.TorusGeometry(0.36 * scale, 0.048 * scale, 7, 24),
    new THREE.MeshBasicMaterial({ color: outerHex })
  );
  halo.add(corona);
  // Secondary inner ring
  const inner = new THREE.Mesh(
    new THREE.TorusGeometry(0.50 * scale, 0.022 * scale, 6, 24),
    new THREE.MeshBasicMaterial({ color: innerHex, transparent: true, opacity: 0.85 })
  );
  halo.add(inner);
  // Radial eclipse crown spikes (8 for Ascended / 6 for Base)
  const spikeCount = ascended ? 10 : 6;
  const spikeGeo = new THREE.ConeGeometry(0.055 * scale, (ascended ? 0.24 : 0.16) * scale, 4);
  const spikeMatA = new THREE.MeshBasicMaterial({ color: outerHex });
  const spikeMatB = new THREE.MeshBasicMaterial({ color: innerHex });
  for (let i = 0; i < spikeCount; i++) {
    const a = (i / spikeCount) * Math.PI * 2;
    const sp = new THREE.Mesh(spikeGeo, i % 2 === 0 ? spikeMatA : spikeMatB);
    const rad = (ascended ? 0.56 : 0.45) * scale;
    sp.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
    sp.rotation.z = a - Math.PI / 2;
    halo.add(sp);
  }
  if (isCrimson && ascended) {
    // Extra prestige outer crimson-gold astrolabe ring
    const prestigeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68 * scale, 0.024 * scale, 6, 28),
      new THREE.MeshBasicMaterial({ color: 0xffe07c, transparent: true, opacity: 0.78 })
    );
    halo.add(prestigeRing);
  }
  halo.traverse((c) => {
    c.userData.noFlash = true;
  });
  return halo;
}

function makeArticulatedWing(side, primaryHex, edgeHex, style = 'solar', ascended = false) {
  const pivot = new THREE.Group();
  const s = side; // -1 left, +1 right
  if (style === 'moth') {
    // Petalia Eclipse Nocturnal Butterfly/Moth Wings (upper + lower ornate lobes with golden veins!)
    const upperParts = [
      { g: PRIM.box(), c: primaryHex, p: [s * 0.42, 0.24, -0.06], r: [0.12, -s * 0.22, s * 0.34], s: [0.76, 0.42, 0.05] },
      { g: PRIM.box(), c: edgeHex, p: [s * 0.72, 0.36, -0.08], r: [0.14, -s * 0.24, s * 0.44], s: [0.28, 0.22, 0.06] },
      { g: PRIM.octa(), c: 0xffe485, p: [s * 0.46, 0.26, -0.03], s: [0.14, 0.14, 0.06] },
      // Lower tail lobe
      { g: PRIM.box(), c: 0x3b124d, p: [s * 0.30, -0.14, -0.05], r: [-0.08, -s * 0.18, -s * 0.28], s: [0.46, 0.32, 0.05] },
      { g: PRIM.cone(4), c: edgeHex, p: [s * 0.44, -0.32, -0.06], r: [0, 0, s * 2.5], s: [0.12, 0.28, 0.05] },
    ];
    if (ascended) {
      upperParts.push(
        { g: PRIM.box(), c: 0xffe07c, p: [s * 0.60, 0.14, -0.09], r: [0.1, -s * 0.2, s * 0.18], s: [0.64, 0.16, 0.045] },
        { g: PRIM.octa(), c: 0xff8fab, p: [s * 0.86, 0.42, -0.09], s: [0.15, 0.15, 0.06] }
      );
    }
    pivot.add(buildMergedParts(upperParts, 0.028, false, edgeHex, 0.26));
  } else {
    // Aurelius / Nyxario Fractured Solar or Crimson Seraphic Eclipse Wings!
    const parts = [
      // Wing shoulder clasp
      { g: PRIM.octa(), c: edgeHex, p: [s * 0.12, 0.08, 0], s: [0.18, 0.20, 0.14] },
      // Primary sweeping upper pinion blade
      { g: PRIM.box(), c: primaryHex, p: [s * 0.56, 0.36, -0.08], r: [0.1, -s * 0.18, s * 0.48], s: [0.88, 0.22, 0.065] },
      { g: PRIM.cone(4), c: edgeHex, p: [s * 1.02, 0.60, -0.10], r: [0, 0, -s * 1.08], s: [0.16, 0.46, 0.06] },
      // Mid fracture feather blade
      { g: PRIM.box(), c: edgeHex, p: [s * 0.52, 0.08, -0.07], r: [0.06, -s * 0.15, s * 0.14], s: [0.74, 0.16, 0.055] },
      { g: PRIM.cone(4), c: primaryHex, p: [s * 0.90, 0.14, -0.09], r: [0, 0, -s * 1.42], s: [0.13, 0.34, 0.05] },
      // Lower trailing blade
      { g: PRIM.box(), c: primaryHex, p: [s * 0.38, -0.18, -0.06], r: [0.04, -s * 0.12, -s * 0.22], s: [0.54, 0.13, 0.05] },
    ];
    if (style === 'crimson') {
      parts.push(
        { g: PRIM.octa(), c: 0xffe485, p: [s * 0.64, 0.34, -0.03], s: [0.12, 0.12, 0.08] },
        { g: PRIM.cone(4), c: 0xff2e58, p: [s * 0.72, -0.28, -0.08], r: [0, 0, -s * 1.85], s: [0.11, 0.30, 0.05] }
      );
    }
    pivot.add(buildMergedParts(parts, 0.028, false, primaryHex, 0.32));
  }
  pivot.traverse((c) => {
    c.userData.noFlash = true;
  });
  return pivot;
}

function makeOrbitCrystals(count, radius, colorA, colorB, yPos = 1.65) {
  const grp = new THREE.Group();
  grp.position.y = yPos;
  const geo = new THREE.OctahedronGeometry(0.11, 0);
  const matA = new THREE.MeshBasicMaterial({ color: colorA });
  const matB = new THREE.MeshBasicMaterial({ color: colorB });
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const m = addOutline(new THREE.Mesh(geo, i % 2 === 0 ? matA : matB), 0.022, INK_HEX);
    m.position.set(Math.cos(a) * radius, Math.sin(i * 1.4) * 0.12, Math.sin(a) * radius);
    m.userData.noFlash = true;
    grp.add(m);
  }
  return grp;
}

// ==================== SELENEIRA · SACERDOTISA DE LA LUNA NEGRA (CONCEPTO S1) ====================

const MOON_PHASE_TEX_CACHE = new Map();

/**
 * Generates a crisp 64x64 cel-shaded lunar phase medallion texture (Front & Back visible)
 * for each of the 7 golden Moon Phase medallions on Seleneira S1's Ascended Halo!
 * phaseIdx: 0 (left crescent) .. 3 (12 o'clock radiant Full Moon) .. 6 (right crescent)
 */
function getMoonPhaseDiscTexture(phaseIdx) {
  const key = `s1_moon_phase_${phaseIdx}`;
  if (MOON_PHASE_TEX_CACHE.has(key)) return MOON_PHASE_TEX_CACHE.get(key);
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s / 2;
  const cy = s / 2;
  const r = 28;

  // Deep starry obsidian backing disc
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#1b1233';
  ctx.fill();

  // Clip inside disc and paint exact lunar phase illumination
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.clip();

  if (phaseIdx === 3) {
    // 12 o'clock: Radiant Full Moon with soft cream-gold glow!
    const g = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, r);
    g.addColorStop(0, '#fffbe0');
    g.addColorStop(0.7, '#ffe082');
    g.addColorStop(1, '#e5a93c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  } else {
    // Illuminated warm lunar-gold surface
    ctx.fillStyle = '#ffe38f';
    ctx.fillRect(0, 0, s, s);

    // Shadow hemisphere carving waxing/waning gibbous, half, and crescent phases symmetrically!
    const isLeft = phaseIdx < 3;
    const distFromTop = Math.abs(phaseIdx - 3); // 1=gibbous, 2=quarter-half, 3=crescent
    const side = isLeft ? 1 : -1;
    const shiftFrac = distFromTop === 1 ? 0.62 : distFromTop === 2 ? 0.14 : -0.34;
    ctx.beginPath();
    ctx.arc(cx + side * (r * (0.94 + shiftFrac)), cy, r * 0.98, 0, Math.PI * 2);
    ctx.fillStyle = '#1a1130';
    ctx.fill();
  }
  ctx.restore();

  // Crisp inner golden ring gleam
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffd66b';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  MOON_PHASE_TEX_CACHE.set(key, tex);
  return tex;
}

/**
 * Ascended Seleneira S1 7-Phase Lunar Halo (`fixedSpireBackHalo: true`):
 * Exact 1-to-1 match to Hero Showcase & Rear View: luminous double golden halo ring
 * bearing 7 sculpted Moon Phase medallions arching regally behind her starry hood!
 */
function makeBlackMoonPhasesHalo(p) {
  const halo = new THREE.Group();

  // Outer & inner luminous lunar-gold rings with crisp dark ink outline
  const outerRing = addOutline(
    new THREE.Mesh(
      new THREE.TorusGeometry(0.88, 0.056, 7, 32),
      new THREE.MeshBasicMaterial({ color: p.trimBright || 0xffe38f })
    ),
    0.025,
    INK_HEX
  );
  halo.add(outerRing);

  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.032, 6, 32),
    new THREE.MeshBasicMaterial({ color: p.amethyst || 0xc084fc, transparent: true, opacity: 0.48 })
  );
  halo.add(glowRing);

  // Subtle counter-rotating inner arcane constellation ring with tiny golden star diamonds
  const innerSpinRing = new THREE.Group();
  const innerTorus = new THREE.Mesh(
    new THREE.TorusGeometry(0.73, 0.028, 6, 28),
    new THREE.MeshBasicMaterial({ color: p.trim || 0xf5c451, transparent: true, opacity: 0.88 })
  );
  innerSpinRing.add(innerTorus);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfff5cc });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const st = new THREE.Mesh(PRIM.octa(), starMat);
    st.position.set(Math.cos(a) * 0.73, Math.sin(a) * 0.73, 0.01);
    st.scale.set(0.038, 0.038, 0.03);
    innerSpinRing.add(st);
  }
  halo.add(innerSpinRing);

  // 7 Distinct Sculpted Moon Phase Medallions fused symmetrically along the upper 210° arc!
  // Index 3 sits grandly at 12 o'clock (Full Moon), flanked by Gibbous -> Half -> Crescent moons!
  const bezelMat = new THREE.MeshBasicMaterial({ color: p.trimBright || 0xffe38f });
  const bezelGeo = cachedGeometry('s1_moon_bezel', () => new THREE.TorusGeometry(0.155, 0.038, 6, 18));
  const discGeo = cachedGeometry('s1_moon_disc', () => new THREE.CircleGeometry(0.142, 18));
  const startAng = Math.PI / 2 + (Math.PI * 7) / 12; // left ~195°
  const endAng = Math.PI / 2 - (Math.PI * 7) / 12; // right ~-15°

  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const a = startAng + t * (endAng - startAng);
    const isTop = i === 3;
    const mGrp = new THREE.Group();
    const rad = isTop ? 0.90 : 0.88;
    mGrp.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0.02);
    const mSc = isTop ? 1.18 : i === 2 || i === 4 ? 1.04 : 0.96;
    mGrp.scale.setScalar(mSc);

    const bezel = addOutline(new THREE.Mesh(bezelGeo, bezelMat), 0.022, INK_HEX);
    const phaseMat = new THREE.MeshBasicMaterial({
      map: getMoonPhaseDiscTexture(i),
      side: THREE.DoubleSide,
    });
    const frontDisc = new THREE.Mesh(discGeo, phaseMat);
    frontDisc.position.z = 0.012;
    const backDisc = new THREE.Mesh(discGeo, phaseMat);
    backDisc.position.z = -0.012;
    backDisc.rotation.y = Math.PI;

    mGrp.add(bezel, frontDisc, backDisc);
    halo.add(mGrp);
  }

  // ==================== CAST-ONLY BLACK MOON ECLIPSE CONVERGENCE FX (100% CLEAN IN IDLE!) ====================
  const goldBright = p.trimBright || 0xffe38f;
  const amethyst = p.amethyst || 0xc084fc;
  const amethystBright = 0xf3e8ff;

  // 1) Spinning Black Moon Mandala Aura Plane behind the 7-Phase Halo (opacity 0 in idle, blazes on cast!)
  const coronaAuraMat = new THREE.MeshBasicMaterial({
    map: getBlackMoonMandalaTexture(true),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coronaAuraMesh = new THREE.Mesh(
    cachedGeometry('s1_cast_halo_corona', () => new THREE.PlaneGeometry(3.25, 3.25)),
    coronaAuraMat
  );
  coronaAuraMesh.position.z = -0.06;
  coronaAuraMesh.visible = false;
  halo.add(coronaAuraMesh);

  // 2) Total Black Moon Eclipse Singularity at the heart of the 7-Phase Halo!
  const eclipseSingularity = new THREE.Group();
  eclipseSingularity.visible = false;
  const darkVoidDisk = new THREE.Mesh(
    cachedGeometry('s1_cast_void_disk', () => new THREE.CircleGeometry(0.62, 28)),
    new THREE.MeshBasicMaterial({ color: 0x070212, side: THREE.DoubleSide })
  );
  darkVoidDisk.position.z = 0.01;
  const eclipseDiamondMat = new THREE.MeshBasicMaterial({
    color: 0xfff5cc,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const goldEclipseRim = new THREE.Mesh(
    cachedGeometry('s1_cast_gold_rim', () => new THREE.RingGeometry(0.56, 0.72, 32)),
    eclipseDiamondMat
  );
  goldEclipseRim.position.z = 0.025;
  const violetEclipseRim = new THREE.Mesh(
    cachedGeometry('s1_cast_violet_rim', () => new THREE.RingGeometry(0.68, 0.86, 32)),
    new THREE.MeshBasicMaterial({
      color: amethyst,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  violetEclipseRim.position.z = 0.02;
  const diamondFlare = new THREE.Mesh(
    cachedGeometry('s1_cast_diamond_flare', () => new THREE.OctahedronGeometry(0.18, 0)),
    eclipseDiamondMat
  );
  diamondFlare.position.set(0, 0.64, 0.04);
  diamondFlare.scale.set(1.2, 1.9, 0.8);
  eclipseSingularity.add(darkVoidDisk, goldEclipseRim, violetEclipseRim, diamondFlare);
  halo.add(eclipseSingularity);

  // 3) 8 Radiant Lunar-Gold & Royal-Amethyst Starburst Rays shooting out from behind the 7-Phase Halo!
  const eclipseRays = new THREE.Group();
  eclipseRays.visible = false;
  const rayMatGold = new THREE.MeshBasicMaterial({
    color: goldBright,
    transparent: true,
    opacity: 0.90,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rayMatViolet = new THREE.MeshBasicMaterial({
    color: amethyst,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const lunarRayGeo = cachedGeometry('s1_cast_star_ray', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.64);
    sh.lineTo(0.12, 1.15);
    sh.lineTo(0.0, 2.24);
    sh.lineTo(-0.12, 1.15);
    sh.closePath();
    return new THREE.ShapeGeometry(sh);
  });
  for (let i = 0; i < 8; i++) {
    const ray = new THREE.Mesh(lunarRayGeo, i % 2 === 0 ? rayMatGold : rayMatViolet);
    ray.rotation.z = (i / 8) * Math.PI * 2;
    eclipseRays.add(ray);
  }
  halo.add(eclipseRays);

  // 4) Twin Orbiting 3D Lunar-Gold Crescents + 4 Faceted Amethyst Star-Prisms circling the 7-Phase Halo!
  const orbitingCrescents = new THREE.Group();
  orbitingCrescents.visible = false;
  const miniLunarCresGeo = cachedGeometry('s1_cast_orbit_crescent', () => {
    const sh = new THREE.Shape();
    const steps = 16;
    const aStart = -Math.PI * 0.56;
    const aEnd = Math.PI * 0.56;
    const rOuter = 0.28;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = aStart + (aEnd - aStart) * u;
      const x = Math.cos(a) * rOuter;
      const y = Math.sin(a) * rOuter;
      if (i === 0) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const a = aStart + (aEnd - aStart) * u;
      const rIn = rOuter - 0.11 * Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.78);
      sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
    }
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -0.0275);
    ensureOutlineNormals(geo);
    return geo;
  });
  const orbGoldMat = new THREE.MeshBasicMaterial({ color: goldBright });
  const orbAmeMat = new THREE.MeshBasicMaterial({ color: amethystBright });
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI;
    const cm = addOutline(new THREE.Mesh(miniLunarCresGeo, orbGoldMat), 0.014, INK_HEX);
    cm.position.set(Math.cos(a) * 1.24, Math.sin(a) * 1.24, 0.05);
    cm.rotation.z = a;
    orbitingCrescents.add(cm);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const cr = addOutline(new THREE.Mesh(PRIM.octa(), orbAmeMat), 0.014, INK_HEX);
    cr.scale.set(0.11, 0.22, 0.09);
    cr.position.set(Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0.05);
    cr.rotation.z = a - Math.PI / 2;
    orbitingCrescents.add(cr);
  }
  halo.add(orbitingCrescents);

  // 5) Expanding Vertical Lunar-Gold Shockwave Ring pulsing off her back!
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: amethyst,
    transparent: true,
    opacity: 0.90,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const eclipseShockRing = new THREE.Mesh(
    cachedGeometry('s1_cast_back_shockring', () => new THREE.TorusGeometry(0.88, 0.072, 10, 34)),
    shockRingMat
  );
  eclipseShockRing.visible = false;
  halo.add(eclipseShockRing);

  halo.userData.fixedSpireBackHalo = true;
  halo.userData.innerSpinRing = innerSpinRing;
  halo.userData.baseY = 1.62;
  halo.userData.eclipseCastFX = {
    coronaAuraMesh,
    coronaAuraMat,
    idleAuraOpacity: 0.0,
    idleSideOpacity: 0.0,
    eclipseSingularity,
    eclipseDiamondMat,
    eclipseRays,
    rayMatGold,
    rayMatViolet,
    orbitingCrescents,
    eclipseShockRing,
    shockRingMat,
  };
  halo.traverse((c) => {
    c.userData.noFlash = true;
  });
  return halo;
}

/**
 * Ascended Seleneira S1 Floating Amethyst-Violet Crystal Wing Shards (`isFloatingShards: true`):
 * 5 separated weightless faceted amethyst prisms per side radiating in a sweeping ethereal wing fan
 * with luminous lavender-white specular highlights, deep violet cores & golden star motes (1-to-1 S1!).
 */
function makeBlackMoonCrystalWing(side, p) {
  const pivot = new THREE.Group();
  const s = side;
  const floatingShards = [];
  const crystalOverdriveMeshes = [];

  // Exact S1 Hero Showcase & Rear View floating crystal shard layout (3 grand blades + 2 floating outer/lower crystal prisms!)
  const shardSpecs = [
    { x: s * 0.78, y: 0.56, z: -0.10, rotZ: -s * 0.72, len: 1.46, wid: 0.30, ph: 0.0 }, // Towering upper amethyst spear
    { x: s * 0.86, y: 0.14, z: -0.12, rotZ: -s * 1.24, len: 1.32, wid: 0.28, ph: 1.1 }, // Sweeping mid amethyst crystal
    { x: s * 0.66, y: -0.26, z: -0.10, rotZ: -s * 1.72, len: 0.98, wid: 0.22, ph: 2.2 }, // Lower angled crystal prism
    { x: s * 0.42, y: 0.42, z: -0.06, rotZ: -s * 0.52, len: 0.58, wid: 0.15, ph: 3.1 }, // Floating inner upper crystal sliver
    { x: s * 1.06, y: -0.16, z: -0.14, rotZ: -s * 1.46, len: 0.54, wid: 0.14, ph: 4.3 }, // Floating outer trailing diamond prism
  ];

  const outerMat = new THREE.MeshBasicMaterial({ color: 0xebd7ff });
  const midMat = new THREE.MeshBasicMaterial({ color: 0xb66ef7 });
  const deepMat = new THREE.MeshBasicMaterial({ color: 0x6b21a8 });
  const specMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const goldSparkMat = new THREE.MeshBasicMaterial({ color: p.trimBright || 0xffe38f });

  for (let i = 0; i < shardSpecs.length; i++) {
    const f = shardSpecs[i];
    const shGrp = new THREE.Group();
    shGrp.position.set(f.x, f.y, f.z);
    shGrp.rotation.set(0.05, -s * 0.16, f.rotZ);
    shGrp.userData.basePos = [f.x, f.y, f.z];
    shGrp.userData.phase = f.ph;

    // Outer translucent lavender crystal shell with crisp ink outline
    const shell = addOutline(new THREE.Mesh(PRIM.octa(), outerMat), 0.024, INK_HEX);
    shell.scale.set(f.wid, f.len * 0.52, 0.082);
    shGrp.add(shell);

    // Rich glowing amethyst faceted heart
    const heart = new THREE.Mesh(PRIM.octa(), midMat);
    heart.position.set(0, -f.len * 0.02, 0.010);
    heart.scale.set(f.wid * 0.74, f.len * 0.44, 0.095);
    shGrp.add(heart);

    // Deep royal-violet crystal root shadow facet
    const rootGem = new THREE.Mesh(PRIM.octa(), deepMat);
    rootGem.position.set(0, -f.len * 0.16, 0.016);
    rootGem.scale.set(f.wid * 0.50, f.len * 0.25, 0.10);
    shGrp.add(rootGem);

    // Crisp pure-white crystal edge highlight
    const glint = new THREE.Mesh(PRIM.octa(), specMat);
    glint.position.set(-s * 0.025, f.len * 0.14, 0.022);
    glint.scale.set(f.wid * 0.24, f.len * 0.28, 0.104);
    shGrp.add(glint);

    // Cast-Only Sleek Luminous Lunar-Gold & Amethyst Energy Sheen hugging each elongated crystal spear!
    const ovMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? (p.trimBright || 0xffe38f) : 0xd8b4fe,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ov = new THREE.Mesh(PRIM.octa(), ovMat);
    ov.userData.bx = f.wid * 0.92;
    ov.userData.by = f.len * 0.56;
    ov.userData.bz = 0.11;
    ov.scale.set(ov.userData.bx, ov.userData.by, ov.userData.bz);
    ov.visible = false;
    shGrp.add(ov);
    crystalOverdriveMeshes.push(ov);

    // Floating golden starlight mote near outer tip
    if (i < 3) {
      const mote = new THREE.Mesh(PRIM.octa(), goldSparkMat);
      mote.position.set(s * 0.08, f.len * 0.54, 0.04);
      mote.scale.set(0.042, 0.062, 0.042);
      shGrp.add(mote);
    }

    pivot.add(shGrp);
    floatingShards.push(shGrp);
  }

  pivot.userData.isCrystalWing = true;
  pivot.userData.isFloatingShards = true;
  pivot.userData.floatingShards = floatingShards;
  pivot.userData.crystalOverdriveMeshes = crystalOverdriveMeshes;
  pivot.traverse((c) => {
    c.userData.noFlash = true;
  });
  return pivot;
}

/**
 * Ascended Seleneira S1 Lunar Phases Ground Mandala rotating beneath her boots!
 */
function makeBlackMoonMandala() {
  const grp = new THREE.Group();
  const disc = new THREE.Mesh(
    cachedGeometry('s1_black_moon_mandala_plane', () => new THREE.PlaneGeometry(2.72, 2.72)),
    new THREE.MeshBasicMaterial({
      map: getBlackMoonMandalaTexture(false),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.048;
  grp.add(disc);
  grp.userData.isMandala = true;
  grp.traverse((c) => {
    c.userData.noFlash = true;
  });
  return grp;
}

/**
 * Builds Seleneira Concept S1 ("Sacerdotisa de la Luna Negra" / `seleneira_eclipse`):
 * Sculpted 1-to-1 to match `seleneira_prop_s1_1798472707964.jpg` with organic rounded chibi geometry:
 * - Smooth rounded starry indigo hood (`PRIM.ico1()` + tapered hood peak), pointed elf ears, twin curved golden horns
 * - Recessed jet-black visor with luminous ivory-gold eyes, soft blush chin, golden V-hood trim (+ Triple-Crescent Tiara in Ascended!)
 * - Tapered sculpted priestess tunic, radiant chest Crescent-Moon Amethyst Orb brooch, leather oracle belt pouch, pointed starry tabard
 * - Articulated flowing starry cloak (`capePivot` + `capeLowerPivot` + `capeWingL/R`) embroidered with a golden Crescent Moon & stars!
 * - Ascended Exclusives: 7-Phase Lunar Halo, 10 floating amethyst crystal wing shards, crystal-spiked pauldrons & Lunar Phases ground mandala!
 */
function buildSeleneiraBlackMoonModel(ascended, skin) {
  const p = skin.palette;
  const tabardGeo = getPointedTabardGeo();
  const capeGeo = getCapeDrapeGeo();
  const root = new THREE.Group();

  // 1) Foot shadow ring + subtle lunar-amethyst aura ring
  const footMat = new THREE.MeshBasicMaterial({
    map: getFootRingTexture(ascended ? '#ffe38f' : '#c084fc', '#161026'),
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(
    cachedGeometry('god_foot_disc', () => new THREE.PlaneGeometry(1.52, 1.52)),
    footMat
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.035;
  shadowBlob.userData.noFlash = true;
  root.add(shadowBlob);

  const auraRing = new THREE.Mesh(
    cachedGeometry('god_aura_plane', () => new THREE.PlaneGeometry(2.34, 2.34)),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(ascended ? '#ffe38f' : '#c084fc'),
      transparent: true,
      opacity: ascended ? 0.54 : 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.042;
  auraRing.userData.noFlash = true;
  root.add(auraRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 2) Sculpted Indigo-Gold Priestess Boots & Contoured Greaves (with glowing amethyst knee diamonds in Ascended!)
  const makeLeg = (xOff) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.42, 0);
    const parts = [
      { g: PRIM.cyl(8, 0.42, 0.38), c: p.obsidian, p: [0, 0.02, 0], s: [0.30, 0.22, 0.30] },
      { g: PRIM.cyl(8, 0.40, 0.46), c: p.robe, p: [0, -0.14, 0.02], s: [0.32, 0.22, 0.34] },
      { g: PRIM.octa(), c: p.trim, p: [0, -0.04, 0.18], s: [0.14, 0.17, 0.08] },
      { g: PRIM.cyl(8, 0.44, 0.50), c: p.robeDeep, p: [0, -0.28, 0.04], s: [0.33, 0.15, 0.42] },
      { g: PRIM.cyl(8, 0.48, 0.48), c: p.trim, p: [0, -0.20, 0.03], s: [0.33, 0.046, 0.36] },
      { g: PRIM.ico1(), c: p.trim, p: [0, -0.29, 0.21], s: [0.22, 0.10, 0.15] },
    ];
    leg.add(buildMergedParts(parts, 0.030, true, 0x1b1236, 0.06));
    if (ascended) {
      const kGem = addOutline(
        new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: p.amethyst })),
        0.015,
        INK_HEX
      );
      kGem.position.set(0, -0.04, 0.215);
      kGem.scale.set(0.085, 0.115, 0.06);
      kGem.userData.noFlash = true;
      leg.add(kGem);
    }
    return leg;
  };
  const leftLeg = makeLeg(-0.22);
  const rightLeg = makeLeg(0.22);
  bodyGroup.add(leftLeg, rightLeg);

  // 3) Sculpted Tapered Mystic Bodice, Rounded Pauldrons, Leather Belt Pouch, Pointed Starry Tabard & Gauntlets!
  const torsoParts = [
    // Tapered sculpted octagonal midnight-indigo tunic bodice (ZERO boxy silhouette!)
    { g: PRIM.cyl(8, 0.52, 0.40), c: p.robe, p: [0, 0.86, 0.0], s: [0.90, 0.46, 0.62] },
    { g: PRIM.cyl(8, 0.44, 0.40), c: p.robeDeep, p: [0, 0.59, 0.0], s: [0.76, 0.24, 0.54] },
    // Gilded mantle collar & chest filigree trim
    { g: PRIM.cyl(8, 0.44, 0.48), c: p.robeBright, p: [0, 1.06, 0.02], s: [0.76, 0.13, 0.58] },
    { g: PRIM.box(), c: p.trimBright, p: [-0.19, 0.96, 0.29], r: [0, 0.14, -0.44], s: [0.26, 0.046, 0.05] },
    { g: PRIM.box(), c: p.trimBright, p: [0.19, 0.96, 0.29], r: [0, -0.14, 0.44], s: [0.26, 0.046, 0.05] },
    { g: PRIM.box(), c: p.trim, p: [-0.18, 0.78, 0.28], r: [0, 0.12, -0.34], s: [0.22, 0.040, 0.048] },
    { g: PRIM.box(), c: p.trim, p: [0.18, 0.78, 0.28], r: [0, -0.12, 0.34], s: [0.22, 0.040, 0.048] },
    // Golden circular bezel for the Chest Lunar-Crescent Amethyst Orb Brooch!
    { g: PRIM.torus(12, 0.24), c: p.trimBright, p: [0, 0.91, 0.33], s: [0.19, 0.19, 0.16] },
    // Tiny starry golden specks across upper bodice
    { g: PRIM.octa(), c: p.trimBright, p: [-0.21, 0.86, 0.31], s: [0.032, 0.032, 0.03] },
    { g: PRIM.octa(), c: p.trimBright, p: [0.21, 0.86, 0.31], s: [0.032, 0.032, 0.03] },

    // Sculpted Waist Belt + Diamond Buckle + Iconic Brown Leather Oracle Belt Pouch (exact S1 right hip detail!)
    { g: PRIM.cyl(8, 0.46, 0.48), c: p.obsidian, p: [0, 0.58, 0.01], s: [0.82, 0.11, 0.58] },
    { g: PRIM.cyl(8, 0.47, 0.48), c: p.trim, p: [0, 0.58, 0.01], s: [0.84, 0.042, 0.60] },
    { g: PRIM.octa(), c: p.trimBright, p: [0, 0.58, 0.32], s: [0.19, 0.20, 0.09] },
    // Cute sculpted leather oracle pouch hanging at right hip (visible in both Front & Back Turnaround!)
    { g: PRIM.box(), c: p.pouch, p: [-0.36, 0.53, 0.22], r: [0.06, 0.42, -0.14], s: [0.19, 0.22, 0.14] },
    { g: PRIM.box(), c: p.pouchLight, p: [-0.37, 0.61, 0.23], r: [0.06, 0.42, -0.14], s: [0.20, 0.08, 0.15] },
    { g: PRIM.octa(), c: p.trimBright, p: [-0.39, 0.56, 0.29], s: [0.042, 0.052, 0.038] },

    // Extruded Pointed Starry Indigo-Gold Front Tabard (`tabardGeo`!) + Golden Crescent Tip Inlay
    { g: tabardGeo, c: p.trimBright, p: [0, 0.35, 0.29], r: [-0.08, 0, 0], s: [0.42, 0.46, 0.44] },
    { g: tabardGeo, c: p.robe, p: [0, 0.36, 0.315], r: [-0.08, 0, 0], s: [0.34, 0.40, 0.48] },
    { g: PRIM.cone(4), c: p.trimBright, p: [0, 0.30, 0.355], r: [-0.08, 0, 0], s: [0.09, 0.20, 0.04] },
    // Flared Indigo-Gold Robe Side Tassets flanking hips
    { g: PRIM.box(), c: p.trim, p: [-0.34, 0.43, 0.14], r: [0.08, 0.28, -0.22], s: [0.26, 0.29, 0.11] },
    { g: PRIM.box(), c: p.robeBright, p: [-0.35, 0.44, 0.165], r: [0.08, 0.28, -0.22], s: [0.21, 0.24, 0.11] },
    { g: PRIM.box(), c: p.trim, p: [0.34, 0.43, 0.14], r: [0.08, -0.28, 0.22], s: [0.26, 0.29, 0.11] },
    { g: PRIM.box(), c: p.robeBright, p: [0.35, 0.44, 0.165], r: [0.08, -0.28, 0.22], s: [0.21, 0.24, 0.11] },

    // Sculpted Rounded Indigo-Gold Shoulder Pauldrons (`PRIM.ico1()` caps + curved gold trim!)
    { g: PRIM.ico1(), c: p.robeBright, p: [-0.52, 0.98, 0.0], r: [0, 0, 0.26], s: [0.42, 0.30, 0.48] },
    { g: PRIM.cyl(8, 0.50, 0.54), c: p.trim, p: [-0.54, 0.87, 0.0], r: [0, 0, 0.26], s: [0.42, 0.068, 0.46] },
    { g: PRIM.ico1(), c: p.robeBright, p: [0.52, 0.98, 0.0], r: [0, 0, -0.26], s: [0.42, 0.30, 0.48] },
    { g: PRIM.cyl(8, 0.50, 0.54), c: p.trim, p: [0.54, 0.87, 0.0], r: [0, 0, -0.26], s: [0.42, 0.068, 0.46] },

    // Tapered Indigo Sleeves & Gilded Gauntlets + Dark Violet Gloves
    { g: PRIM.cyl(8, 0.42, 0.40), c: p.obsidian, p: [-0.50, 0.76, 0.04], r: [0.08, 0, 0.08], s: [0.25, 0.22, 0.25] },
    { g: PRIM.cyl(8, 0.44, 0.40), c: p.robe, p: [-0.51, 0.58, 0.09], r: [0.12, 0, 0.05], s: [0.27, 0.22, 0.27] },
    { g: PRIM.cyl(8, 0.48, 0.48), c: p.trim, p: [-0.51, 0.67, 0.08], r: [0.10, 0, 0.06], s: [0.29, 0.058, 0.29] },
    { g: PRIM.ico1(), c: p.robeDeep, p: [-0.51, 0.45, 0.12], s: [0.20, 0.15, 0.20] },
    { g: PRIM.cyl(8, 0.42, 0.40), c: p.obsidian, p: [0.50, 0.76, 0.04], r: [0.08, 0, -0.08], s: [0.25, 0.22, 0.25] },
    { g: PRIM.cyl(8, 0.44, 0.40), c: p.robe, p: [0.51, 0.58, 0.09], r: [0.12, 0, -0.05], s: [0.27, 0.22, 0.27] },
    { g: PRIM.cyl(8, 0.48, 0.48), c: p.trim, p: [0.51, 0.67, 0.08], r: [0.10, 0, -0.06], s: [0.29, 0.058, 0.29] },
    { g: PRIM.ico1(), c: p.robeDeep, p: [0.51, 0.45, 0.12], s: [0.20, 0.15, 0.20] },
  ];
  bodyGroup.add(buildMergedParts(torsoParts, 0.038, true, 0x1b1236, 0.06));

  // 3B) TRUE ARTICULATED FLOWING STARRY CRESCENT-MOON CLOAK (`capePivot` + `capeLowerPivot` + `capeWingL/R`)!
  // Exact 1-to-1 match to Back View & Rear View: deep starry indigo cloak with crisp golden hem,
  // embroidered Golden Crescent Moon + starry sparkles, flowing fluidly in idle & running!
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.05, -0.24);
  capePivot.userData.baseRotX = 0.16;

  const capeUpperParts = [
    { g: PRIM.cyl(8, 0.48, 0.52), c: p.robeDeep, p: [0, 0.02, -0.02], s: [0.74, 0.14, 0.22] },
    { g: capeGeo, c: p.robe, p: [0, -0.24, -0.08], r: [0.06, 0, 0], s: [0.88, 0.48, 0.76] },
    // Embroidered Golden Crescent Moon centerpiece on the back of her starry cloak!
    { g: PRIM.torus(14, 0.22), c: p.trimBright, p: [0, -0.24, -0.145], r: [0.06, 0, 0.35], s: [0.22, 0.22, 0.12] },
    // Deep indigo offset circle carving the crescent arc cleanly!
    { g: PRIM.cyl(12, 0.5, 0.5), c: p.robe, p: [0.06, -0.21, -0.152], r: [Math.PI / 2 + 0.06, 0, 0], s: [0.165, 0.03, 0.165] },
    // Tiny sparkling golden stars across upper cape
    { g: PRIM.octa(), c: p.trimBright, p: [-0.22, -0.14, -0.14], s: [0.036, 0.036, 0.03] },
    { g: PRIM.octa(), c: p.trimBright, p: [0.23, -0.16, -0.14], s: [0.036, 0.036, 0.03] },
  ];
  capePivot.add(buildMergedParts(capeUpperParts, 0.030, true, 0x1e133f, 0.07));

  // Secondary lagging lower starry hem pivot with golden chevron peak & stars!
  const capeLowerPivot = new THREE.Group();
  capeLowerPivot.position.set(0, -0.42, -0.11);
  capeLowerPivot.userData.baseRotX = 0.08;
  const capeLowerParts = [
    { g: capeGeo, c: p.robe, p: [0, -0.24, -0.02], r: [0.08, 0, 0], s: [ascended ? 1.24 : 1.06, 0.54, 0.78] },
    // Golden arched chevron & bottom border embroidery matching S1 Back View!
    { g: PRIM.box(), c: p.trim, p: [0, -0.48, -0.05], r: [0.08, 0, 0], s: [ascended ? 1.24 : 1.04, 0.064, 0.10] },
    { g: PRIM.cone(4), c: p.trimBright, p: [0, -0.32, -0.07], r: [0.08, 0, 0], s: [0.16, 0.24, 0.04] },
    { g: PRIM.octa(), c: p.trimBright, p: [-0.24, -0.20, -0.07], s: [0.042, 0.042, 0.03] },
    { g: PRIM.octa(), c: p.trimBright, p: [0.24, -0.22, -0.07], s: [0.042, 0.042, 0.03] },
    { g: PRIM.octa(), c: p.amethystBright, p: [-0.36, -0.34, -0.07], s: [0.038, 0.038, 0.03] },
    { g: PRIM.octa(), c: p.amethystBright, p: [0.36, -0.32, -0.07], s: [0.038, 0.038, 0.03] },
  ];
  capeLowerPivot.add(buildMergedParts(capeLowerParts, 0.028, true, 0x1e133f, 0.07));
  capePivot.add(capeLowerPivot);

  // Articulated Left & Right Billowing Starry Side Drapes (framing both sides in Front & Back View!)
  const makeStarryWing = (side) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.28, -0.06, -0.02);
    wg.userData.baseRotZ = side * (ascended ? 0.30 : 0.22);
    wg.userData.baseRotX = 0.14;
    const wParts = [
      { g: capeGeo, c: p.robe, p: [side * 0.17, -0.40, 0.02], r: [0.04, -side * 0.42, 0], s: [ascended ? 0.56 : 0.44, 0.86, 0.70] },
      { g: capeGeo, c: p.robeDeep, p: [side * 0.24, -0.45, 0.08], r: [0.02, -side * 0.54, 0], s: [ascended ? 0.36 : 0.28, 0.68, 0.60] },
      { g: PRIM.box(), c: p.trim, p: [side * (ascended ? 0.38 : 0.30), -0.42, 0.04], r: [0.04, -side * 0.44, -side * 0.10], s: [0.056, 0.80, 0.08] },
      { g: PRIM.octa(), c: p.trimBright, p: [side * 0.26, -0.52, 0.09], s: [0.042, 0.042, 0.03] },
    ];
    wg.add(buildMergedParts(wParts, 0.026, true, 0x1e133f, 0.07));
    return wg;
  };
  const capeWingL = makeStarryWing(-1);
  const capeWingR = makeStarryWing(1);
  capePivot.add(capeWingL, capeWingR);
  bodyGroup.add(capePivot);

  // 4) SCULPTED ORGANIC ROUNDED STARRY HOOD (`PRIM.ico1()`), ELF EARS, CURVED GOLDEN HORNS & TRIPLE-CRESCENT TIARA!
  const headParts = [
    // Smooth faceted rounded deep-indigo hood cowl (EXACT chibi proportions — ZERO square block!)
    { g: PRIM.ico1(), c: p.robe, p: [0, 1.48, -0.02], s: [1.14, 1.06, 1.12] },
    // Soft sculpted pointed priestess hood crown peak tapering gracefully up-back
    { g: PRIM.cone(6), c: p.robeBright, p: [0, 1.92, -0.10], r: [-0.28, 0, 0], s: [0.76, 0.52, 0.76] },
    // Hood lower neck drape wrap
    { g: PRIM.cyl(8, 0.56, 0.58), c: p.robeDeep, p: [0, 1.16, -0.04], s: [1.02, 0.12, 0.98] },
    // Golden V-chevron hood trim framing the front visor opening cleanly!
    { g: PRIM.box(), c: p.trimBright, p: [-0.24, 1.66, 0.46], r: [0, 0.20, -0.44], s: [0.46, 0.088, 0.13] },
    { g: PRIM.box(), c: p.trimBright, p: [0.24, 1.66, 0.46], r: [0, -0.20, 0.44], s: [0.46, 0.088, 0.13] },
    { g: PRIM.box(), c: p.trim, p: [-0.39, 1.38, 0.41], r: [0, 0.28, -0.08], s: [0.075, 0.42, 0.11] },
    { g: PRIM.box(), c: p.trim, p: [0.39, 1.38, 0.41], r: [0, -0.28, 0.08], s: [0.075, 0.42, 0.11] },
    // Cute Pale-Peach Pointed Elf Ears peeking out cleanly from both sides of the hood! (Exact S1 detail!)
    { g: PRIM.cone(4), c: p.skin, p: [-0.62, 1.46, 0.08], r: [0.06, -0.14, 1.24], s: [0.14, 0.36, 0.11] },
    { g: PRIM.cone(4), c: p.skin, p: [0.62, 1.46, 0.08], r: [0.06, 0.14, -1.24], s: [0.14, 0.36, 0.11] },
    // Warm blush-peach chin peeking cleanly under the jet-black visor!
    { g: PRIM.box(), c: p.skin, p: [0, 1.20, 0.43], s: [0.48, 0.13, 0.18] },

    // Twin Curved Golden Crescent Horns rising gracefully from upper sides of the hood!
    { g: PRIM.box(), c: p.trim, p: [-0.38, 1.78, 0.18], r: [-0.06, 0.08, 0.46], s: [0.14, 0.28, 0.13] },
    { g: PRIM.box(), c: p.trimBright, p: [-0.46, 2.00, 0.16], r: [-0.06, 0.08, 0.04], s: [0.12, 0.26, 0.115] },
    { g: PRIM.cone(4), c: p.trimBright, p: [-0.42, 2.22, 0.15], r: [-0.05, 0.06, -0.30], s: [0.095, 0.26, 0.095] },
    { g: PRIM.box(), c: p.trim, p: [0.38, 1.78, 0.18], r: [-0.06, -0.08, -0.46], s: [0.14, 0.28, 0.13] },
    { g: PRIM.box(), c: p.trimBright, p: [0.46, 2.00, 0.16], r: [-0.06, -0.08, -0.04], s: [0.12, 0.26, 0.115] },
    { g: PRIM.cone(4), c: p.trimBright, p: [0.42, 2.22, 0.15], r: [-0.05, -0.06, 0.30], s: [0.095, 0.26, 0.095] },

    // Starry golden hood speckles + delicate downward V-stitch embroidery on hood back (exact S1 Base Back View!)
    { g: PRIM.box(), c: p.trimBright, p: [-0.055, 1.76, -0.49], r: [-0.24, 0, 0.50], s: [0.14, 0.026, 0.026] },
    { g: PRIM.box(), c: p.trimBright, p: [0.055, 1.76, -0.49], r: [-0.24, 0, -0.50], s: [0.14, 0.026, 0.026] },
    { g: PRIM.octa(), c: p.trimBright, p: [-0.24, 1.56, -0.51], s: [0.030, 0.030, 0.028] },
    { g: PRIM.octa(), c: p.trimBright, p: [0.22, 1.48, -0.53], s: [0.030, 0.030, 0.028] },
    { g: PRIM.octa(), c: p.amethystBright, p: [-0.14, 1.40, -0.54], s: [0.026, 0.026, 0.026] },
  ];

  if (ascended) {
    // ASCENDED: Ornate Golden Triple-Crescent Moon Tiara crowning the front peak of the hood!
    headParts.push(
      { g: PRIM.torus(12, 0.24), c: p.trimBright, p: [0, 1.82, 0.46], r: [0.10, 0, 0], s: [0.18, 0.18, 0.12] },
      { g: PRIM.cyl(10, 0.5, 0.5), c: p.robe, p: [0, 1.86, 0.47], r: [Math.PI / 2, 0, 0], s: [0.14, 0.05, 0.14] },
      { g: PRIM.cone(4), c: p.trimBright, p: [-0.18, 1.80, 0.44], r: [0, 0, 0.52], s: [0.08, 0.22, 0.08] },
      { g: PRIM.cone(4), c: p.trimBright, p: [0.18, 1.80, 0.44], r: [0, 0, -0.52], s: [0.08, 0.22, 0.08] }
    );
  }
  bodyGroup.add(buildMergedParts(headParts, 0.044, true, 0x1b1236, 0.06));

  // 5) Iconic Recessed Jet-Black Hood Visor + TWO Luminous Ivory-Gold Eyes + Glowing Amethyst Jewels & Shoulder Spikes!
  const visorGroup = new THREE.Group();
  visorGroup.position.set(0, 1.38, 0.43);
  const visorBox = buildMergedParts(
    [{ g: PRIM.box(), c: p.visorDark, s: [0.60, 0.32, 0.20] }],
    0.028,
    false
  );
  visorGroup.add(visorBox);
  const eyeGeo = cachedGeometry('s1_visor_eye', () => new THREE.BoxGeometry(0.135, 0.19, 0.055));
  const eyeMat = new THREE.MeshBasicMaterial({ color: p.eyes });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(sx * 0.155, 0.015, 0.115);
    eye.userData.noFlash = true;
    visorGroup.add(eye);
  }
  bodyGroup.add(visorGroup);

  const glowGroup = new THREE.Group();
  const ameMat = new THREE.MeshBasicMaterial({ color: p.amethyst });
  const ameBrightMat = new THREE.MeshBasicMaterial({ color: p.amethystBright });
  const goldGlowMat = new THREE.MeshBasicMaterial({ color: p.trimBright });

  // Radiant Chest Lunar-Crescent Amethyst Orb Brooch!
  const chestOrb = addOutline(new THREE.Mesh(PRIM.ico1(), ameMat), 0.016, INK_HEX);
  chestOrb.position.set(0, 0.91, 0.35);
  chestOrb.scale.set(0.145, 0.145, 0.085);
  const chestGlint = new THREE.Mesh(PRIM.ico1(), ameBrightMat);
  chestGlint.position.set(-0.03, 0.94, 0.39);
  chestGlint.scale.set(0.065, 0.065, 0.045);
  glowGroup.add(chestOrb, chestGlint);

  // Waist Belt Amethyst Diamond + Gauntlet Amethyst Diamonds!
  const addAmethystGem = (x, y, z, sx, sy, sz) => {
    const g = addOutline(new THREE.Mesh(PRIM.octa(), ameMat), 0.015, INK_HEX);
    g.position.set(x, y, z);
    g.scale.set(sx, sy, sz);
    const core = new THREE.Mesh(PRIM.octa(), ameBrightMat);
    core.position.set(x, y + sy * 0.12, z + sz * 0.42);
    core.scale.set(sx * 0.46, sy * 0.46, sz * 0.44);
    glowGroup.add(g, core);
  };
  addAmethystGem(0, 0.58, 0.36, 0.10, 0.125, 0.065);
  addAmethystGem(-0.62, 0.58, 0.15, 0.085, 0.115, 0.065);
  addAmethystGem(0.62, 0.58, 0.15, 0.085, 0.115, 0.065);

  if (ascended) {
    // Glowing Faceted Amethyst Crystal Shoulder Spikes atop both pauldrons (exact S1 Hero Showcase!)
    for (const sx of [-1, 1]) {
      const shCrystal = addOutline(new THREE.Mesh(PRIM.octa(), ameMat), 0.020, INK_HEX);
      shCrystal.position.set(sx * 0.58, 1.16, 0.04);
      shCrystal.rotation.set(0.06, 0, -sx * 0.48);
      shCrystal.scale.set(0.11, 0.26, 0.10);
      const shCore = new THREE.Mesh(PRIM.octa(), ameBrightMat);
      shCore.position.set(sx * 0.59, 1.18, 0.09);
      shCore.rotation.set(0.06, 0, -sx * 0.48);
      shCore.scale.set(0.055, 0.16, 0.06);
      const shSpark = new THREE.Mesh(PRIM.octa(), goldGlowMat);
      shSpark.position.set(sx * 0.54, 1.00, 0.24);
      shSpark.scale.set(0.048, 0.058, 0.04);
      glowGroup.add(shCrystal, shCore, shSpark);
    }
  }
  glowGroup.traverse((c) => {
    c.userData.noFlash = true;
  });
  bodyGroup.add(glowGroup);

  // 6) Weapon Pivots (Crossbow held naturally in right hand!)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.54, 0.72, 0.16);
  bodyGroup.add(weaponPivot);

  const offhandWeaponPivot = new THREE.Group();
  offhandWeaponPivot.position.set(-0.54, 0.72, 0.16);
  offhandWeaponPivot.visible = false;
  bodyGroup.add(offhandWeaponPivot);

  // 7) Ascended Exclusives: 7-Phase Lunar Halo + 10 Floating Amethyst Crystal Wing Shards + Lunar Phases Ground Mandala!
  let ascendedHalo = null;
  let fairyWingL = null;
  let fairyWingR = null;
  let footFlameCrown = null;
  if (ascended) {
    fairyWingL = makeBlackMoonCrystalWing(-1, p);
    fairyWingR = makeBlackMoonCrystalWing(1, p);
    const wingBaseY = 1.08;
    fairyWingL.position.set(-0.34, wingBaseY, -0.26);
    fairyWingR.position.set(0.34, wingBaseY, -0.26);
    fairyWingL.userData.baseY = wingBaseY;
    fairyWingR.userData.baseY = wingBaseY;
    bodyGroup.add(fairyWingL, fairyWingR);

    ascendedHalo = makeBlackMoonPhasesHalo(p);
    ascendedHalo.position.set(0, 1.62, -0.34);
    bodyGroup.add(ascendedHalo);

    footFlameCrown = makeBlackMoonMandala();
    root.add(footFlameCrown);
  }

  // 8B) Cast-Only Black Moon Ritual Convergence Aura (hidden in idle; blazes on BOTH Base & Ascended during Haz de la Luna Negra!)
  const umbralCastAura = new THREE.Group();
  umbralCastAura.visible = false;
  const s1GoldBright = p.trimBright || 0xffe38f;
  const s1Ame = p.amethyst || 0xc084fc;
  const ringMat = new THREE.MeshBasicMaterial({
    map: getBlackMoonMandalaTexture(true),
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const castDisc = new THREE.Mesh(
    cachedGeometry('s1_cast_vortex_disc', () => new THREE.PlaneGeometry(4.35, 4.35)),
    ringMat
  );
  castDisc.rotation.x = -Math.PI / 2;
  castDisc.position.y = 0.070;
  umbralCastAura.add(castDisc);

  const flameMatA = new THREE.MeshBasicMaterial({
    color: s1Ame,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const flameMatB = new THREE.MeshBasicMaterial({
    color: s1GoldBright,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const veilMat = new THREE.MeshBasicMaterial({
    map: getUmbralPillarVeilTexture(),
    color: 0xd8b4fe,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const castVeilCone = new THREE.Mesh(
    cachedGeometry('s1_cast_veil_cone', () => new THREE.CylinderGeometry(1.52, 0.92, 2.45, 20, 1, true)),
    veilMat
  );
  castVeilCone.position.y = 1.20;
  umbralCastAura.add(castVeilCone);

  const innerSpinRim = new THREE.Mesh(
    cachedGeometry('s1_cast_inner_spin_rim', () => new THREE.RingGeometry(0.95, 1.22, 16)),
    flameMatB
  );
  innerSpinRim.rotation.x = -Math.PI / 2;
  innerSpinRim.position.y = 0.082;
  umbralCastAura.add(innerSpinRim);

  // 6 Ascending Faceted Amethyst-Gold Starlight Prisms orbiting Seleneira during beam discharge!
  const risingShards = [];
  const s1ShardMatA = new THREE.MeshBasicMaterial({ color: 0xe9d5ff });
  const s1ShardMatB = new THREE.MeshBasicMaterial({ color: s1GoldBright });
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const sh = addOutline(new THREE.Mesh(PRIM.octa(), i % 2 === 0 ? s1ShardMatA : s1ShardMatB), 0.015, INK_HEX);
    sh.scale.set(0.10, 0.24, 0.085);
    sh.userData.baseScale = [0.10, 0.24, 0.085];
    sh.position.set(Math.cos(ang) * 1.36, 0.85, Math.sin(ang) * 1.36);
    umbralCastAura.add(sh);
    risingShards.push(sh);
  }

  umbralCastAura.traverse((c) => {
    c.userData.noFlash = true;
  });
  umbralCastAura.userData = { ringMat, flameMatA, flameMatB, veilMat, innerSpinRim, risingShards };
  root.add(umbralCastAura);

  // Paralysis icon placeholder
  const paralysisIcon = new THREE.Group();
  paralysisIcon.position.set(0, 2.55, 0);
  paralysisIcon.visible = false;
  root.add(paralysisIcon);

  root.userData.skinId = skin.id;
  root.userData.ascendedVisual = Boolean(ascended);

  return {
    root,
    bodyGroup,
    weaponPivot,
    offhandWeaponPivot,
    leftLeg,
    rightLeg,
    auraRing,
    shadowBlob,
    ascendedHalo,
    footFlameCrown,
    umbralCastAura,
    capePivot,
    capeLowerPivot,
    capeWingL,
    capeWingR,
    runeOrbGroup: null,
    runeOrbGroup2: null,
    dualFuryAura: null,
    fairyWingL,
    fairyWingR,
    paralysisIcon,
    skinId: skin.id,
  };
}

/**
 * Builds Seleneira S1 Weapon ("Ballesta-Arpón de la Luna Negra" / `wskin_seleneira_eclipse`):
 * Matches "WEAPON: BLACK MOON RAILBOW CROSSBOW" in `seleneira_prop_s1_1798472707964.jpg` 1-to-1!
 * - Sculpted obsidian-indigo stock with golden butt-cap, ergonomic grip & twin rail channel
 * - Sweeping double-curved obsidian bow limbs edged in lunar gold + sharp golden recurve tips
 * - Taut glowing golden-lavender bowstring + glowing faceted amethyst core (`crystalFloat` with preserved `baseScale`)
 * - Loaded glowing Amethyst-Gold Crescent Bolt ready on the upper rail!
 */
function buildSeleneiraBlackMoonCrossbowMesh(isEvolved = false) {
  const g = new THREE.Group();
  const sc = isEvolved ? 1.12 : 1.0;

  const obsidian = 0x1d1636;
  const obsidianLight = 0x33275c;
  const gold = 0xf5c451;
  const goldBright = 0xffe38f;
  const goldDeep = 0xc9922b;
  const amethyst = 0xc084fc;
  const amethystBright = 0xf3e8ff;

  const bodyParts = [
    // 1) Sculpted Obsidian Crossbow Stock, Butt-Cap & Pistol Grip
    { g: PRIM.box(), c: obsidian, p: [0, 0.02, -0.06], s: [0.16, 0.17, 0.44] },
    { g: PRIM.box(), c: gold, p: [0, 0.01, -0.29], s: [0.18, 0.21, 0.08] },
    { g: PRIM.box(), c: obsidianLight, p: [0, -0.14, -0.02], r: [0.26, 0, 0], s: [0.12, 0.26, 0.14] },
    { g: PRIM.box(), c: goldDeep, p: [0, -0.26, -0.06], s: [0.14, 0.06, 0.16] },
    // 2) Twin Astral Rail Barrel & Golden Side Trim Flanges
    { g: PRIM.box(), c: obsidian, p: [0, 0.05, 0.46], s: [0.22, 0.16, 0.88] },
    { g: PRIM.box(), c: gold, p: [-0.115, 0.09, 0.48], s: [0.05, 0.075, 0.86] },
    { g: PRIM.box(), c: gold, p: [0.115, 0.09, 0.48], s: [0.05, 0.075, 0.86] },
    { g: PRIM.box(), c: goldBright, p: [0, 0.05, 0.90], s: [0.28, 0.19, 0.12] },
    // 3) Sweeping Double-Curved Recurve Crossbow Limbs (Obsidian + Thick Lunar-Gold Outer Trim!)
    // Inner swept wing limbs
    { g: PRIM.box(), c: obsidianLight, p: [-0.30, 0.05, 0.72], r: [0, 0.56, 0], s: [0.46, 0.11, 0.14] },
    { g: PRIM.box(), c: gold, p: [-0.31, 0.06, 0.79], r: [0, 0.56, 0], s: [0.46, 0.068, 0.065] },
    { g: PRIM.box(), c: obsidianLight, p: [0.30, 0.05, 0.72], r: [0, -0.56, 0], s: [0.46, 0.11, 0.14] },
    { g: PRIM.box(), c: gold, p: [0.31, 0.06, 0.79], r: [0, -0.56, 0], s: [0.46, 0.068, 0.065] },
    // Outer recurve sweeping bow tips (curving back toward user with golden points!)
    { g: PRIM.box(), c: obsidian, p: [-0.56, 0.05, 0.48], r: [0, 1.02, 0], s: [0.38, 0.095, 0.12] },
    { g: PRIM.box(), c: goldBright, p: [-0.59, 0.06, 0.51], r: [0, 1.02, 0], s: [0.38, 0.06, 0.055] },
    { g: PRIM.cone(4), c: goldBright, p: [-0.66, 0.05, 0.28], r: [-Math.PI / 2, 0, 0.42], s: [0.09, 0.22, 0.09] },
    { g: PRIM.box(), c: obsidian, p: [0.56, 0.05, 0.48], r: [0, -1.02, 0], s: [0.38, 0.095, 0.12] },
    { g: PRIM.box(), c: goldBright, p: [0.59, 0.06, 0.51], r: [0, -1.02, 0], s: [0.38, 0.06, 0.055] },
    { g: PRIM.cone(4), c: goldBright, p: [0.66, 0.05, 0.28], r: [-Math.PI / 2, 0, -0.42], s: [0.09, 0.22, 0.09] },
    // Loaded Crescent Bolt Shaft & Golden Collar resting in rail channel
    { g: PRIM.cyl(6), c: 0x2a1c4f, p: [0, 0.13, 0.62], r: [Math.PI / 2, 0, 0], s: [0.055, 0.86, 0.055] },
    { g: PRIM.box(), c: goldBright, p: [0, 0.13, 0.98], s: [0.17, 0.065, 0.08] },
  ];

  if (isEvolved) {
    // Lv.5 Evolved Crossbow: Secondary golden lunar stabilizer arcs framing the limb joints!
    bodyParts.push(
      { g: PRIM.cone(4), c: goldBright, p: [-0.36, 0.12, 0.86], r: [0, 0.4, 0.85], s: [0.08, 0.24, 0.07] },
      { g: PRIM.cone(4), c: goldBright, p: [0.36, 0.12, 0.86], r: [0, -0.4, -0.85], s: [0.08, 0.24, 0.07] }
    );
  }
  const bodyMesh = buildMergedParts(bodyParts, 0.028, true, 0x24164a, 0.08);
  bodyMesh.scale.setScalar(sc);
  g.add(bodyMesh);

  // 4) Taut Glowing Golden-Lavender Astral Bowstring (Left & Right halves meeting cleanly at nock!)
  const strMat = new THREE.MeshBasicMaterial({ color: goldBright });
  const strL = new THREE.Mesh(PRIM.box(), strMat);
  strL.position.set(-0.32 * sc, 0.08 * sc, 0.26 * sc);
  strL.rotation.y = 0.06;
  strL.scale.set(0.66 * sc, 0.028 * sc, 0.028 * sc);
  strL.userData.noFlash = true;
  const strR = new THREE.Mesh(PRIM.box(), strMat);
  strR.position.set(0.32 * sc, 0.08 * sc, 0.26 * sc);
  strR.rotation.y = -0.06;
  strR.scale.set(0.66 * sc, 0.028 * sc, 0.028 * sc);
  strR.userData.noFlash = true;
  g.add(strL, strR);

  // 5) Glowing Faceted Amethyst Core Gem seated in the upper receiver (`crystalFloat` with preserved `baseScale`!)
  const crystalFloat = addOutline(
    new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: amethyst })),
    0.018,
    INK_HEX
  );
  crystalFloat.position.set(0, 0.21 * sc, 0.34 * sc);
  crystalFloat.scale.set(0.11 * sc, 0.11 * sc, 0.19 * sc);
  crystalFloat.userData.baseY = 0.21 * sc;
  crystalFloat.userData.baseScale = [0.11 * sc, 0.11 * sc, 0.19 * sc];
  crystalFloat.userData.noFlash = true;
  const crystalCore = new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: amethystBright }));
  crystalCore.scale.set(0.55, 0.55, 0.65);
  crystalCore.userData.noFlash = true;
  crystalFloat.add(crystalCore);
  g.add(crystalFloat);

  // 6) Loaded Luminous Amethyst-White Crescent Bolt Spearhead extending cleanly past the rail tip (`muzzleCore`)!
  const muzzleCore = addOutline(
    new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: amethyst })),
    0.022,
    INK_HEX
  );
  muzzleCore.position.set(0, 0.13 * sc, 1.18 * sc);
  muzzleCore.scale.set(0.16 * sc, 0.075 * sc, 0.32 * sc);
  muzzleCore.userData.baseScale = [0.16 * sc, 0.075 * sc, 0.32 * sc];
  muzzleCore.userData.noFlash = true;
  const boltTipGlow = new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: amethystBright }));
  boltTipGlow.scale.set(0.62, 0.72, 0.75);
  boltTipGlow.userData.noFlash = true;
  muzzleCore.add(boltTipGlow);
  g.add(muzzleCore);

  g.userData.crystalFloat = crystalFloat;
  g.userData.muzzleCore = muzzleCore;
  return g;
}

// ==================== NYXARIO STORE SKIN · ASESINO DE LA CORONA UMBRÍA (CONCEPTO N1) ====================

/**
 * Builds Nyxario N1 Iconic Asymmetric Spiked Dark-Eclipse Crescent Moon Halo!
 * Exact 1-to-1 match to `nyxario_prop_n1_1798472781416.jpg` (Hero Showcase & Back View):
 * - Sweeping dark-obsidian crescent arc hugging the right side & crown of his hood
 * - Luminous inner champagne-gold & rose-magenta eclipse corona rim
 * - 4 razor-sharp obsidian-gold spikes jutting along the outer crescent edge
 * - Tagged `fixedSpireBackHalo = true` so the crescent stays regally angled while subtle embers orbit!
 */
function makeUmbralCrescentHalo(p) {
  const halo = new THREE.Group();
  const obsidian = p.armorDark || 0x1a0e2e;
  const plum = p.hood || 0x4b3274;
  const gold = p.trim || 0xf5c451;
  const goldBright = p.trimBright || 0xffe89c;
  const magenta = p.magenta || 0xec4899;
  const magentaBright = p.magentaBright || 0xff8ad0;
  const magentaCore = p.magentaCore || 0xffddf4;

  // 1) True Sculpted Tapered Crescent Moon Body (thick bold spine pinching cleanly to razor-sharp lunar horns!)
  const aStart = -0.82;
  const aEnd = 2.04;
  const steps = 28;
  const makeCrescentGeo = (key, rOuter, maxThick, thickExp, depth, bevel = 0.022) =>
    cachedGeometry(key, () => {
      const sh = new THREE.Shape();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = aStart + (aEnd - aStart) * u;
        const x = Math.cos(a) * rOuter;
        const y = Math.sin(a) * rOuter;
        if (i === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const u = i / steps;
        const a = aStart + (aEnd - aStart) * u;
        const bulge = Math.sin(u * Math.PI);
        const rIn = rOuter - maxThick * Math.pow(Math.max(0, bulge), thickExp);
        sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      }
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, {
        depth,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel * 0.85,
        bevelSegments: 2,
        curveSegments: 10,
      });
      geo.translate(0, 0, -depth / 2);
      return geo;
    });

  // Outer sculpted twilight-plum crescent moon with crisp bevel & comic-ink outline
  const crescentBodyGeo = makeCrescentGeo('n1_v2_crescent_body', 0.90, 0.25, 0.76, 0.082, 0.024);
  const crescentBody = addOutline(
    new THREE.Mesh(crescentBodyGeo, makeToonMat(plum, magenta, 0.14)),
    0.026,
    INK_HEX
  );

  // Embossed obsidian-violet inner lunar groove running cleanly down the spine (front & back jewelry detail!)
  const crescentGrooveGeo = makeCrescentGeo('n1_v2_crescent_groove', 0.84, 0.12, 0.85, 0.118, 0.008);
  const crescentGroove = new THREE.Mesh(crescentGrooveGeo, makeToonMat(obsidian, plum, 0.10));

  // Blazing Tapered Champagne-Gold & Rose Inner Crescent Filament hugging the concave curve!
  const innerArcGeo = cachedGeometry('n1_v2_crescent_inner_gold', () => {
    const sh = new THREE.Shape();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = aStart + (aEnd - aStart) * u;
      const bulge = Math.sin(u * Math.PI);
      const rOut = 0.90 - 0.175 * Math.pow(Math.max(0, bulge), 0.76);
      const x = Math.cos(a) * rOut;
      const y = Math.sin(a) * rOut;
      if (i === 0) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const a = aStart + (aEnd - aStart) * u;
      const bulge = Math.sin(u * Math.PI);
      const rIn = 0.90 - 0.268 * Math.pow(Math.max(0, bulge), 0.72);
      sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
    }
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.125, bevelEnabled: false });
    geo.translate(0, 0, -0.0625);
    return geo;
  });
  const innerGoldArc = new THREE.Mesh(innerArcGeo, new THREE.MeshBasicMaterial({ color: goldBright }));

  // Soft radiant rose-magenta outer & inner lunar eclipse backlight halo
  const crescentGlowGeo = makeCrescentGeo('n1_v2_crescent_glow', 0.96, 0.34, 0.68, 0.02, 0);
  const crescentGlow = new THREE.Mesh(
    crescentGlowGeo,
    new THREE.MeshBasicMaterial({
      color: magentaBright,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  crescentGlow.position.z = -0.055;

  // 2) 5 Sculpted Faceted Lunar Eclipse Spikes along the Outer Rim (2 Hero Long Spikes + 3 Medium Barbs!)
  const spikeSpecs = [
    { u: 0.18, len: 0.22, w: 0.11 },
    { u: 0.37, len: 0.40, w: 0.16 }, // Hero spike 1 (outer-right)
    { u: 0.56, len: 0.25, w: 0.12 },
    { u: 0.73, len: 0.38, w: 0.15 }, // Hero spike 2 (top-right!)
    { u: 0.88, len: 0.19, w: 0.10 },
  ];
  const spikeParts = [];
  for (let i = 0; i < spikeSpecs.length; i++) {
    const sp = spikeSpecs[i];
    const a = aStart + (aEnd - aStart) * sp.u;
    const rad = 0.87 + sp.len * 0.42;
    // Beveled dark-plum lunar spike body
    spikeParts.push(
      {
        g: PRIM.cone(4),
        c: plum,
        p: [Math.cos(a) * rad, Math.sin(a) * rad, 0],
        r: [0, 0, a - Math.PI / 2],
        s: [sp.w, sp.len, 0.095],
      },
      // Raised champagne-gold central spine ridge + luminous rose-magenta core flare
      {
        g: PRIM.cone(4),
        c: goldBright,
        p: [Math.cos(a) * (rad + sp.len * 0.08), Math.sin(a) * (rad + sp.len * 0.08), 0],
        r: [0, 0, a - Math.PI / 2],
        s: [sp.w * 0.46, sp.len * 0.82, 0.115],
      }
    );
  }
  const spikesMesh = buildMergedParts(spikeParts, 0.022, false, magenta, 0.20);

  // Real 4-Layer Cut Rose-Amethyst Gemstone Crystals mounted cleanly at each of the 5 Lunar Eclipse Spike roots!
  for (let i = 0; i < spikeSpecs.length; i++) {
    const sp = spikeSpecs[i];
    const a = aStart + (aEnd - aStart) * sp.u;
    const isHero = i === 1 || i === 3;
    const cGem = makeCutRoseCrystal(isHero ? 0.088 : 0.068, isHero ? 0.125 : 0.095, 0.072, 0.014);
    cGem.position.set(Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0);
    cGem.rotation.z = a - Math.PI / 2;
    halo.add(cGem);
  }

  // Subtle orbiting rose-gold eclipse starlight motes drifting cleanly inside (`innerSpinRing`)
  const innerSpinRing = new THREE.Group();
  const starGeo = cachedGeometry('n1_v2_halo_star', () => new THREE.OctahedronGeometry(0.048, 0));
  const starMatA = new THREE.MeshBasicMaterial({ color: goldBright });
  const starMatB = new THREE.MeshBasicMaterial({ color: magentaCore });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const st = new THREE.Mesh(starGeo, i % 2 === 0 ? starMatA : starMatB);
    st.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0.02);
    st.scale.set(0.75, 1.35, 0.75);
    innerSpinRing.add(st);
  }

  halo.add(crescentGlow, crescentBody, crescentGroove, innerGoldArc, spikesMesh, innerSpinRing);

  // 3) LIVING UMBRAL ECLIPSE CAST-ANIMATION RIG (`eclipseCastFX`) — 100% CLEAN IN IDLE, ROARS ON ABILITY CAST!
  const coronaAuraMesh = new THREE.Group();
  const coronaAuraMat = new THREE.MeshBasicMaterial({
    map: getUmbralCoronaMandalaTexture(true),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coronaSideMat = new THREE.MeshBasicMaterial({
    map: getUmbralCoronaMandalaTexture(true),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraPlaneGeo = cachedGeometry('n1_cast_halo_aura_plane', () => new THREE.PlaneGeometry(2.68, 2.68));
  const auraFront = new THREE.Mesh(auraPlaneGeo, coronaAuraMat);
  auraFront.position.z = -0.08;
  const auraSideL = new THREE.Mesh(auraPlaneGeo, coronaSideMat);
  auraSideL.rotation.y = 0.58;
  const auraSideR = new THREE.Mesh(auraPlaneGeo, coronaSideMat);
  auraSideR.rotation.y = -0.58;
  coronaAuraMesh.add(auraFront, auraSideL, auraSideR);
  halo.add(coronaAuraMesh);

  // Pitch-Black Umbral Eclipse Singularity Core + Blazing Rose-Magenta & Champagne-Gold Corona Rings!
  const eclipseSingularity = new THREE.Group();
  eclipseSingularity.visible = false;
  const darkVoidDisk = new THREE.Mesh(
    cachedGeometry('n1_cast_umbral_void_disk', () => new THREE.CylinderGeometry(0.56, 0.56, 0.14, 28)),
    new THREE.MeshBasicMaterial({ color: 0x090214 })
  );
  darkVoidDisk.rotation.x = Math.PI / 2;
  const eclipseDiamondMat = new THREE.MeshBasicMaterial({
    color: goldBright,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const goldEclipseRim = new THREE.Mesh(
    cachedGeometry('n1_cast_gold_rim', () => new THREE.TorusGeometry(0.59, 0.095, 10, 32)),
    eclipseDiamondMat
  );
  const roseEclipseRim = new THREE.Mesh(
    cachedGeometry('n1_cast_rose_rim', () => new THREE.TorusGeometry(0.71, 0.078, 10, 32)),
    new THREE.MeshBasicMaterial({
      color: magentaBright,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const flareDiamond = new THREE.Mesh(
    cachedGeometry('n1_cast_flare_star', () => new THREE.OctahedronGeometry(0.18, 0)),
    eclipseDiamondMat
  );
  flareDiamond.position.set(0, 0.62, 0.04);
  flareDiamond.scale.set(1.2, 1.8, 1.0);
  eclipseSingularity.add(darkVoidDisk, goldEclipseRim, roseEclipseRim, flareDiamond);
  halo.add(eclipseSingularity);

  // 6 Crossed 3D Scythe-Blade Rose-Magenta & Gold Slash Rays erupting behind Nyxario!
  const eclipseRays = new THREE.Group();
  eclipseRays.visible = false;
  const rayMatGold = new THREE.MeshBasicMaterial({
    color: goldBright,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rayMatViolet = new THREE.MeshBasicMaterial({
    color: magenta,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scytheRayGeo = cachedGeometry('n1_cast_scythe_ray', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.56);
    sh.lineTo(0.14, 1.06);
    sh.lineTo(0.05, 1.98);
    sh.lineTo(-0.08, 1.12);
    sh.closePath();
    return new THREE.ShapeGeometry(sh);
  });
  for (let i = 0; i < 6; i++) {
    const ray = new THREE.Mesh(scytheRayGeo, i % 2 === 0 ? rayMatViolet : rayMatGold);
    ray.rotation.z = (i / 6) * Math.PI * 2;
    eclipseRays.add(ray);
    if (i % 2 === 0) {
      const sideRay = new THREE.Mesh(scytheRayGeo, rayMatGold);
      sideRay.rotation.z = (i / 6) * Math.PI * 2;
      sideRay.rotation.y = Math.PI / 2;
      eclipseRays.add(sideRay);
    }
  }
  halo.add(eclipseRays);

  // Twin Orbiting 3D Rose-Gold Razor Shadow-Crescents + 4 Cut Rose Crystals circling the cast halo!
  const orbitingCrescents = new THREE.Group();
  orbitingCrescents.visible = false;
  const miniUmbralCresGeo = makeCrescentGeo('n1_cast_orbit_crescent', 0.28, 0.10, 0.78, 0.055, 0.012);
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI;
    const cm = addOutline(new THREE.Mesh(miniUmbralCresGeo, new THREE.MeshBasicMaterial({ color: goldBright })), 0.014, INK_HEX);
    cm.position.set(Math.cos(a) * 1.16, Math.sin(a) * 1.16, 0.06);
    cm.rotation.z = a;
    orbitingCrescents.add(cm);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const cg = makeCutRoseCrystal(0.095, 0.165, 0.075, 0.013);
    cg.position.set(Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0.06);
    cg.rotation.z = a - Math.PI / 2;
    orbitingCrescents.add(cg);
  }
  halo.add(orbitingCrescents);

  // Expanding Rose-Gold Vertical Shockwave Ring pulsing off Nyxario's back!
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: magentaBright,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const eclipseShockRing = new THREE.Mesh(
    cachedGeometry('n1_cast_back_shockring', () => new THREE.TorusGeometry(0.76, 0.076, 10, 34)),
    shockRingMat
  );
  eclipseShockRing.visible = false;
  halo.add(eclipseShockRing);

  halo.userData.fixedSpireBackHalo = true;
  halo.userData.innerSpinRing = innerSpinRing;
  halo.userData.baseY = 1.74;
  halo.userData.eclipseCastFX = {
    coronaAuraMesh,
    coronaAuraMat,
    coronaSideMat,
    idleAuraOpacity: 0.0,
    idleSideOpacity: 0.0,
    eclipseSingularity,
    eclipseDiamondMat,
    eclipseRays,
    rayMatGold,
    rayMatViolet,
    orbitingCrescents,
    eclipseShockRing,
    shockRingMat,
  };
  halo.traverse((c) => {
    c.userData.noFlash = true;
  });
  return halo;
}

/**
 * Shared 4-Layer Cut Rose-Amethyst Gemstone Crystal Builder (Seleneira S1 / Vulkanox v2 Gemstone Standard!):
 * Symmetric front-and-back multi-faceted refraction depth:
 * 1) Pale rose-lilac cut diamond outer shell w/ crisp comic ink outline
 * 2) Rich vibrant rose-magenta faceted gemstone heart
 * 3) Deep royal plum-violet root shadow bevel
 * 4) Pure-white diamond edge specular highlight glint!
 */
const _cutRoseOuterMat = new THREE.MeshBasicMaterial({ color: 0xffdff5 });
const _cutRoseMidMat = new THREE.MeshBasicMaterial({ color: 0xec4899 });
const _cutRoseDeepMat = new THREE.MeshBasicMaterial({ color: 0x6b1058 });
const _cutRoseSpecMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
function makeCutRoseCrystal(sx, sy, sz, outlineW = 0.017) {
  const grp = new THREE.Group();
  const shell = addOutline(new THREE.Mesh(PRIM.octa(), _cutRoseOuterMat), outlineW, INK_HEX);
  shell.scale.set(sx, sy, sz);
  const heart = new THREE.Mesh(PRIM.octa(), _cutRoseMidMat);
  heart.position.set(0, -sy * 0.03, 0);
  heart.scale.set(sx * 0.76, sy * 0.84, sz * 1.16);
  const rootBevel = new THREE.Mesh(PRIM.octa(), _cutRoseDeepMat);
  rootBevel.position.set(0, -sy * 0.30, 0);
  rootBevel.scale.set(sx * 0.54, sy * 0.48, sz * 1.24);
  const glint = new THREE.Mesh(PRIM.octa(), _cutRoseSpecMat);
  glint.position.set(-sx * 0.16, sy * 0.24, 0);
  glint.scale.set(sx * 0.28, sy * 0.56, sz * 1.32);
  grp.add(shell, heart, rootBevel, glint);
  grp.traverse((c) => {
    c.userData.noFlash = true;
  });
  return grp;
}

/**
 * Builds one Ascended Nyxario N1 Living Shadow-Flame & Cut-Crystal Wing (`isUmbralFlameWing` v3)!
 * Exact 1-to-1 match to `nyxario_prop_n1_1798472781416.jpg`:
 * - Sculpted curved golden upper wing-bone arch + elbow spur studded with 3 real 4-layer cut rose-amethyst crystals!
 * - Curved 3D volumetric Living Shadow-Flame wing plumes mapped with 512x512 `getUmbralShadowFlameWingTexture()`
 *   (smoky obsidian-violet heart -> blazing rose-magenta fire -> incandescent peach-gold licking tips!) + a second
 *   out-of-phase flickering additive fire-tongue plume so the wings visibly burn like real fire even in idle!
 * - 4 REAL 4-layer Cut Faceted Rose-Amethyst Shadow-Crystals + golden 4-point starlight motes floating past the flame tips!
 * - Roaring double-layer additive wildfire blaze igniting ONLY on Nyxario himself during Reflejo Umbrío cast!
 */
function makeUmbralFlameWing(side, p) {
  const pivot = new THREE.Group();
  const mirrorGroup = new THREE.Group();
  if (side < 0) mirrorGroup.rotation.y = Math.PI;
  pivot.add(mirrorGroup);

  const gold = p.trim || 0xf5c451;
  const goldBright = p.trimBright || 0xffe89c;

  // 1) Sculpted Curved Golden Wing-Bone Upper Arch Spine (`ExtrudeGeometry`) studded with 3 Cut Rose Crystals!
  const boneGeo = cachedGeometry('n1_v3_wing_bone', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0.0, -0.02);
    sh.quadraticCurveTo(0.24, 0.08, 0.46, 0.30);
    // Sharp ornate upward bone claw spur at wing elbow
    sh.lineTo(0.47, 0.60);
    sh.quadraticCurveTo(0.56, 0.48, 0.58, 0.39);
    // Sweeping curved upper bone arc toward blazing tip
    sh.quadraticCurveTo(0.78, 0.57, 1.00, 0.84);
    sh.quadraticCurveTo(0.80, 0.75, 0.54, 0.51);
    sh.quadraticCurveTo(0.26, 0.25, -0.02, 0.11);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: 0.082,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 2,
      curveSegments: 10,
    });
    geo.translate(0, 0, -0.041);
    return geo;
  });
  const boneMesh = addOutline(new THREE.Mesh(boneGeo, makeToonMat(gold, goldBright, 0.24)), 0.020, INK_HEX);

  // 3 Real Cut Rose-Amethyst Gemstones inlaid cleanly along the golden upper wing arch!
  const archCrystals = [
    { p: [0.22, 0.14, 0], rz: -0.78, s: [0.068, 0.105, 0.068] },
    { p: [0.51, 0.39, 0], rz: -0.58, s: [0.082, 0.135, 0.075] },
    { p: [0.78, 0.64, 0], rz: -0.68, s: [0.064, 0.100, 0.064] },
  ];
  for (let i = 0; i < archCrystals.length; i++) {
    const ac = archCrystals[i];
    const gem = makeCutRoseCrystal(ac.s[0], ac.s[1], ac.s[2], 0.013);
    gem.position.set(ac.p[0], ac.p[1], ac.p[2]);
    gem.rotation.z = ac.rz;
    mirrorGroup.add(gem);
  }

  // 2) Smoothly S-Curved 3D Volumetric Shadow-Flame Wing Surface (organic 3D wing sweep — NEVER flat cardboard!)
  const curvedWingGeo = cachedGeometry('n1_v3_curved_flame_wing_surf', () => {
    const w = 1.92;
    const h = 1.66;
    const geo = new THREE.PlaneGeometry(w, h, 12, 8);
    // Shift so root is at x = 0.02, vertically centered near y = 0.24 (matches texture origin u=0.04, v=0.56!)
    geo.translate(w * 0.5, 0.26, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const u = Math.max(0, Math.min(1, x / w));
      // Graceful S-curve sweeping backward then flaring gently outward at the blazing flame tips!
      const zCurve = -Math.sin(u * Math.PI * 0.85) * 0.22 + Math.pow(u, 2.2) * 0.10 + Math.cos(y * 2.1) * 0.045 * u;
      pos.setZ(i, zCurve);
    }
    geo.computeVertexNormals();
    return geo;
  });

  const wingTex = getUmbralShadowFlameWingTexture();
  // Primary Living Painted Shadow-Flame Wing Plume (smoky obsidian-violet -> rose-magenta -> incandescent peach-gold!)
  const flameOuterMesh = new THREE.Mesh(
    curvedWingGeo,
    new THREE.MeshBasicMaterial({
      map: wingTex,
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  flameOuterMesh.position.set(0.0, 0.0, -0.02);

  // Secondary Out-of-Phase Flickering Additive Fire-Tongue Layer (gives unmistakable living burning fire motion!)
  const flameLayer2Mesh = new THREE.Mesh(
    curvedWingGeo,
    new THREE.MeshBasicMaterial({
      map: wingTex,
      color: 0xffc6e8,
      transparent: true,
      opacity: 0.50,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  flameLayer2Mesh.position.set(0.03, 0.03, -0.055);
  flameLayer2Mesh.rotation.x = 0.14;

  // 3) 4 REAL 4-Layer Cut Faceted Rose-Amethyst Shadow-Crystals floating past the burning wingtips + Golden Sparks!
  const crystalSpecs = [
    { pos: [1.52, 0.92, -0.10], rotZ: -0.82, wid: 0.145, len: 0.54, ph: 0.1 }, // Upper soaring cut crystal
    { pos: [1.74, 0.34, -0.14], rotZ: -1.32, wid: 0.130, len: 0.48, ph: 1.4 }, // Outer mid cut crystal
    { pos: [1.44, -0.20, -0.12], rotZ: -1.78, wid: 0.115, len: 0.42, ph: 2.7 }, // Lower sweeping cut crystal
    { pos: [1.06, 0.96, -0.08], rotZ: -0.54, wid: 0.100, len: 0.36, ph: 3.9 }, // High crown satellite sliver
  ];
  const goldSparkMat = new THREE.MeshBasicMaterial({ color: goldBright });
  const floatingEmbers = [];
  for (let i = 0; i < crystalSpecs.length; i++) {
    const cs = crystalSpecs[i];
    const cGrp = makeCutRoseCrystal(cs.wid, cs.len * 0.52, 0.072, 0.018);
    cGrp.position.set(cs.pos[0], cs.pos[1], cs.pos[2]);
    cGrp.rotation.set(0.05, -0.12, cs.rotZ);
    // Tiny golden starlight mote twinkling off each cut crystal tip!
    const mote = new THREE.Mesh(PRIM.octa(), goldSparkMat);
    mote.position.set(0.06, cs.len * 0.56, 0.03);
    mote.scale.set(0.042, 0.066, 0.042);
    cGrp.add(mote);
    cGrp.userData.basePos = cs.pos;
    cGrp.userData.phase = cs.ph;
    mirrorGroup.add(cGrp);
    floatingEmbers.push(cGrp);
  }

  // 4) Hidden Additive Roaring Wildfire Blaze Layers (ignite ONLY on Nyxario himself during Reflejo Umbrío cast surge!)
  const flameBlazeMesh = new THREE.Mesh(
    curvedWingGeo,
    new THREE.MeshBasicMaterial({
      map: wingTex,
      color: 0xff3ba0,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  flameBlazeMesh.position.set(0.04, 0.04, 0.02);
  flameBlazeMesh.rotation.x = -0.16;
  flameBlazeMesh.visible = false;

  const flameCoreBlaze = new THREE.Mesh(
    curvedWingGeo,
    new THREE.MeshBasicMaterial({
      map: wingTex,
      color: 0xffbe55,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  flameCoreBlaze.position.set(0.02, 0.02, -0.09);
  flameCoreBlaze.rotation.x = 0.22;
  flameCoreBlaze.visible = false;

  mirrorGroup.add(flameOuterMesh, flameLayer2Mesh, boneMesh, flameBlazeMesh, flameCoreBlaze);
  pivot.traverse((c) => {
    c.userData.noFlash = true;
  });
  pivot.userData.isUmbralFlameWing = true;
  pivot.userData.flameOuterMesh = flameOuterMesh;
  pivot.userData.flameLayer2Mesh = flameLayer2Mesh;
  pivot.userData.flameBlazeMesh = flameBlazeMesh;
  pivot.userData.flameCoreBlaze = flameCoreBlaze;
  pivot.userData.floatingEmbers = floatingEmbers;
  pivot.userData.baseY = 1.04;
  return pivot;
}

/**
 * Builds Nyxario N1 Ascended Swirling Magenta-Gold Umbral Flame Ground Seal beneath his boots!
 */
function makeUmbralCoronaMandala() {
  const grp = new THREE.Group();
  grp.position.y = 0.054;
  const disc = new THREE.Mesh(
    cachedGeometry('n1_mandala_idle_plane', () => new THREE.PlaneGeometry(2.50, 2.50)),
    new THREE.MeshBasicMaterial({
      map: getUmbralCoronaMandalaTexture(false),
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  grp.add(disc);
  grp.userData.isMandala = true;
  grp.traverse((c) => {
    c.userData.noFlash = true;
  });
  return grp;
}

/**
 * Builds Nyxario Concept N1 ("Asesino de la Corona Umbría") 1-to-1 Sculpted 3D God Model (v2 Masterpiece)!
 * Faithfully matches approved sheet `nyxario_prop_n1_1798472781416.jpg` under `aog-3d-character-design`:
 * - Vertex-sculpted smooth peaked twilight-plum Assassin Hood with concave recessed interior, continuous
 *   sculpted curved golden cowl arch (zero floating box sticks!), draped rear cloth fold, and twin curved horns.
 * - Deeply recessed pitch-black shadow face with soft glowing warm cream-rose chibi eyes tucked cleanly INSIDE the hood!
 * - Base Form: Seamless draped hood-cowl neck wrap extending continuously (zero gaps!) into a sculpted curved
 *   forked swallowtail cloth tail animated with fluid wind-wave physics (`isSideScarf`).
 * - Ascended Form: Blazing Black-Sun Eclipse Chest Core, comic-outlined magenta jewels, Split Twin-Tail Flaming
 *   Cloak, Detailed Tapered Spiked Crescent Moon Halo, Organic Billowing Shadow-Flame Wings, and Swirling Ground Seal!
 */
function buildNyxarioUmbralCoronaModel(ascended, skin) {
  const p = skin.palette;
  const hood = p.hood || 0x463268;
  const hoodLight = p.hoodLight || 0x5d4585;
  const hoodDark = p.hoodDark || 0x2b1d45;
  const armor = p.cloak || 0x221736;
  const armorDark = p.armorDark || 0x140d22;
  const gold = p.trim || 0xf5c451;
  const goldBright = p.trimBright || 0xffe596;
  const magenta = p.magenta || 0xec4899;
  const magentaBright = p.magentaBright || 0xff7bc4;
  const magentaCore = p.magentaCore || 0xffd9f0;

  const tabardGeo = getPointedTabardGeo();
  const capeGeo = getCapeDrapeGeo();
  const featherGeo = getFeatherBladeGeo();

  const root = new THREE.Group();

  // 1) Foot shadow ring + luminous Umbral Corona aura ring
  const footMat = new THREE.MeshBasicMaterial({
    map: getFootRingTexture(ascended ? '#f5c451' : '#ec4899', '#140c22'),
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(
    cachedGeometry('god_foot_disc', () => new THREE.PlaneGeometry(1.52, 1.52)),
    footMat
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.035;
  shadowBlob.userData.noFlash = true;
  root.add(shadowBlob);

  const auraRing = new THREE.Mesh(
    cachedGeometry('god_aura_plane', () => new THREE.PlaneGeometry(2.36, 2.36)),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(ascended ? '#ec4899' : '#f5c451'),
      transparent: true,
      opacity: ascended ? 0.56 : 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.044;
  auraRing.userData.noFlash = true;
  root.add(auraRing);

  // Ascended Swirling Umbral Flame Ground Seal beneath boots
  let footFlameCrown = null;
  if (ascended) {
    footFlameCrown = makeUmbralCoronaMandala();
    root.add(footFlameCrown);
  }

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 2) Sculpted Contoured Obsidian-Plum Assassin Legs & Golden-Toed Boots (`PRIM.cyl(8)` + `PRIM.ico1()`)
  const makeLeg = (xOff) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.42, 0);
    const parts = [
      { g: PRIM.cyl(8, 0.44, 0.40), c: armorDark, p: [0, 0.02, 0], s: [0.32, 0.24, 0.32] },
      { g: PRIM.cyl(8, 0.40, 0.46), c: hood, p: [0, -0.15, 0.02], s: [0.33, 0.22, 0.35] },
      { g: PRIM.octa(), c: gold, p: [0, -0.04, 0.18], s: [0.15, 0.18, 0.08] },
      { g: PRIM.cyl(8, 0.44, 0.50), c: armor, p: [0, -0.29, 0.05], s: [0.35, 0.16, 0.45] },
      { g: PRIM.cyl(8, 0.48, 0.48), c: gold, p: [0, -0.21, 0.03], s: [0.35, 0.05, 0.37] },
      { g: PRIM.ico1(), c: gold, p: [0, -0.30, 0.23], s: [0.23, 0.11, 0.16] },
    ];
    leg.add(buildMergedParts(parts, 0.032, true, 0x1a0d2b, 0.05));
    if (ascended) {
      const kGem = makeCutRoseCrystal(0.082, 0.115, 0.062, 0.014);
      kGem.position.set(0, -0.04, 0.22);
      leg.add(kGem);
    }
    return leg;
  };
  const leftLeg = makeLeg(-0.23);
  const rightLeg = makeLeg(0.23);
  bodyGroup.add(leftLeg, rightLeg);

  // 3) Organic Sculpted Assassin Cuirass, Seamless Draped Hood-Cowl Collar, Pauldrons & Pointed Tabards!
  const torsoParts = [
    // Tapered octagonal obsidian-violet assassin cuirass
    { g: PRIM.cyl(8, 0.54, 0.42), c: armor, p: [0, 0.87, 0], s: [0.92, 0.48, 0.64] },
    // Contoured tapered dark-violet waist
    { g: PRIM.cyl(8, 0.44, 0.40), c: armorDark, p: [0, 0.60, 0], s: [0.76, 0.24, 0.54] },
    // Seamless layered hood-cowl mantle draping smoothly from lower hood over collar & upper chest!
    { g: PRIM.cyl(10, 0.44, 0.54), c: hood, p: [0, 1.11, 0.01], s: [0.88, 0.18, 0.68] },
    { g: PRIM.cyl(10, 0.48, 0.50), c: hoodLight, p: [0, 1.03, 0.03], s: [0.82, 0.10, 0.66] },
    { g: PRIM.cyl(10, 0.50, 0.50), c: gold, p: [0, 0.99, 0.04], s: [0.78, 0.042, 0.62] },
    // Crisp golden V-chevron breastplate armor lines framing chest
    { g: PRIM.box(), c: gold, p: [-0.20, 0.93, 0.30], r: [0, 0.14, -0.44], s: [0.27, 0.042, 0.05] },
    { g: PRIM.box(), c: gold, p: [0.20, 0.93, 0.30], r: [0, -0.14, 0.44], s: [0.27, 0.042, 0.05] },
    { g: PRIM.box(), c: gold, p: [-0.18, 0.76, 0.29], r: [0, 0.12, -0.34], s: [0.23, 0.040, 0.05] },
    { g: PRIM.box(), c: gold, p: [0.18, 0.76, 0.29], r: [0, -0.12, 0.34], s: [0.23, 0.040, 0.05] },

    // Contoured golden waist belt + diamond buckle + Pointed Twilight-Plum Front & Rear Tabards!
    { g: PRIM.cyl(8, 0.46, 0.48), c: gold, p: [0, 0.58, 0.01], s: [0.84, 0.096, 0.60] },
    { g: PRIM.cyl(8, 0.47, 0.49), c: armorDark, p: [0, 0.58, 0.01], s: [0.86, 0.034, 0.61] },
    { g: PRIM.octa(), c: goldBright, p: [0, 0.58, 0.33], s: [0.21, 0.22, 0.09] },
    { g: tabardGeo, c: goldBright, p: [0, 0.35, 0.30], r: [-0.08, 0, 0], s: [0.43, 0.46, 0.45] },
    { g: tabardGeo, c: hood, p: [0, 0.36, 0.325], r: [-0.08, 0, 0], s: [0.34, 0.40, 0.48] },
    // Angled obsidian-plum & gold hip tassets flanking both thighs
    { g: PRIM.box(), c: gold, p: [-0.34, 0.44, 0.14], r: [0.08, 0.28, -0.22], s: [0.27, 0.29, 0.12] },
    { g: PRIM.box(), c: armor, p: [-0.35, 0.45, 0.165], r: [0.08, 0.28, -0.22], s: [0.22, 0.24, 0.12] },
    { g: PRIM.box(), c: gold, p: [0.34, 0.44, 0.14], r: [0.08, -0.28, 0.22], s: [0.27, 0.29, 0.12] },
    { g: PRIM.box(), c: armor, p: [0.35, 0.45, 0.165], r: [0.08, -0.28, 0.22], s: [0.22, 0.24, 0.12] },
    // Rear Pointed Tabard + Clean Backplate Gold V-Trim
    { g: tabardGeo, c: gold, p: [0, 0.36, -0.28], r: [0.10, Math.PI, 0], s: [0.42, 0.42, 0.45] },
    { g: tabardGeo, c: hood, p: [0, 0.37, -0.305], r: [0.10, Math.PI, 0], s: [0.33, 0.36, 0.47] },
    { g: PRIM.box(), c: gold, p: [-0.16, 0.85, -0.31], r: [0, 0, 0.36], s: [0.30, 0.044, 0.05] },
    { g: PRIM.box(), c: gold, p: [0.16, 0.85, -0.31], r: [0, 0, -0.36], s: [0.30, 0.044, 0.05] },

    // Organic Rounded-Dome Layered Assassin Pauldrons (`PRIM.ico1()` caps + curved golden trim!)
    { g: PRIM.ico1(), c: hood, p: [-0.54, 1.00, 0.0], r: [0, 0, 0.24], s: [0.44, 0.32, 0.50] },
    { g: PRIM.cyl(8, 0.50, 0.54), c: gold, p: [-0.57, 0.89, 0.0], r: [0, 0, 0.24], s: [0.44, 0.068, 0.48] },
    { g: PRIM.ico1(), c: hood, p: [0.54, 1.00, 0.0], r: [0, 0, -0.24], s: [0.44, 0.32, 0.50] },
    { g: PRIM.cyl(8, 0.50, 0.54), c: gold, p: [0.57, 0.89, 0.0], r: [0, 0, -0.24], s: [0.44, 0.068, 0.48] },

    // Contoured Tapered Cylindrical Arms + Armored Vambraces & Rounded Fists!
    { g: PRIM.cyl(8, 0.42, 0.40), c: armorDark, p: [-0.52, 0.77, 0.04], r: [0.08, 0, 0.08], s: [0.26, 0.24, 0.26] },
    { g: PRIM.cyl(8, 0.44, 0.40), c: hood, p: [-0.53, 0.58, 0.09], r: [0.12, 0, 0.05], s: [0.28, 0.24, 0.28] },
    { g: PRIM.cyl(8, 0.48, 0.48), c: gold, p: [-0.53, 0.68, 0.08], r: [0.10, 0, 0.06], s: [0.30, 0.056, 0.30] },
    { g: PRIM.cyl(8, 0.46, 0.46), c: gold, p: [-0.53, 0.49, 0.11], r: [0.12, 0, 0.05], s: [0.28, 0.046, 0.28] },
    { g: PRIM.ico1(), c: armorDark, p: [-0.53, 0.43, 0.12], s: [0.21, 0.16, 0.21] },

    { g: PRIM.cyl(8, 0.42, 0.40), c: armorDark, p: [0.52, 0.77, 0.04], r: [0.08, 0, -0.08], s: [0.26, 0.24, 0.26] },
    { g: PRIM.cyl(8, 0.44, 0.40), c: hood, p: [0.53, 0.58, 0.09], r: [0.12, 0, -0.05], s: [0.28, 0.24, 0.28] },
    { g: PRIM.cyl(8, 0.48, 0.48), c: gold, p: [0.53, 0.68, 0.08], r: [0.10, 0, -0.06], s: [0.30, 0.056, 0.30] },
    { g: PRIM.cyl(8, 0.46, 0.46), c: gold, p: [0.53, 0.49, 0.11], r: [0.12, 0, -0.05], s: [0.28, 0.046, 0.28] },
    { g: PRIM.ico1(), c: armorDark, p: [0.53, 0.43, 0.12], s: [0.21, 0.16, 0.21] },
  ];

  if (ascended) {
    torsoParts.push(
      { g: PRIM.cyl(8, 0.44, 0.48), c: goldBright, p: [-0.54, 1.07, 0.0], r: [0, 0, 0.24], s: [0.40, 0.06, 0.46] },
      { g: PRIM.cyl(8, 0.44, 0.48), c: goldBright, p: [0.54, 1.07, 0.0], r: [0, 0, -0.24], s: [0.40, 0.06, 0.46] },
      { g: featherGeo, c: goldBright, p: [-0.63, 1.05, -0.01], r: [0, 0, 0.66], s: [0.60, 0.40, 0.72] },
      { g: featherGeo, c: goldBright, p: [0.63, 1.05, -0.01], r: [0, 0, -0.66], s: [0.60, 0.40, 0.72] },
      { g: PRIM.cyl(8, 0.5, 0.5), c: goldBright, p: [-0.32, 1.06, 0.25], r: [Math.PI / 2, 0, 0], s: [0.18, 0.06, 0.18] },
      { g: PRIM.cyl(8, 0.5, 0.5), c: goldBright, p: [0.32, 1.06, 0.25], r: [Math.PI / 2, 0, 0], s: [0.18, 0.06, 0.18] }
    );
  }
  bodyGroup.add(buildMergedParts(torsoParts, 0.038, true, 0x1a0d2b, 0.05));

  // 3B) TRUE ARTICULATED FLUID CLOTH PHYSICS (`capePivot` + `capeLowerPivot` + `capeWingL`/`capeWingR`)!
  // - Base Form: Seamless Draped Hood-Cowl Continuation (`isSideScarf`) flowing smoothly with ZERO gaps into curved swallowtail tips!
  // - Ascended Form: Split Twin-Tail Flaming Umbral Assassin Cloak with rose-magenta shoulder-blade gems & incandescent hems!
  const capePivot = new THREE.Group();
  let capeLowerPivot = null;
  let capeWingL = null;
  let capeWingR = null;

  if (ascended) {
    capePivot.position.set(0, 1.06, -0.24);
    capePivot.userData.isFlowingShadowCloak = true;
    capePivot.userData.baseRotX = 0.20;

    const capeUpperParts = [
      { g: PRIM.cyl(8, 0.46, 0.52), c: hoodDark, p: [0, 0.01, -0.02], s: [0.76, 0.14, 0.24] },
      { g: PRIM.box(), c: gold, p: [-0.22, -0.18, -0.11], r: [0.06, 0, 0.30], s: [0.056, 0.36, 0.048] },
      { g: PRIM.box(), c: gold, p: [0.22, -0.18, -0.11], r: [0.06, 0, -0.30], s: [0.056, 0.36, 0.048] },
      { g: PRIM.octa(), c: goldBright, p: [-0.24, -0.03, -0.13], s: [0.14, 0.18, 0.075] },
      { g: PRIM.octa(), c: goldBright, p: [0.24, -0.03, -0.13], s: [0.14, 0.18, 0.075] },
    ];
    capePivot.add(buildMergedParts(capeUpperParts, 0.028, true, 0x240c38, 0.06));
    for (const s of [-1, 1]) {
      const bg = makeCutRoseCrystal(0.092, 0.132, 0.064, 0.014);
      bg.position.set(s * 0.24, -0.03, -0.175);
      capePivot.add(bg);
    }

    capeLowerPivot = new THREE.Group();
    capeLowerPivot.position.set(0, -0.34, -0.08);
    capeLowerPivot.userData.baseRotX = 0.12;
    const lowerParts = [
      { g: capeGeo, c: goldBright, p: [-0.30, -0.28, -0.02], r: [0.08, 0.14, -0.20], s: [0.50, 0.66, 0.74] },
      { g: capeGeo, c: hood, p: [-0.30, -0.26, -0.032], r: [0.08, 0.14, -0.20], s: [0.42, 0.54, 0.78] },
      { g: capeGeo, c: magenta, p: [-0.34, -0.45, -0.04], r: [0.08, 0.14, -0.22], s: [0.44, 0.34, 0.80] },
      { g: capeGeo, c: goldBright, p: [0.30, -0.28, -0.02], r: [0.08, -0.14, 0.20], s: [0.50, 0.66, 0.74] },
      { g: capeGeo, c: hood, p: [0.30, -0.26, -0.032], r: [0.08, -0.14, 0.20], s: [0.42, 0.54, 0.78] },
      { g: capeGeo, c: magenta, p: [0.34, -0.45, -0.04], r: [0.08, -0.14, 0.22], s: [0.44, 0.34, 0.80] },
    ];
    capeLowerPivot.add(buildMergedParts(lowerParts, 0.026, true, magenta, 0.14));
    capePivot.add(capeLowerPivot);

    const makeUmbralTail = (side) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.28, -0.08, -0.02);
      wg.userData.baseRotZ = side * 0.36;
      wg.userData.baseRotX = 0.20;
      const wParts = [
        { g: capeGeo, c: goldBright, p: [side * 0.23, -0.48, 0.02], r: [0.04, -side * 0.42, 0], s: [0.58, 0.96, 0.72] },
        { g: capeGeo, c: hood, p: [side * 0.23, -0.46, 0.00], r: [0.04, -side * 0.42, 0], s: [0.48, 0.82, 0.76] },
        { g: capeGeo, c: magenta, p: [side * 0.25, -0.66, 0.01], r: [0.04, -side * 0.42, 0], s: [0.50, 0.42, 0.78] },
        { g: PRIM.octa(), c: goldBright, p: [side * 0.32, -0.82, 0.03], r: [0.04, -side * 0.44, 0], s: [0.080, 0.14, 0.045] },
      ];
      wg.add(buildMergedParts(wParts, 0.026, true, magenta, 0.14));
      return wg;
    };
    capeWingL = makeUmbralTail(-1);
    capeWingR = makeUmbralTail(1);
    capePivot.add(capeWingL, capeWingR);
  } else {
    // BASE FORM (EXACT match to `BASE FORM - FRONT VIEW` & `BASE FORM - BACK VIEW` in concept art!):
    // Continuous draped hood-cowl mantle sweeping seamlessly from the neck collar into a sculpted curved
    // twin-swallowtail cloth ribbon (`isSideScarf = true`) with ZERO gaps & live wind ripple!
    capePivot.position.set(0.14, 1.07, -0.21);
    capePivot.userData.isSideScarf = true;
    capePivot.userData.baseRotX = 0.08;
    capePivot.userData.baseRotY = -0.10;
    capePivot.userData.baseRotZ = -0.04;

    // Continuous sculpted upper cowl-ribbon sweeping proudly out from inside the hood-cowl neck wrap!
    const cowlUpperGoldGeo = cachedGeometry('n1_v2_cowl_upper_gold_b', () => {
      const sh = new THREE.Shape();
      sh.moveTo(-0.26, 0.11);
      sh.quadraticCurveTo(0.16, 0.13, 0.56, 0.04);
      sh.lineTo(0.56, -0.17);
      sh.quadraticCurveTo(0.16, -0.11, -0.26, -0.12);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.048, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 1, curveSegments: 8 });
      geo.translate(0, 0, -0.024);
      return geo;
    });
    const cowlUpperPlumGeo = cachedGeometry('n1_v2_cowl_upper_plum_b', () => {
      const sh = new THREE.Shape();
      sh.moveTo(-0.24, 0.075);
      sh.quadraticCurveTo(0.16, 0.095, 0.55, 0.01);
      sh.lineTo(0.55, -0.135);
      sh.quadraticCurveTo(0.16, -0.08, -0.24, -0.09);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.068, bevelEnabled: false, curveSegments: 8 });
      geo.translate(0, 0, -0.034);
      return geo;
    });
    capePivot.add(
      addOutline(new THREE.Mesh(cowlUpperGoldGeo, makeToonMat(gold, goldBright, 0.12)), 0.022, INK_HEX),
      new THREE.Mesh(cowlUpperPlumGeo, makeToonMat(hood, 0x240c38, 0.06))
    );

    // Secondary trailing forked swallowtail extension hinged OVERLAPPING inside the upper ribbon (ZERO gap!)
    capeLowerPivot = new THREE.Group();
    capeLowerPivot.position.set(0.49, -0.05, 0.0);
    capeLowerPivot.userData.baseRotX = 0.03;
    capeLowerPivot.userData.baseRotY = -0.08;
    capeLowerPivot.userData.baseRotZ = -0.03;

    const cowlForkGoldGeo = cachedGeometry('n1_v2_cowl_fork_gold_b', () => {
      const sh = new THREE.Shape();
      // Generous rounded overlapping root at x = -0.10 so hinge NEVER breaks open during cloth wind ripple!
      sh.moveTo(-0.10, 0.10);
      // Upper flowing swallowtail tip arcing proudly up & outward
      sh.quadraticCurveTo(0.28, 0.18, 0.68, 0.04);
      sh.quadraticCurveTo(0.44, -0.03, 0.24, -0.05);
      // Fork V-notch between upper and lower cloth tails
      sh.lineTo(0.18, -0.08);
      // Lower longer draped swallowtail tip curving gracefully down & outward
      sh.quadraticCurveTo(0.42, -0.15, 0.58, -0.35);
      sh.quadraticCurveTo(0.22, -0.27, -0.10, -0.11);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.044, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 1, curveSegments: 10 });
      geo.translate(0, 0, -0.022);
      return geo;
    });
    const cowlForkPlumGeo = cachedGeometry('n1_v2_cowl_fork_plum_b', () => {
      const sh = new THREE.Shape();
      sh.moveTo(-0.08, 0.065);
      sh.quadraticCurveTo(0.24, 0.13, 0.54, 0.03);
      sh.quadraticCurveTo(0.36, -0.02, 0.18, -0.045);
      sh.lineTo(0.12, -0.07);
      sh.quadraticCurveTo(0.32, -0.14, 0.44, -0.28);
      sh.quadraticCurveTo(0.18, -0.21, -0.08, -0.08);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.064, bevelEnabled: false, curveSegments: 10 });
      geo.translate(0, 0, -0.032);
      return geo;
    });
    capeLowerPivot.add(
      addOutline(new THREE.Mesh(cowlForkGoldGeo, makeToonMat(gold, goldBright, 0.12)), 0.020, INK_HEX),
      new THREE.Mesh(cowlForkPlumGeo, makeToonMat(hoodDark, 0x240c38, 0.06))
    );
    capePivot.add(capeLowerPivot);
  }
  bodyGroup.add(capePivot);

  // 4) AUTHENTIC VERTEX-SCULPTED PEAKED ASSASSIN HOOD + OPEN-CHIN GOLDEN COWL ARCH + CURVED HORNS!
  const hoodShellGeo = cachedGeometry('n1_v2_assassin_hood_shell', () => {
    const geo = new THREE.SphereGeometry(0.58, 20, 14);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const yn = y / 0.58;
      if (yn > 0.05) {
        const peak = Math.pow((yn - 0.05) / 0.95, 1.35);
        x *= 1.0 - peak * 0.48;
        y += peak * 0.16;
        z -= peak * 0.12;
      } else {
        const low = Math.min(1, (-yn) / 0.95);
        x *= 1.02 - low * 0.08;
        z *= 1.04 - low * 0.06;
      }
      if (z > 0.14) {
        const nx = Math.abs(x) / 0.36;
        const ny = (y - 0.02) / 0.34;
        const cavityDist = Math.hypot(nx, ny);
        if (cavityDist < 1.05) {
          const push = Math.cos(Math.min(1, cavityDist / 1.05) * (Math.PI / 2));
          z -= push * 0.34;
        }
      }
      if (z < -0.10) {
        const foldWave = Math.exp(-Math.pow((y + 0.08 - x * 0.18) / 0.14, 2));
        z -= foldWave * 0.055;
      }
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  });
  const hoodShellMesh = addOutline(new THREE.Mesh(hoodShellGeo, makeToonMat(hood, 0x1a0d2b, 0.05)), 0.036, INK_HEX);
  hoodShellMesh.position.set(0, 1.51, -0.02);
  bodyGroup.add(hoodShellMesh);

  // Open-Chin Gothic Peaked Assassin Cowl Archway Lip (sharp V-brow tapering cleanly into dark chin shadow!)
  const makeOpenGothicArchGeo = (key, outerW, outerTop, chinY, innerW, innerTop, depth, bevel = 0.016) =>
    cachedGeometry(key, () => {
      const sh = new THREE.Shape();
      // Left outer chin -> sweeps up left cheek -> sharp gothic peak -> sweeps down right cheek -> right outer chin
      sh.moveTo(-outerW * 0.56, chinY);
      sh.quadraticCurveTo(-outerW * 0.98, chinY * 0.42, -outerW, -0.04);
      sh.quadraticCurveTo(-outerW * 0.80, outerTop - 0.14, 0, outerTop);
      sh.quadraticCurveTo(outerW * 0.80, outerTop - 0.14, outerW, -0.04);
      sh.quadraticCurveTo(outerW * 0.98, chinY * 0.42, outerW * 0.56, chinY);
      // Taper cleanly inward to inner right chin -> sweep up inner arch -> sharp inner V-brow peak -> inner left chin
      sh.lineTo(innerW * 0.58, chinY + 0.03);
      sh.quadraticCurveTo(innerW * 0.92, chinY * 0.35, innerW, -0.05);
      sh.quadraticCurveTo(innerW * 0.68, innerTop - 0.12, 0, innerTop);
      sh.quadraticCurveTo(-innerW * 0.68, innerTop - 0.12, -innerW, -0.05);
      sh.quadraticCurveTo(-innerW * 0.92, chinY * 0.35, -innerW * 0.58, chinY + 0.03);
      sh.closePath();

      const geo = new THREE.ExtrudeGeometry(sh, {
        depth,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel * 0.85,
        bevelSegments: 2,
        curveSegments: 14,
      });
      geo.translate(0, 0, -depth / 2);
      return geo;
    });

  // Outer twilight-plum cowl lip curving naturally forward over the dark void (open-chin gothic silhouette!)
  const hoodLipGeo = makeOpenGothicArchGeo('n1_v2_hood_lip_open', 0.51, 0.44, -0.32, 0.37, 0.28, 0.18, 0.020);
  const hoodLipMesh = addOutline(new THREE.Mesh(hoodLipGeo, makeToonMat(hoodLight, 0x1a0d2b, 0.05)), 0.026, INK_HEX);
  hoodLipMesh.position.set(0, 1.46, 0.31);
  hoodLipMesh.rotation.x = 0.07;
  bodyGroup.add(hoodLipMesh);

  // Continuous golden gothic assassin hood border lining top V-brow & cheeks cleanly (zero clunky chin bar!)
  const hoodTrimGeo = makeOpenGothicArchGeo('n1_v2_hood_gold_open', 0.445, 0.385, -0.28, 0.362, 0.255, 0.068, 0.011);
  const hoodTrimMesh = addOutline(new THREE.Mesh(hoodTrimGeo, makeToonMat(goldBright, gold, 0.16)), 0.017, INK_HEX);
  hoodTrimMesh.position.set(0, 1.46, 0.405);
  hoodTrimMesh.rotation.x = 0.07;
  bodyGroup.add(hoodTrimMesh);

  // Sculpted Golden Forehead Peak Crest + Twin Iconic 3-Segment Curved Golden Eclipse Horns!
  const headAccParts = [
    { g: PRIM.octa(), c: goldBright, p: [0, 1.84, 0.425], r: [0.08, 0, 0], s: [0.21, 0.26, 0.095] },
  ];
  const hornScale = ascended ? 1.12 : 0.98;
  for (const s of [-1, 1]) {
    headAccParts.push(
      { g: PRIM.cyl(7, 0.46, 0.56), c: gold, p: [s * 0.35, 1.82, 0.14], r: [0.06, 0, -s * 0.46], s: [0.16 * hornScale, 0.27 * hornScale, 0.16 * hornScale] },
      { g: PRIM.cyl(7, 0.36, 0.46), c: goldBright, p: [s * 0.43, 2.04, 0.12], r: [0.06, 0, -s * 0.08], s: [0.14 * hornScale, 0.27 * hornScale, 0.14 * hornScale] },
      { g: PRIM.cone(6), c: goldBright, p: [s * 0.40, 2.28, 0.10], r: [0.06, 0, s * 0.28], s: [0.11 * hornScale, 0.31 * hornScale, 0.11 * hornScale] }
    );
  }
  bodyGroup.add(buildMergedParts(headAccParts, 0.036, true, 0x1a0d2b, 0.06));

  // 5) DEEPLY RECESSED ABYSSAL SHADOW FACE + SOFT WARM GLOWING CHIBI EYES (Clearly visible & tucked INSIDE hood!)
  const visorGroup = new THREE.Group();
  visorGroup.position.set(0, 1.42, 0.16);
  // Front surface of faceVoid sits at z_local = 0.41 * 0.38 = 0.156 (z_world = 0.316) — cleanly BEHIND eyes!
  const faceVoid = new THREE.Mesh(
    cachedGeometry('n1_v2_face_void', () => new THREE.SphereGeometry(0.41, 14, 10)),
    new THREE.MeshBasicMaterial({ color: 0x06020c })
  );
  faceVoid.scale.set(0.96, 0.90, 0.38);
  faceVoid.userData.noFlash = true;
  visorGroup.add(faceVoid);

  // Smooth rounded vertical capsule chibi eyes (soft warm cream-rose glow, deeply recessed at z_world = 0.355 INSIDE the z=0.44 hood arch!)
  const eyeCapsuleGeo = cachedGeometry('n1_v2_eye_capsule_b', () => {
    const sh = new THREE.Shape();
    const w = 0.062;
    const h = 0.102;
    const r = 0.036;
    sh.moveTo(-w + r, -h);
    sh.lineTo(w - r, -h);
    sh.quadraticCurveTo(w, -h, w, -h + r);
    sh.lineTo(w, h - r);
    sh.quadraticCurveTo(w, h, w - r, h);
    sh.lineTo(-w + r, h);
    sh.quadraticCurveTo(-w, h, -w, h - r);
    sh.lineTo(-w, -h + r);
    sh.quadraticCurveTo(-w, -h, -w + r, -h);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: false, curveSegments: 6 });
    geo.translate(0, 0, -0.011);
    return geo;
  });
  const eyeSoftHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffbed6,
    transparent: true,
    opacity: 0.62,
  });
  const eyeCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff4f8 });
  for (const s of [-1, 1]) {
    // Positioned at z_local = 0.190 / 0.198 (z_world = 0.350 / 0.358): proud of faceVoid (0.316), yet recessed 0.08m INSIDE hood arch (0.44)!
    const halo = new THREE.Mesh(eyeCapsuleGeo, eyeSoftHaloMat);
    halo.position.set(s * 0.142, 0.015, 0.188);
    halo.scale.set(1.18, 1.14, 0.8);
    halo.userData.noFlash = true;
    halo.userData.isCloneEye = true;

    const core = new THREE.Mesh(eyeCapsuleGeo, eyeCoreMat);
    core.position.set(s * 0.142, 0.015, 0.198);
    core.userData.noFlash = true;
    core.userData.isCloneEye = true;

    visorGroup.add(halo, core);
  }
  bodyGroup.add(visorGroup);

  // 6) Ascended Signature Blazing Black-Sun Eclipse Chest Core + Comic-Outlined Magenta Jewels!
  if (ascended) {
    const glowGroup = new THREE.Group();
    const magMat = new THREE.MeshBasicMaterial({ color: magenta });
    const magCoreMat = new THREE.MeshBasicMaterial({ color: magentaCore });
    const goldGlowMat = new THREE.MeshBasicMaterial({ color: goldBright });
    const blackSunMat = new THREE.MeshBasicMaterial({ color: 0x090412 });

    const chestEclipse = new THREE.Group();
    chestEclipse.position.set(0, 0.86, 0.355);
    const blackOrb = new THREE.Mesh(PRIM.ico1(), blackSunMat);
    blackOrb.scale.set(0.155, 0.155, 0.082);
    const coronaRing = new THREE.Mesh(
      cachedGeometry('n1_chest_eclipse_ring', () => new THREE.TorusGeometry(0.112, 0.026, 6, 18)),
      goldGlowMat
    );
    coronaRing.position.z = 0.01;
    const magRing = new THREE.Mesh(
      cachedGeometry('n1_chest_eclipse_mag', () => new THREE.TorusGeometry(0.142, 0.020, 6, 18)),
      magMat
    );
    magRing.position.z = -0.005;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const ray = new THREE.Mesh(PRIM.cone(4), goldGlowMat);
      ray.position.set(Math.cos(a) * 0.155, Math.sin(a) * 0.155, 0.01);
      ray.rotation.z = a - Math.PI / 2;
      ray.scale.set(0.052, 0.105, 0.04);
      chestEclipse.add(ray);
    }
    chestEclipse.add(blackOrb, coronaRing, magRing);
    glowGroup.add(chestEclipse);

    const addMagGem = (x, y, z, sx, sy, sz) => {
      const gem = makeCutRoseCrystal(sx * 1.08, sy * 1.08, sz * 1.05, 0.015);
      gem.position.set(x, y, z);
      glowGroup.add(gem);
    };
    // Forehead peak gem nestled flush inside the golden assassin hood crest!
    addMagGem(0, 1.84, 0.47, 0.10, 0.145, 0.068);
    addMagGem(0, 0.58, 0.38, 0.102, 0.135, 0.072);
    addMagGem(-0.32, 1.06, 0.29, 0.076, 0.086, 0.065);
    addMagGem(0.32, 1.06, 0.29, 0.076, 0.086, 0.065);
    addMagGem(-0.65, 0.58, 0.15, 0.080, 0.110, 0.065);
    addMagGem(0.65, 0.58, 0.15, 0.080, 0.110, 0.065);

    glowGroup.traverse((c) => {
      c.userData.noFlash = true;
    });
    bodyGroup.add(glowGroup);
  }

  // 7) Ascended Signature Exclusives: Detailed Tapered Crescent Moon Halo + Organic Shadow-Flame Wings!
  let ascendedHalo = null;
  let fairyWingL = null;
  let fairyWingR = null;
  if (ascended) {
    fairyWingL = makeUmbralFlameWing(-1, p);
    fairyWingL.position.set(-0.22, 1.04, -0.26);
    fairyWingR = makeUmbralFlameWing(1, p);
    fairyWingR.position.set(0.22, 1.04, -0.26);
    bodyGroup.add(fairyWingL, fairyWingR);

    ascendedHalo = makeUmbralCrescentHalo(p);
    ascendedHalo.position.set(0.10, 1.72, -0.34);
    bodyGroup.add(ascendedHalo);
  }

  // 8) Shared Status Paralysis Icon
  const paralysisIcon = new THREE.Group();
  paralysisIcon.position.set(0, 2.72, 0);
  paralysisIcon.visible = false;
  const boltParts = [
    { g: PRIM.box(), c: magenta, p: [0.06, 0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
    { g: PRIM.box(), c: goldBright, p: [0.0, 0.0, 0], r: [0, 0, 0.36], s: [0.26, 0.13, 0.10] },
    { g: PRIM.box(), c: magentaBright, p: [-0.06, -0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
  ];
  const boltMesh = buildMergedParts(boltParts, 0.022, false, magenta, 0.65);
  boltMesh.userData.noFlash = true;
  paralysisIcon.add(boltMesh);
  root.add(paralysisIcon);

  // 8B) Self-Cast Imposing Umbral Eclipse Cyclone Aura (ONLY ignites on Nyxario himself during ability cast — clones stay clean!)
  const umbralCastAura = new THREE.Group();
  umbralCastAura.visible = false;
  const ringMat = new THREE.MeshBasicMaterial({
    map: getUmbralCoronaMandalaTexture(true),
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const castDisc = new THREE.Mesh(
    cachedGeometry('n1_cast_vortex_disc_v2', () => new THREE.PlaneGeometry(4.25, 4.25)),
    ringMat
  );
  castDisc.rotation.x = -Math.PI / 2;
  castDisc.position.y = 0.070;
  umbralCastAura.add(castDisc);

  const flameMatA = new THREE.MeshBasicMaterial({
    color: magenta,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const flameMatB = new THREE.MeshBasicMaterial({
    color: goldBright,
    transparent: true,
    opacity: 0.90,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const veilMat = new THREE.MeshBasicMaterial({
    map: getUmbralPillarVeilTexture(),
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  // Towering feathered shadow-flame cyclone shroud rising around Nyxario (zero hard top edge!)
  const castVeilCone = new THREE.Mesh(
    cachedGeometry('n1_cast_veil_cone_v2', () => new THREE.CylinderGeometry(1.56, 0.92, 2.55, 20, 1, true)),
    veilMat
  );
  castVeilCone.position.y = 1.24;
  umbralCastAura.add(castVeilCone);

  const castRimRing = new THREE.Mesh(
    cachedGeometry('n1_cast_vortex_rim_v2', () => new THREE.RingGeometry(1.12, 1.48, 36)),
    flameMatB
  );
  castRimRing.rotation.x = -Math.PI / 2;
  castRimRing.position.y = 0.078;
  umbralCastAura.add(castRimRing);

  const innerSpinRim = new THREE.Mesh(
    cachedGeometry('n1_cast_inner_spin_rim', () => new THREE.RingGeometry(0.68, 0.92, 12)),
    flameMatA
  );
  innerSpinRim.rotation.x = -Math.PI / 2;
  innerSpinRim.position.y = 0.084;
  umbralCastAura.add(innerSpinRim);

  // 8 tall curved Rose-Magenta & Champagne-Gold Shadow-Flame Cyclone Ribbons spiraling upward!
  const flameTongues = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const tongue = new THREE.Mesh(featherGeo, i % 2 === 0 ? flameMatA : flameMatB);
    tongue.position.set(Math.cos(ang) * 1.18, 0.62, Math.sin(ang) * 1.18);
    tongue.rotation.y = -ang + Math.PI / 2;
    tongue.rotation.x = -0.26;
    tongue.scale.set(0.46, 1.38, 0.38);
    umbralCastAura.add(tongue);
    flameTongues.push(tongue);
  }

  // 4 Ascending 4-Layer Cut Rose-Amethyst Crystal Shards orbiting in the cyclone!
  const risingShards = [];
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const sh = makeCutRoseCrystal(0.11, 0.24, 0.085, 0.013);
    sh.position.set(Math.cos(ang) * 1.34, 0.95, Math.sin(ang) * 1.34);
    umbralCastAura.add(sh);
    risingShards.push(sh);
  }

  umbralCastAura.traverse((c) => {
    c.userData.noFlash = true;
  });
  umbralCastAura.userData = { ringMat, flameMatA, flameMatB, veilMat, innerSpinRim, flameTongues, risingShards };
  root.add(umbralCastAura);

  // 9) Dual-Wield Weapon Pivots (Sleek Agile Assassin Fist Positions!)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.55, 0.62, 0.15);
  bodyGroup.add(weaponPivot);

  const offhandWeaponPivot = new THREE.Group();
  offhandWeaponPivot.position.set(-0.55, 0.62, 0.15);
  offhandWeaponPivot.visible = false;
  bodyGroup.add(offhandWeaponPivot);

  root.userData.skinId = skin.id;
  root.userData.ascendedVisual = Boolean(ascended);

  return {
    root,
    bodyGroup,
    weaponPivot,
    offhandWeaponPivot,
    leftLeg,
    rightLeg,
    auraRing,
    shadowBlob,
    footFlameCrown,
    ascendedHalo,
    runeOrbGroup: null,
    runeOrbGroup2: null,
    dualFuryAura: null,
    umbralCastAura,
    fairyWingL,
    fairyWingR,
    capePivot,
    capeLowerPivot,
    capeWingL,
    capeWingR,
    paralysisIcon,
    skinId: skin.id,
  };
}

/**
 * Builds Nyxario Concept N1 3D Weapon Skin: "Dagas Gemelas del Crepúsculo" (`wskin_nyxario_eclipse`)!
 * Sleek, proportionate assassin dagger scale (`0.68` Base / `0.74` Lv.5 Evolved) matching `TWILIGHT TWIN DAGGERS`
 * in `nyxario_prop_n1_1798472781416.jpg`:
 * - Obsidian-violet wrapped assassin hilt + golden diamond pommel housing a magenta gem
 * - Swept angular golden diamond crossguard with comic-outlined faceted magenta crystal jewel
 * - Broad tapered obsidian-violet faceted dagger blade inlaid with blazing rose-magenta energy core
 *   and razor champagne-gold outer bevel edges (extra wing spurs + floating eclipse crystal on Lv.5!)
 */
function buildNyxarioTwilightDaggerMesh(isEvolved = false) {
  const g = new THREE.Group();
  const sc = isEvolved ? 0.74 : 0.68;

  const obsidian = 0x221538;
  const obsidianDark = 0x130b22;
  const gold = 0xf5c451;
  const goldBright = 0xffe596;
  const magenta = 0xec4899;
  const magentaBright = 0xff7bc4;
  const magentaCore = 0xffd9f0;

  const parts = [
    // 1) Wrapped obsidian assassin grip + golden collar bands + golden diamond pommel
    { g: PRIM.cyl(6), c: obsidianDark, p: [0, 0, -0.04], r: [Math.PI / 2, 0, 0], s: [0.135, 0.42, 0.135] },
    { g: PRIM.cyl(6), c: gold, p: [0, 0, -0.17], r: [Math.PI / 2, 0, 0], s: [0.16, 0.045, 0.16] },
    { g: PRIM.cyl(6), c: gold, p: [0, 0, 0.07], r: [Math.PI / 2, 0, 0], s: [0.16, 0.045, 0.16] },
    { g: PRIM.octa(), c: goldBright, p: [0, 0, -0.29], s: [0.20, 0.17, 0.22] },

    // 2) Swept Angular Golden Diamond-Winged Crossguard
    { g: PRIM.box(), c: gold, p: [0, 0, 0.21], s: [0.64, 0.13, 0.15] },
    { g: PRIM.cone(4), c: goldBright, p: [-0.36, 0, 0.27], r: [Math.PI / 2, 0, 0.56], s: [0.12, 0.26, 0.10] },
    { g: PRIM.cone(4), c: goldBright, p: [0.36, 0, 0.27], r: [Math.PI / 2, 0, -0.56], s: [0.12, 0.26, 0.10] },
    { g: PRIM.octa(), c: goldBright, p: [0, 0, 0.24], s: [0.26, 0.19, 0.25] },

    // 3) Broad Tapered Double-Edged Twilight Assassin Blade (dark-violet spine + razor champagne-gold bevels!)
    { g: PRIM.box(), c: obsidian, p: [0, 0, 0.72], s: [0.24, 0.11, 0.76] },
    { g: PRIM.box(), c: goldBright, p: [-0.14, 0, 0.74], r: [0, -0.06, 0], s: [0.068, 0.085, 0.74] },
    { g: PRIM.box(), c: goldBright, p: [0.14, 0, 0.74], r: [0, 0.06, 0], s: [0.068, 0.085, 0.74] },
    // Razor tapered spear-diamond blade tip (obsidian center + golden razor tip!)
    { g: PRIM.cone(4), c: goldBright, p: [0, 0, 1.30], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.36, 0.48, 0.11] },
    { g: PRIM.cone(4), c: obsidian, p: [0, 0, 1.22], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.24, 0.34, 0.125] },
  ];

  if (isEvolved) {
    parts.push(
      { g: PRIM.cone(4), c: goldBright, p: [-0.24, 0.02, 0.62], r: [Math.PI / 2, 0, 0.42], s: [0.095, 0.30, 0.08] },
      { g: PRIM.cone(4), c: goldBright, p: [0.24, 0.02, 0.62], r: [Math.PI / 2, 0, -0.42], s: [0.095, 0.30, 0.08] }
    );
  }

  const bodyMesh = buildMergedParts(parts, 0.032, true, magenta, isEvolved ? 0.14 : 0.08);
  bodyMesh.scale.setScalar(sc);
  g.add(bodyMesh);

  // 4) Luminous Rose-Magenta Blade Fuller Core, Outlined Guard Gem & Pommel Jewel!
  const glowGroup = new THREE.Group();
  glowGroup.scale.setScalar(sc);

  const magMat = new THREE.MeshBasicMaterial({ color: magenta });
  const magBrightMat = new THREE.MeshBasicMaterial({ color: magentaBright });
  const coreMat = new THREE.MeshBasicMaterial({ color: magentaCore });

  const pomGem = makeCutRoseCrystal(0.088, 0.088, 0.088, 0.013);
  pomGem.position.set(0, 0, -0.33);

  const guardGem = makeCutRoseCrystal(0.118, 0.158, 0.132, 0.015);
  guardGem.position.set(0, 0, 0.24);

  const bladeEnergy = new THREE.Mesh(
    cachedGeometry('n1_wpn_blade_energy', () => new THREE.OctahedronGeometry(0.11, 0)),
    magBrightMat
  );
  bladeEnergy.position.set(0, 0, 0.84);
  bladeEnergy.scale.set(1.15, 0.68, 4.55);

  const bladeCore = new THREE.Mesh(
    cachedGeometry('n1_wpn_blade_core', () => new THREE.OctahedronGeometry(0.065, 0)),
    coreMat
  );
  bladeCore.position.set(0, 0, 0.88);
  bladeCore.scale.set(0.82, 0.98, 4.00);

  glowGroup.add(pomGem, guardGem, bladeEnergy, bladeCore);

  let crystalFloat = null;
  if (isEvolved) {
    crystalFloat = new THREE.Group();
    crystalFloat.position.set(0, 0.28, 0.42);
    crystalFloat.userData.baseY = 0.28;
    crystalFloat.userData.baseScale = [1, 1, 1];
    const sh = makeCutRoseCrystal(0.095, 0.148, 0.095, 0.015);
    const ring = new THREE.Mesh(
      cachedGeometry('n1_wpn_float_ring', () => new THREE.TorusGeometry(0.15, 0.020, 6, 18)),
      new THREE.MeshBasicMaterial({ color: goldBright })
    );
    ring.rotation.x = Math.PI / 2;
    crystalFloat.add(sh, ring);
    glowGroup.add(crystalFloat);
  }

  glowGroup.traverse((c) => {
    c.userData.noFlash = true;
  });
  g.add(glowGroup);
  if (crystalFloat) g.userData.crystalFloat = crystalFloat;
  return g;
}

/**
 * Transforms a Nyxario skin model (Base or Ascended, including Twin Daggers, flowing cape/scarf,
 * crescent halo, and flaming shadow wings) into an unmistakable 1-to-1 luminous translucent
 * SPECTRAL SHADOW CLONE matching `nyxario_prop_n1_1798472781416.jpg`!
 */
export function applySkinSpectralCloneStyle(model, ascended = false, skinId = null) {
  if (!model || !model.bodyGroup || !skinId) return false;
  const skin = SKINS_DATA[skinId];
  if (!skin) return false;
  const p = skin.palette || {};
  const vfx = skin.vfx || {};
  const primaryHex = p.clonePrimary || vfx.primaryHex || 0xf472b6;
  const rimHex = p.cloneRim || vfx.secondaryHex || 0xffdf80;
  const eyeHex = 0xfff4fc;

  // Shared translucent luminous Rose-Magenta spectral toon material (exact N1 Hero Showcase hologram look!)
  const spectralToonMat = new THREE.MeshToonMaterial({
    color: new THREE.Color(0xffb4df).lerp(new THREE.Color(primaryHex), 0.55),
    vertexColors: true,
    gradientMap: getToonGradientMap(),
    emissive: new THREE.Color(primaryHex),
    emissiveIntensity: ascended ? 0.62 : 0.54,
    flatShading: true,
    transparent: true,
    opacity: ascended ? 0.80 : 0.74,
  });

  const rimOutlineMat = getOutlineMat(0.036, rimHex);
  const tintCol = new THREE.Color(primaryHex);
  const rimCol = new THREE.Color(rimHex);

  model.bodyGroup.traverse((child) => {
    if (!child.isMesh) return;
    if (child.userData.isOutline || child.material?.userData?.isOutline) {
      child.material = rimOutlineMat;
      return;
    }
    if (child.userData.isCloneEye) {
      child.material = new THREE.MeshBasicMaterial({ color: eyeHex });
      return;
    }
    if (!child.material) return;
    if (child.material.vertexColors) {
      child.material = spectralToonMat;
    } else if (child.material.color) {
      const m = child.material.clone();
      m.color.lerp(tintCol, 0.45);
      if (m.emissive) {
        m.emissive.copy(rimCol);
        m.emissiveIntensity = Math.max(m.emissiveIntensity || 0, 0.48);
      }
      m.transparent = true;
      m.opacity = Math.min(m.opacity ?? 1, ascended ? 0.78 : 0.72);
      child.material = m;
    }
  });

  // Subtle orbiting rose-gold diamond spectral sparkles around the Spectral Shadow Clone (exact N1 concept art!)
  if (!model.runeOrbGroup) {
    const sparkles = new THREE.Group();
    sparkles.position.y = 1.15;
    sparkles.userData.isCloneSparkles = true;
    const spGeo = cachedGeometry('n1_clone_sparkle', () => new THREE.OctahedronGeometry(0.068, 0));
    const spMatA = new THREE.MeshBasicMaterial({ color: rimHex, transparent: true, opacity: 0.92 });
    const spMatB = new THREE.MeshBasicMaterial({ color: eyeHex, transparent: true, opacity: 0.90 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = 0.88 + (i % 2) * 0.14;
      const sp = new THREE.Mesh(spGeo, i % 2 === 0 ? spMatA : spMatB);
      sp.position.set(Math.cos(a) * r, ((i % 3) - 1) * 0.42, Math.sin(a) * r);
      sp.scale.set(0.65, 1.35, 0.65);
      sp.userData.noFlash = true;
      sparkles.add(sp);
    }
    model.bodyGroup.add(sparkles);
    model.runeOrbGroup = sparkles;
  }
  return true;
}

// =================================================================================================
//  VULKANOX · "TITÁN DE LA CORONA SOLAR" (HYBRID V1 BODY/HALO/MORTAR + V3 FLOATING CRYSTAL WINGS)
//  Faithful 1-to-1 sculpted chibi 3D build combining:
//  - `vulkanox_prop_v1_1798512251077.jpg`: Heavy sculpted basalt-gold furnace armor, glowing amber
//    magma fissures, horned Solar-Eclipse forge helm with black-sun crest & chin grille, blazing
//    12-flare Solar Corona Halo, Black-Sun back furnace reactor, swirling Solar Corona ground seal,
//    and chunky Corona Mortar with floating spiked golden solar ring!
//  - `vulkanox_prop_v3_1798512248822.jpg`: Sweeping golden-claw shoulder brackets flanking 8 large
//    detached floating faceted amethyst-violet crystal wing shards + starlight sparkles!
// =================================================================================================

/**
 * Builds Vulkanox V1's colossal blazing 12-flare Solar Eclipse Corona Back Halo (`fixedSpireBackHalo`).
 * Keeps the towering 12 o'clock golden solar flare regally upright while the inner rune ring orbits!
 */
function makeSolarCoronaBackHalo(p) {
  const grp = new THREE.Group();
  const goldBright = p.trimBright || 0xffe596;
  const lava = p.lava || 0xff9224;
  const lavaBright = p.lavaBright || 0xffcf54;
  const violet = p.lavaSecondary || 0xa855f7;

  // 1) Volumetric 360-Degree Solar Eclipse Corona Plasma Aura (front/back + V-angled side-read planes so side profile ALWAYS glows!)
  const coronaTex = getSolarEclipseHaloTexture();
  const coronaAuraMat = new THREE.MeshBasicMaterial({
    map: coronaTex,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coronaSideMat = new THREE.MeshBasicMaterial({
    map: coronaTex,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraPlaneGeo = cachedGeometry('v1_v2_solar_corona_aura_plane_b', () => new THREE.PlaneGeometry(2.94, 2.94));
  const coronaAuraMesh = new THREE.Group();
  const auraMain = new THREE.Mesh(auraPlaneGeo, coronaAuraMat);
  const auraCrossA = new THREE.Mesh(auraPlaneGeo, coronaSideMat);
  auraCrossA.rotation.y = 0.58;
  auraCrossA.scale.set(0.94, 0.94, 1.0);
  const auraCrossB = new THREE.Mesh(auraPlaneGeo, coronaSideMat);
  auraCrossB.rotation.y = -0.58;
  auraCrossB.scale.set(0.94, 0.94, 1.0);
  coronaAuraMesh.add(auraMain, auraCrossA, auraCrossB);
  grp.add(coronaAuraMesh);

  // 2) Bold Sculpted Volumetric Curved-Flame 12-Spire 3D Solar Corona Wreath (thick 3D depth so side view pops!)
  const makeCurvedCoronaGeo = (cacheKey, innerR, baseR, topR, majorR, minorR, depth, bevThick = 0.028) =>
    cachedGeometry(cacheKey, () => {
      const sh = new THREE.Shape();
      const spikes = 12;
      const step = (Math.PI * 2) / spikes;
      for (let i = 0; i < spikes; i++) {
        const aTip = Math.PI / 2 + i * step;
        const aPrev = aTip - step * 0.5;
        const aNext = aTip + step * 0.5;
        const isTop = i === 0;
        const isMajor = i % 2 === 0;
        const rTip = isTop ? topR : isMajor ? majorR : minorR;
        const lean = isTop ? 0 : (i % 2 === 0 ? 1 : -1) * 0.095;

        const px = Math.cos(aPrev) * baseR;
        const py = Math.sin(aPrev) * baseR;
        const tx = Math.cos(aTip + lean) * rTip;
        const ty = Math.sin(aTip + lean) * rTip;
        const nx = Math.cos(aNext) * baseR;
        const ny = Math.sin(aNext) * baseR;

        // Curved inward-pinched flame tongue control points (authentic solar prominence licks!)
        const c1a = aTip - step * 0.17 + lean * 0.45;
        const c2a = aTip + step * 0.17 + lean * 0.45;
        const cR = baseR + (rTip - baseR) * 0.44;

        if (i === 0) sh.moveTo(px, py);
        sh.quadraticCurveTo(Math.cos(c1a) * cR, Math.sin(c1a) * cR, tx, ty);
        sh.quadraticCurveTo(Math.cos(c2a) * cR, Math.sin(c2a) * cR, nx, ny);
      }
      sh.closePath();
      const hole = new THREE.Path();
      hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
      sh.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(sh, {
        depth,
        bevelEnabled: true,
        bevelThickness: bevThick,
        bevelSize: 0.014,
        bevelSegments: 2,
        curveSegments: 14,
      });
      geo.translate(0, 0, -depth * 0.5);
      return geo;
    });

  // Outer sculpted volumetric solar-amber curved flames (depth 0.145 + bevel = ~0.21m thick side silhouette!)
  const outerCoronaGeo = makeCurvedCoronaGeo('v1_v3_solar_flames_outer_vol', 0.65, 0.75, 1.24, 1.03, 0.90, 0.145, 0.032);
  const coronaMesh = addOutline(
    new THREE.Mesh(outerCoronaGeo, new THREE.MeshBasicMaterial({ color: lava })),
    0.017,
    INK_HEX
  );
  grp.add(coronaMesh);

  // Inner hot champagne-gold flame tongues protruding cleanly on front & back faces (`depth 0.180`)!
  const innerCoronaGeo = makeCurvedCoronaGeo('v1_v3_solar_flames_inner_vol', 0.66, 0.72, 1.08, 0.90, 0.82, 0.180, 0.024);
  const innerFlameMesh = new THREE.Mesh(innerCoronaGeo, new THREE.MeshBasicMaterial({ color: 0xfff0b8 }));
  grp.add(innerFlameMesh);

  // 3) Bold Sculptural Incandescent White-Gold Eclipse Diamond Ring + Pitch-Black Obsidian Inner Rim (thick 3D torus!)
  const innerGoldRim = new THREE.Mesh(
    cachedGeometry('v1_v3_eclipse_whitegold_rim_vol', () => new THREE.TorusGeometry(0.71, 0.082, 10, 36)),
    new THREE.MeshBasicMaterial({ color: 0xfff8dc })
  );
  const eclipseBand = new THREE.Mesh(
    cachedGeometry('v1_v3_eclipse_black_rim_vol', () => new THREE.TorusGeometry(0.655, 0.068, 10, 34)),
    new THREE.MeshBasicMaterial({ color: 0x0b0414 })
  );
  grp.add(innerGoldRim, eclipseBand);

  // 4) Slowly Orbiting Inner Solar-Eclipse Diamond Sparks (`innerSpinRing`)
  const innerSpinRing = new THREE.Group();
  const pipGeo = cachedGeometry('v1_v2_halo_spark_pip', () => new THREE.OctahedronGeometry(0.048, 0));
  const pipMatGold = new THREE.MeshBasicMaterial({ color: 0xfff6d0 });
  const pipMatViolet = new THREE.MeshBasicMaterial({ color: 0xd8b4fe });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pip = new THREE.Mesh(pipGeo, i % 2 === 0 ? pipMatGold : pipMatViolet);
    pip.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0.0);
    pip.rotation.z = a;
    pip.scale.set(0.76, 1.48, 1.45);
    innerSpinRing.add(pip);
  }
  grp.add(innerSpinRing);

  // 5) LIVING SOLAR ECLIPSE CAST-ANIMATION RIG (`eclipseCastFX`) — VOLUMETRIC 360° SUPERNOVA ON MEGABOMBA!
  // 5A) Pitch-Black Total Solar Eclipse Singularity Core + Bold Volumetric Diamond-Ring Corona
  const eclipseSingularity = new THREE.Group();
  eclipseSingularity.visible = false;
  const blackSunCore = new THREE.Mesh(
    cachedGeometry('v1_v3_cast_blacksun_core_vol', () => new THREE.CylinderGeometry(0.58, 0.58, 0.16, 28)),
    new THREE.MeshBasicMaterial({ color: 0x06020d })
  );
  blackSunCore.rotation.x = Math.PI / 2;
  const eclipseDiamondMat = new THREE.MeshBasicMaterial({
    color: 0xfff7d6,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const diamondRing = new THREE.Mesh(
    cachedGeometry('v1_v3_cast_diamond_ring_vol', () => new THREE.TorusGeometry(0.60, 0.115, 10, 32)),
    eclipseDiamondMat
  );
  const violetRim = new THREE.Mesh(
    cachedGeometry('v1_v3_cast_violet_ring_vol', () => new THREE.TorusGeometry(0.70, 0.088, 10, 32)),
    new THREE.MeshBasicMaterial({
      color: violet,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  // Blazing 3D diamond-ring crown flare star at 12 o'clock of the eclipsed core!
  const diamondStar = new THREE.Mesh(
    cachedGeometry('v1_v2_cast_diamond_star', () => new THREE.OctahedronGeometry(0.18, 0)),
    eclipseDiamondMat
  );
  diamondStar.position.set(0, 0.62, 0);
  diamondStar.scale.set(1.25, 1.85, 1.10);
  eclipseSingularity.add(blackSunCore, diamondRing, violetRim, diamondStar);
  grp.add(eclipseSingularity);

  // 5B) 8 Spinning Planar + 4 Volumetric Angled Supernova Prominence Sunbeams (reads dramatically from front & side!)
  const eclipseRays = new THREE.Group();
  eclipseRays.visible = false;
  const rayMatGold = new THREE.MeshBasicMaterial({
    color: lavaBright,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rayMatViolet = new THREE.MeshBasicMaterial({
    color: violet,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rayGeo = cachedGeometry('v1_v2_cast_supernova_ray', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.62);
    sh.lineTo(0.12, 1.05);
    sh.lineTo(0, 1.88);
    sh.lineTo(-0.12, 1.05);
    sh.closePath();
    return new THREE.ShapeGeometry(sh);
  });
  for (let i = 0; i < 8; i++) {
    const ray = new THREE.Mesh(rayGeo, i % 2 === 0 ? rayMatGold : rayMatViolet);
    ray.rotation.z = (i / 8) * Math.PI * 2;
    eclipseRays.add(ray);
    if (i % 2 === 0) {
      const sideRay = new THREE.Mesh(rayGeo, i % 4 === 0 ? rayMatGold : rayMatViolet);
      sideRay.rotation.z = (i / 8) * Math.PI * 2;
      sideRay.rotation.y = Math.PI / 2;
      eclipseRays.add(sideRay);
    }
  }
  grp.add(eclipseRays);

  // 5C) Expanding Bold Volumetric Back-Halo Corona Shockwave Ring pulsing repeatedly off Vulkanox's back!
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: goldBright,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const eclipseShockRing = new THREE.Mesh(
    cachedGeometry('v1_v3_cast_back_shockring_vol', () => new THREE.TorusGeometry(0.76, 0.082, 10, 34)),
    shockRingMat
  );
  eclipseShockRing.visible = false;
  grp.add(eclipseShockRing);

  grp.traverse((c) => {
    c.userData.noFlash = true;
  });
  grp.userData.fixedSpireBackHalo = true;
  grp.userData.innerSpinRing = innerSpinRing;
  grp.userData.eclipseCastFX = {
    coronaAuraMesh,
    coronaAuraMat,
    coronaSideMat,
    eclipseSingularity,
    eclipseDiamondMat,
    eclipseRays,
    rayMatGold,
    rayMatViolet,
    eclipseShockRing,
    shockRingMat,
  };
  return grp;
}

/**
 * Builds one side of Vulkanox's V3 Floating Astral Crystal Wings (`isFloatingShards`) at Seleneira S1 Gemstone Standard!
 * - Sweeping S-curved golden talon shoulder-claw bracket + royal twilight-violet crystalline inner webbing
 * - 6 Perfect Cut 3D Multi-Faceted Amethyst Gemstone Crystal Prisms per side (12 crystals total!):
 *   4 Grand Sweeping V3 Radial Crystal Spears + 2 Floating Satellite Cut-Crystal Slivers,
 *   EVERY crystal sculpted from 4 symmetric front-and-back 3D octahedron refraction layers
 *   (luminous pale-lilac outer shell w/ crisp ink outline + rich amethyst heart + deep royal-violet root shadow
 *    + razor pure-white crystal specular glint) + golden filigree crystal-root collar + starlight motes
 *   + hidden golden-amethyst `crystalOverdriveMeshes` that blaze during Megabomba Solar Eclipse Surge!
 */
function makeVulkanoxAstralCrystalWing(side, p) {
  const pivot = new THREE.Group();
  const s = side;
  const gold = p.trim || 0xf5c451;
  const goldBright = p.trimBright || 0xffe596;

  // 1) Ornate Sweeping S-Curved Golden Talon Shoulder-Claw Wing Frame (mirrored cleanly on X!)
  const bracketGrp = new THREE.Group();
  bracketGrp.scale.x = s;
  const bracketGeo = cachedGeometry('v3_v2_wing_gold_bracket', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0.02, -0.10);
    sh.bezierCurveTo(0.24, -0.10, 0.44, 0.10, 0.58, 0.36);
    sh.bezierCurveTo(0.64, 0.47, 0.70, 0.55, 0.78, 0.60);
    sh.bezierCurveTo(0.62, 0.53, 0.49, 0.43, 0.42, 0.28);
    sh.bezierCurveTo(0.32, 0.13, 0.20, 0.04, 0.02, 0.07);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: 0.070,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 10,
    });
    geo.translate(0, 0, -0.035);
    return geo;
  });
  const bracketMesh = addOutline(new THREE.Mesh(bracketGeo, makeToonMat(gold, goldBright, 0.24)), 0.018, INK_HEX);

  // Scalloped twilight-violet crystalline inner webbing nestled inside the golden claw arm
  const vaneGeo = cachedGeometry('v3_v2_wing_inner_vane', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0.06, -0.04);
    sh.bezierCurveTo(0.32, 0.04, 0.48, 0.20, 0.62, 0.40);
    sh.bezierCurveTo(0.55, 0.22, 0.50, 0.08, 0.52, -0.02);
    sh.bezierCurveTo(0.42, -0.05, 0.36, -0.14, 0.34, -0.22);
    sh.bezierCurveTo(0.24, -0.18, 0.16, -0.20, 0.06, -0.24);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 1,
      curveSegments: 8,
    });
    geo.translate(0, 0, -0.022);
    return geo;
  });
  const vaneMesh = addOutline(new THREE.Mesh(vaneGeo, makeToonMat(0x52288a, 0xa855f7, 0.32)), 0.015, INK_HEX);
  vaneMesh.position.z = -0.010;
  bracketGrp.add(bracketMesh, vaneMesh);
  pivot.add(bracketGrp);

  // 2) Seleneira S1 Multi-Layered 3D Perfect-Cut Faceted Amethyst Crystal Prisms (6 per side = 12 total!)
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xf0deff }); // Luminous pale-lilac cut facet shell
  const midMat = new THREE.MeshBasicMaterial({ color: 0xb66ef7 });   // Rich vibrant amethyst heart
  const deepMat = new THREE.MeshBasicMaterial({ color: 0x5b189a });  // Deep royal-violet root shadow facet
  const specMat = new THREE.MeshBasicMaterial({ color: 0xffffff });  // Pure-white diamond edge glint
  const goldSparkMat = new THREE.MeshBasicMaterial({ color: goldBright });
  const goldCollarMat = makeToonMat(gold, goldBright, 0.26);

  // Exact V3 heroic sweeping radial fan + 2 Seleneira-style floating satellite crystal slivers!
  const shardSpecs = [
    { x: s * 1.06, y: 0.78, z: -0.06, rotZ: -s * 0.76, len: 1.56, wid: 0.32, ph: 0.0, main: true },  // Towering upper amethyst spear
    { x: s * 1.24, y: 0.28, z: -0.09, rotZ: -s * 1.24, len: 1.40, wid: 0.29, ph: 1.1, main: true },  // Sweeping upper-mid royal crystal
    { x: s * 1.12, y: -0.18, z: -0.09, rotZ: -s * 1.66, len: 1.14, wid: 0.25, ph: 2.2, main: true }, // Lower-mid faceted crystal blade
    { x: s * 0.84, y: -0.54, z: -0.06, rotZ: -s * 2.08, len: 0.84, wid: 0.20, ph: 3.3, main: true }, // Lower angled crystal prism
    { x: s * 0.72, y: 0.92, z: -0.02, rotZ: -s * 0.50, len: 0.62, wid: 0.16, ph: 4.1, main: false }, // Floating inner upper crystal sliver
    { x: s * 1.38, y: -0.02, z: -0.11, rotZ: -s * 1.48, len: 0.58, wid: 0.15, ph: 5.0, main: false }, // Floating outer trailing diamond prism
  ];

  const floatingShards = [];
  const crystalOverdriveMeshes = [];
  for (let i = 0; i < shardSpecs.length; i++) {
    const f = shardSpecs[i];
    const shGrp = new THREE.Group();
    shGrp.position.set(f.x, f.y, f.z);
    shGrp.rotation.set(0.04, -s * 0.14, f.rotZ);
    shGrp.userData.basePos = [f.x, f.y, f.z];
    shGrp.userData.phase = f.ph;

    // Layer 1: Outer luminous pale-lilac cut diamond prism shell with crisp comic ink outline
    const shell = addOutline(new THREE.Mesh(PRIM.octa(), outerMat), 0.024, INK_HEX);
    shell.scale.set(f.wid, f.len * 0.52, 0.090);
    shGrp.add(shell);

    // Layer 2: Rich glowing amethyst faceted heart (symmetric front & back!)
    const heart = new THREE.Mesh(PRIM.octa(), midMat);
    heart.position.set(0, -f.len * 0.015, 0);
    heart.scale.set(f.wid * 0.75, f.len * 0.44, 0.106);
    shGrp.add(heart);

    // Layer 3: Deep royal-violet crystal root shadow facet (symmetric front & back!)
    const rootGem = new THREE.Mesh(PRIM.octa(), deepMat);
    rootGem.position.set(0, -f.len * 0.17, 0);
    rootGem.scale.set(f.wid * 0.52, f.len * 0.25, 0.114);
    shGrp.add(rootGem);

    // Layer 4: Razor-sharp pure-white diamond specular edge glint (symmetric front & back!)
    const glint = new THREE.Mesh(PRIM.octa(), specMat);
    glint.position.set(-s * 0.028, f.len * 0.14, 0);
    glint.scale.set(f.wid * 0.24, f.len * 0.30, 0.120);
    shGrp.add(glint);

    // Layer 5: Gilded crystal-root collar & floating golden 4-point starlight mote near outer tip!
    if (f.main) {
      const collar = addOutline(new THREE.Mesh(PRIM.octa(), goldCollarMat), 0.014, INK_HEX);
      collar.position.set(0, -f.len * 0.44, 0);
      collar.scale.set(f.wid * 0.54, f.len * 0.11, 0.115);
      shGrp.add(collar);

      const mote = new THREE.Mesh(PRIM.octa(), goldSparkMat);
      mote.position.set(s * 0.08, f.len * 0.56, 0.04);
      mote.scale.set(0.044, 0.068, 0.044);
      shGrp.add(mote);

      // Layer 6: Hidden Additive Golden-Amethyst Overdrive Sheath (IGNITES during Solar Eclipse Cast!)
      const ovMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffcf54 : 0xd8b4fe,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ovMesh = new THREE.Mesh(PRIM.octa(), ovMat);
      ovMesh.visible = false;
      const bx = f.wid * 1.42;
      const by = f.len * 0.62;
      const bz = 0.16;
      ovMesh.scale.set(bx, by, bz);
      ovMesh.userData = { bx, by, bz, noFlash: true };
      shGrp.add(ovMesh);
      crystalOverdriveMeshes.push(ovMesh);
    }

    pivot.add(shGrp);
    floatingShards.push(shGrp);
  }

  pivot.traverse((c) => {
    c.userData.noFlash = true;
  });
  pivot.userData.isCrystalWing = true;
  pivot.userData.isFloatingShards = true;
  pivot.userData.floatingShards = floatingShards;
  pivot.userData.crystalOverdriveMeshes = crystalOverdriveMeshes;
  pivot.userData.baseY = 1.00;
  return pivot;
}

/**
 * Builds Vulkanox V1 Ascended Swirling Solar-Amber & Eclipse-Violet Ground Mandala beneath his boots!
 */
function makeSolarCoronaMandala() {
  const grp = new THREE.Group();
  grp.position.y = 0.054;
  const disc = new THREE.Mesh(
    cachedGeometry('v1_mandala_idle_plane', () => new THREE.PlaneGeometry(2.68, 2.68)),
    new THREE.MeshBasicMaterial({
      map: getSolarCoronaMandalaTexture(false),
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  grp.add(disc);
  grp.userData.isMandala = true;
  grp.traverse((c) => {
    c.userData.noFlash = true;
  });
  return grp;
}

/**
 * Builds Vulkanox Hybrid V1 + V3 ("Titán de la Corona Solar" — Polish v2) 1-to-1 Sculpted 3D God Model!
 * - True Ascension of Gods heroic chibi proportions (massive sculpted armored knight/forge greathelm matching
 *   Classic Vulkanox & Seleneira S1 head-to-body ratio!) with central golden dome keel, armored gilded ear-bosses,
 *   heavy cheek-plates, wide recessed pitch-black visor, bold glowing amber eyes, sculpted metallic chin-bevor with
 *   breathing vents, prominent Black-Sun crown crest, and mighty curved golden bull-forge horns.
 * - Colossal curved-flame Solar Eclipse Back Halo (`makeSolarCoronaBackHalo`) with 512x512 eclipse plasma aura
 *   and full Total Solar Eclipse Supernova cast animation rig (`eclipseCastFX`).
 * - Seleneira S1-grade 12-crystal 3D faceted amethyst V3 Astral Crystal Wings (`makeVulkanoxAstralCrystalWing`).
 */
function buildVulkanoxSolarCoronaModel(ascended, skin) {
  const p = skin.palette;
  // Cool twilight slate-obsidian basalt (zero warm brown wash!) so gold trim & solar-amber veins POP!
  const bodyCol = 0x2b2342;
  const bodyLight = 0x4c3f73;
  const bodyDark = 0x1a142b;
  const plateCol = 0x3b305c;
  const coolEmissive = 0x1b1236;
  const gold = p.trim || 0xf5c451;
  const goldBright = p.trimBright || 0xffe596;
  const goldDeep = p.trimDeep || 0xc48b2d;
  const lava = p.lava || 0xff9224;
  const lavaBright = p.lavaBright || 0xffcf54;
  const lavaCore = p.lavaCore || 0xfff4c2;
  const violet = p.lavaSecondary || 0xa855f7;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 1) Foot Sticker & Ambient Aura Ring (Ascended replaces aura with bespoke Solar Corona Mandala!)
  const footMat = new THREE.MeshBasicMaterial({
    map: getFootRingTexture(ascended ? '#ffcf54' : '#a855f7', '#130c1c'),
    transparent: true,
    opacity: ascended ? 0.88 : 0.94,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(
    cachedGeometry('god_foot_disc', () => new THREE.PlaneGeometry(1.60, 1.60)),
    footMat
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.035;
  shadowBlob.userData.noFlash = true;
  root.add(shadowBlob);

  const auraMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture(ascended ? '#ff9224' : '#a855f7'),
    transparent: true,
    opacity: ascended ? 0.0 : 0.84,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(
    cachedGeometry('god_aura_plane', () => new THREE.PlaneGeometry(2.38, 2.38)),
    auraMat
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.055;
  auraRing.userData.noFlash = true;
  root.add(auraRing);

  let footFlameCrown = null;
  if (ascended) {
    footFlameCrown = makeSolarCoronaMandala();
    root.add(footFlameCrown);
  }

  // 2) Heavy Armored Sculpted Titan Legs, Knee-Guards & Sabatons (`leftLeg`, `rightLeg`)
  const buildTitanLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.25, 0.42, 0);
    const parts = [
      { g: PRIM.cyl(8, 0.56, 0.46), c: bodyDark, p: [0, -0.05, 0], s: [0.28, 0.18, 0.28] },
      { g: PRIM.cyl(8, 0.58, 0.48), c: plateCol, p: [0, -0.20, 0.01], s: [0.31, 0.22, 0.32] },
      { g: PRIM.cyl(8, 0.60, 0.54), c: gold, p: [0, -0.12, 0.02], s: [0.33, 0.062, 0.34] },
      { g: PRIM.ico1(), c: ascended ? gold : bodyLight, p: [0, -0.10, 0.15], s: [0.15, 0.13, 0.09] },
      { g: PRIM.ico1(), c: bodyCol, p: [0, -0.33, 0.06], s: [0.28, 0.15, 0.38] },
      { g: PRIM.ico1(), c: gold, p: [0, -0.35, 0.15], s: [0.22, 0.10, 0.22] },
    ];
    if (ascended) {
      parts.push(
        { g: PRIM.octa(), c: lavaBright, p: [0, -0.10, 0.20], s: [0.085, 0.095, 0.058] },
        { g: PRIM.cone(4), c: gold, p: [0, -0.32, -0.13], r: [-1.1, 0, 0], s: [0.075, 0.13, 0.075] }
      );
    }
    legPivot.add(buildMergedParts(parts, 0.034, true, coolEmissive, 0.06));
    if (ascended) {
      const shinCrack = new THREE.Mesh(
        cachedGeometry('v1_shin_crack', () => new THREE.BoxGeometry(0.14, 0.034, 0.032)),
        new THREE.MeshBasicMaterial({ color: lava })
      );
      shinCrack.position.set(side * 0.03, -0.21, 0.168);
      shinCrack.rotation.z = side * 0.48;
      shinCrack.userData.noFlash = true;
      legPivot.add(shinCrack);
    }
    return legPivot;
  };
  const leftLeg = buildTitanLeg(-1);
  const rightLeg = buildTitanLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // 3) Compact Heroic Chibi Basalt-Gold Cuirass, Belt, Tabards, Pauldrons & Heavy Gauntlets
  //    (Proportioned cleanly beneath the big iconic armored greathelm — matching Classic & Seleneira S1!)
  const tabardGeo = getPointedTabardGeo();
  const armorParts = [
    // Tapered heroic titan cuirass (compact chibi height y = 0.56..1.08 so the greathelm dominates!)
    { g: PRIM.cyl(8, 0.56, 0.46), c: bodyCol, p: [0, 0.80, 0], s: [0.98, 0.58, 0.76] },
    { g: PRIM.ico1(), c: plateCol, p: [0, 0.92, 0.04], s: [0.84, 0.34, 0.56] },
    { g: PRIM.cyl(8, 0.54, 0.48), c: bodyDark, p: [0, 0.60, 0], s: [0.84, 0.22, 0.66] },
    // Armored gilded gorget collar cradling the greathelm cleanly
    { g: PRIM.cyl(8, 0.58, 0.52), c: bodyDark, p: [0, 1.11, -0.02], s: [0.76, 0.12, 0.64] },
    { g: PRIM.cyl(8, 0.60, 0.56), c: gold, p: [0, 1.08, 0.02], s: [0.80, 0.068, 0.68] },
    // Sculpted V-shaped golden pectoral trim bands
    { g: PRIM.box(), c: gold, p: [-0.21, 0.88, 0.30], r: [0.06, 0.22, -0.44], s: [0.34, 0.064, 0.068] },
    { g: PRIM.box(), c: gold, p: [0.21, 0.88, 0.30], r: [0.06, -0.22, 0.44], s: [0.34, 0.064, 0.068] },
    // Heavy antique-gold waist belt + center diamond clasp
    { g: PRIM.cyl(8, 0.58, 0.54), c: goldDeep, p: [0, 0.54, 0.01], s: [0.90, 0.12, 0.72] },
    { g: PRIM.cyl(8, 0.60, 0.56), c: gold, p: [0, 0.57, 0.02], s: [0.92, 0.052, 0.74] },
    { g: PRIM.octa(), c: goldBright, p: [0, 0.54, 0.35], s: [0.18, 0.22, 0.11] },
    // Layered Front & Back Pointed Battle Tabard + Armored Hip Faulds
    { g: tabardGeo, c: ascended ? 0x4b2a78 : plateCol, p: [0, 0.46, 0.30], r: [-0.08, 0, 0], s: [0.44, 0.42, 0.86] },
    { g: tabardGeo, c: gold, p: [0, 0.47, 0.28], r: [-0.08, 0, 0], s: [0.52, 0.47, 0.60] },
    { g: tabardGeo, c: ascended ? 0x4b2a78 : plateCol, p: [0, 0.46, -0.30], r: [0.10, Math.PI, 0], s: [0.52, 0.42, 0.86] },
    { g: tabardGeo, c: gold, p: [0, 0.47, -0.28], r: [0.10, Math.PI, 0], s: [0.60, 0.47, 0.60] },
    // Side hip armor faulds
    { g: PRIM.box(), c: plateCol, p: [-0.42, 0.43, 0.02], r: [0, 0, 0.24], s: [0.14, 0.28, 0.36] },
    { g: PRIM.box(), c: gold, p: [-0.44, 0.31, 0.02], r: [0, 0, 0.24], s: [0.16, 0.056, 0.39] },
    { g: PRIM.box(), c: plateCol, p: [0.42, 0.43, 0.02], r: [0, 0, -0.24], s: [0.14, 0.28, 0.36] },
    { g: PRIM.box(), c: gold, p: [0.44, 0.31, 0.02], r: [0, 0, -0.24], s: [0.16, 0.056, 0.39] },
    // Back Armored Furnace Reactor Drum (visible in BOTH Base & Ascended Back Views — matches V1!)
    { g: PRIM.cyl(10, 0.54, 0.52), c: bodyDark, p: [0, 0.86, -0.30], r: [Math.PI / 2, 0, 0], s: [0.50, 0.16, 0.50] },
    { g: PRIM.cyl(10, 0.58, 0.56), c: gold, p: [0, 0.86, -0.34], r: [Math.PI / 2, 0, 0], s: [0.43, 0.11, 0.43] },
    { g: PRIM.cyl(10, 0.50, 0.50), c: 0x10081a, p: [0, 0.86, -0.39], r: [Math.PI / 2, 0, 0], s: [0.26, 0.075, 0.26] },
    // Sculpted Domed Basalt-Gold Pauldrons (positioned snugly below the wide greathelm!)
    { g: PRIM.ico1(), c: plateCol, p: [-0.53, 1.00, 0.0], r: [0, 0, 0.24], s: [0.42, 0.32, 0.46] },
    { g: PRIM.cyl(8, 0.62, 0.56), c: gold, p: [-0.56, 0.90, 0.0], r: [0, 0, 0.28], s: [0.45, 0.078, 0.48] },
    { g: PRIM.ico1(), c: plateCol, p: [0.53, 1.00, 0.0], r: [0, 0, -0.24], s: [0.42, 0.32, 0.46] },
    { g: PRIM.cyl(8, 0.62, 0.56), c: gold, p: [0.56, 0.90, 0.0], r: [0, 0, -0.28], s: [0.45, 0.078, 0.48] },
    // Chunky Armored Arms, Heavy Gauntlets & Clenched Titan Fists
    { g: PRIM.cyl(8, 0.52, 0.46), c: bodyDark, p: [-0.54, 0.78, 0.04], r: [0.10, 0, 0.14], s: [0.25, 0.23, 0.25] },
    { g: PRIM.cyl(8, 0.56, 0.50), c: plateCol, p: [-0.58, 0.62, 0.08], r: [0.18, 0, 0.10], s: [0.28, 0.24, 0.28] },
    { g: PRIM.cyl(8, 0.58, 0.54), c: gold, p: [-0.58, 0.70, 0.07], r: [0.16, 0, 0.10], s: [0.31, 0.066, 0.31] },
    { g: PRIM.ico1(), c: bodyCol, p: [-0.60, 0.49, 0.12], s: [0.22, 0.18, 0.22] },
    { g: PRIM.cyl(8, 0.52, 0.46), c: bodyDark, p: [0.54, 0.78, 0.04], r: [0.10, 0, -0.14], s: [0.25, 0.23, 0.25] },
    { g: PRIM.cyl(8, 0.56, 0.50), c: plateCol, p: [0.58, 0.62, 0.08], r: [0.18, 0, -0.10], s: [0.28, 0.24, 0.28] },
    { g: PRIM.cyl(8, 0.58, 0.54), c: gold, p: [0.58, 0.70, 0.07], r: [0.16, 0, -0.10], s: [0.31, 0.066, 0.31] },
    { g: PRIM.ico1(), c: bodyCol, p: [0.60, 0.49, 0.12], s: [0.22, 0.18, 0.22] },
  ];

  // 8 Radiating Golden Solar Rays around the Back Furnace Black-Sun Seal (Base & Ascended Back View!)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    armorParts.push({
      g: PRIM.cone(4),
      c: ascended ? lavaBright : gold,
      p: [Math.cos(a) * 0.21, 0.86 + Math.sin(a) * 0.21, -0.39],
      r: [0, 0, a - Math.PI / 2],
      s: [0.052, 0.115, 0.040],
    });
  }

  if (ascended) {
    armorParts.push(
      // Ascended Extra Layered Shoulder Trim + Curved Upward Golden Shoulder Horns (matching V1 Hero!)
      { g: PRIM.ico1(), c: gold, p: [-0.56, 1.12, 0.0], r: [0, 0, 0.34], s: [0.38, 0.12, 0.42] },
      { g: PRIM.ico1(), c: gold, p: [0.56, 1.12, 0.0], r: [0, 0, -0.34], s: [0.38, 0.12, 0.42] },
      { g: PRIM.cone(5), c: goldBright, p: [-0.71, 1.24, -0.02], r: [0, 0, 0.64], s: [0.12, 0.30, 0.12] },
      { g: PRIM.cone(5), c: goldBright, p: [0.71, 1.24, -0.02], r: [0, 0, -0.64], s: [0.12, 0.30, 0.12] },
      // Golden Solar Chest Ring housing the blazing Solar Furnace Core
      { g: PRIM.cyl(10, 0.56, 0.56), c: gold, p: [0, 0.86, 0.31], r: [Math.PI / 2, 0, 0], s: [0.24, 0.075, 0.24] },
      // Golden forearm cuff spikes
      { g: PRIM.octa(), c: goldBright, p: [-0.67, 0.62, 0.12], s: [0.095, 0.17, 0.11] },
      { g: PRIM.octa(), c: goldBright, p: [0.67, 0.62, 0.12], s: [0.095, 0.17, 0.11] }
    );
  }
  bodyGroup.add(buildMergedParts(armorParts, 0.040, true, coolEmissive, 0.06));

  // 4) MASSIVE ICONIC CHIBI ARMORED FORGE GREATHELM (Matches Classic Vulkanox `1.16` & Seleneira S1 `1.14`!)
  //    True knight/titan armor construction: broad domed skull, central golden keel ridge, armored ear-bosses,
  //    sculpted heavy cheek-plates, deep wide T-visor, armored chin-bevor with vents & curved golden bull horns!
  const headParts = [
    // Massive rounded twilight-basalt armored greathelm skull dome (`z_front = 0.46`, width = 1.14, height = 0.98!)
    { g: PRIM.ico1(), c: plateCol, p: [0, 1.56, -0.04], s: [1.14, 0.98, 1.00] },
    // Layered lower armored helm jaw-skirt / neck flange wrapping smoothly around the rear & sides
    { g: PRIM.cyl(10, 0.54, 0.52), c: bodyCol, p: [0, 1.26, -0.04], s: [1.06, 0.28, 0.92] },
    // Armored central golden knight-helm spine keel running front-to-back over the dome
    { g: PRIM.box(), c: gold, p: [0, 2.02, -0.06], r: [-0.14, 0, 0], s: [0.12, 0.11, 0.78] },
    { g: PRIM.box(), c: goldDeep, p: [0, 1.80, -0.48], r: [-0.72, 0, 0], s: [0.11, 0.10, 0.36] },
    // Rear horizontal armored helm nape-plate & golden trim bar (clean heroic knight armor from behind!)
    { g: PRIM.cyl(10, 0.54, 0.56), c: gold, p: [0, 1.19, -0.06], s: [1.04, 0.068, 0.90] },
    // Twin Armored Gilded Ear-Boss Discs & Rivet Studs on left/right temples (pure heavy knight armor DNA!)
    { g: PRIM.cyl(10, 0.52, 0.52), c: bodyDark, p: [-0.56, 1.48, -0.02], r: [0, 0, Math.PI / 2], s: [0.30, 0.13, 0.30] },
    { g: PRIM.cyl(10, 0.52, 0.52), c: gold, p: [-0.60, 1.48, -0.02], r: [0, 0, Math.PI / 2], s: [0.19, 0.09, 0.19] },
    { g: PRIM.cyl(10, 0.52, 0.52), c: bodyDark, p: [0.56, 1.48, -0.02], r: [0, 0, Math.PI / 2], s: [0.30, 0.13, 0.30] },
    { g: PRIM.cyl(10, 0.52, 0.52), c: gold, p: [0.60, 1.48, -0.02], r: [0, 0, Math.PI / 2], s: [0.19, 0.09, 0.19] },
    // Heavy Sculpted Armored Cheek-Plates & Thick Golden Visor Side Frames flanking the wide recessed visor!
    { g: PRIM.ico1(), c: plateCol, p: [-0.44, 1.43, 0.30], r: [0, 0.24, 0.08], s: [0.28, 0.46, 0.36] },
    { g: PRIM.ico1(), c: plateCol, p: [0.44, 1.43, 0.30], r: [0, -0.24, -0.08], s: [0.28, 0.46, 0.36] },
    { g: PRIM.box(), c: gold, p: [-0.36, 1.44, 0.47], r: [0, 0.22, 0.08], s: [0.080, 0.40, 0.11] },
    { g: PRIM.box(), c: gold, p: [0.36, 1.44, 0.47], r: [0, -0.22, -0.08], s: [0.080, 0.40, 0.11] },
    // Bold Angled Golden V-Brow Armor Diadem cleanly framing the top of the visor (`y = 1.72`)!
    { g: PRIM.box(), c: goldBright, p: [-0.20, 1.72, 0.48], r: [0.14, 0.16, 0.24], s: [0.42, 0.095, 0.13] },
    { g: PRIM.box(), c: goldBright, p: [0.20, 1.72, 0.48], r: [0.14, -0.16, -0.24], s: [0.42, 0.095, 0.13] },
    // Central Armored Golden Nasal-Guard Wedge descending cleanly between the eyes (zero eye overlap!)
    { g: PRIM.cone(4), c: goldBright, p: [0, 1.63, 0.53], r: [Math.PI, 0, 0], s: [0.11, 0.18, 0.09] },
    // Heavy Sculpted Armored Chin-Bevor / Lower Jawplate framing the bottom of the visor (`y = 1.21`)!
    { g: PRIM.box(), c: plateCol, p: [0, 1.21, 0.44], s: [0.56, 0.18, 0.20] },
    { g: PRIM.box(), c: gold, p: [0, 1.29, 0.47], s: [0.58, 0.055, 0.15] },
    { g: PRIM.box(), c: goldDeep, p: [0, 1.13, 0.46], s: [0.46, 0.048, 0.14] },
    // Gilded Armored Horn Sockets + Twin Mighty Sweeping Curved Bull-Forge Horns (3 tapered segments each!)
    { g: PRIM.cyl(8, 0.56, 0.50), c: goldDeep, p: [-0.48, 1.78, 0.04], r: [-0.06, 0, 0.82], s: [0.24, 0.14, 0.24] },
    { g: PRIM.cyl(7, 0.52, 0.40), c: goldDeep, p: [-0.56, 1.92, 0.06], r: [-0.08, 0, 0.68], s: [0.21, 0.28, 0.21] },
    { g: PRIM.cyl(7, 0.42, 0.30), c: gold, p: [-0.66, 2.14, 0.10], r: [-0.10, 0, 0.24], s: [0.18, 0.28, 0.18] },
    { g: PRIM.cone(6), c: goldBright, p: [-0.64, 2.38, 0.13], r: [0.06, 0, -0.18], s: [0.14, 0.28, 0.14] },
    { g: PRIM.cyl(8, 0.56, 0.50), c: goldDeep, p: [0.48, 1.78, 0.04], r: [-0.06, 0, -0.82], s: [0.24, 0.14, 0.24] },
    { g: PRIM.cyl(7, 0.52, 0.40), c: goldDeep, p: [0.56, 1.92, 0.06], r: [-0.08, 0, -0.68], s: [0.21, 0.28, 0.21] },
    { g: PRIM.cyl(7, 0.42, 0.30), c: gold, p: [0.66, 2.14, 0.10], r: [-0.10, 0, -0.24], s: [0.18, 0.28, 0.18] },
    { g: PRIM.cone(6), c: goldBright, p: [0.64, 2.38, 0.13], r: [0.06, 0, 0.18], s: [0.14, 0.28, 0.14] },
  ];

  if (ascended) {
    headParts.push(
      // Prominent Ascended Black-Sun Eclipse Forehead Crown Crest + 5 Radiant Golden Sun-Flares (matches V1 Hero!)
      { g: PRIM.cyl(12, 0.54, 0.54), c: goldBright, p: [0, 1.90, 0.43], r: [Math.PI / 2 - 0.16, 0, 0], s: [0.32, 0.095, 0.32] },
      { g: PRIM.cyl(12, 0.48, 0.48), c: 0x090412, p: [0, 1.90, 0.47], r: [Math.PI / 2 - 0.16, 0, 0], s: [0.20, 0.06, 0.20] },
      { g: PRIM.cone(4), c: goldBright, p: [0, 2.16, 0.38], r: [-0.18, 0, 0], s: [0.15, 0.34, 0.11] },
      { g: PRIM.cone(4), c: gold, p: [-0.21, 2.06, 0.40], r: [-0.16, 0, 0.48], s: [0.105, 0.24, 0.095] },
      { g: PRIM.cone(4), c: gold, p: [0.21, 2.06, 0.40], r: [-0.16, 0, -0.48], s: [0.105, 0.24, 0.095] },
      { g: PRIM.cone(4), c: gold, p: [-0.28, 1.88, 0.42], r: [-0.12, 0, 0.96], s: [0.085, 0.18, 0.08] },
      { g: PRIM.cone(4), c: gold, p: [0.28, 1.88, 0.42], r: [-0.12, 0, -0.96], s: [0.085, 0.18, 0.08] },
      // 4 Crisp Recessed Dark Metallic Chin-Bevor Breathing Vent Slits (authentic heavy forge-knight armor!)
      { g: PRIM.box(), c: 0x0b0614, p: [-0.135, 1.21, 0.545], s: [0.036, 0.11, 0.028] },
      { g: PRIM.box(), c: 0x0b0614, p: [-0.045, 1.21, 0.550], s: [0.036, 0.11, 0.028] },
      { g: PRIM.box(), c: 0x0b0614, p: [0.045, 1.21, 0.550], s: [0.036, 0.11, 0.028] },
      { g: PRIM.box(), c: 0x0b0614, p: [0.135, 1.21, 0.545], s: [0.036, 0.11, 0.028] }
    );
  }
  bodyGroup.add(buildMergedParts(headParts, 0.042, true, coolEmissive, 0.06));

  // 5) Wide Iconic Recessed Pitch-Black Knight Visor (`z_front = 0.53`) + BIG Bold Glowing Solar-Amber Eyes (`z = 0.555`)!
  const visorBox = buildMergedParts(
    [{ g: PRIM.box(), c: 0x07030e, p: [0, 1.46, 0.435], s: [0.66, 0.36, 0.19] }],
    0.028,
    false
  );
  bodyGroup.add(visorBox);

  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: p.eyes || 0xffb838 });
  const eyeCoreMat = new THREE.MeshBasicMaterial({ color: p.eyeCore || 0xfff6d2 });
  const eyeOuterGeo = cachedGeometry(ascended ? 'v1_v2_eye_asc' : 'v1_v2_eye_base', () =>
    ascended ? new THREE.BoxGeometry(0.188, 0.106, 0.038) : new THREE.BoxGeometry(0.148, 0.182, 0.038)
  );
  const eyeInnerGeo = cachedGeometry(ascended ? 'v1_v2_eye_core_asc' : 'v1_v2_eye_core_base', () =>
    ascended ? new THREE.BoxGeometry(0.128, 0.062, 0.046) : new THREE.BoxGeometry(0.098, 0.122, 0.046)
  );
  for (const s of [-1, 1]) {
    const eg = new THREE.Group();
    eg.position.set(s * 0.168, 1.465, 0.555);
    if (ascended) eg.rotation.z = -s * 0.21; // Fierce heroic angled warrior eyes in Ascended!
    const eo = new THREE.Mesh(eyeOuterGeo, eyeGlowMat);
    const ei = new THREE.Mesh(eyeInnerGeo, eyeCoreMat);
    eg.add(eo, ei);
    eg.traverse((c) => {
      c.userData.noFlash = true;
    });
    bodyGroup.add(eg);
  }

  // 6) Unlit Glowing Solar Furnace Gems & Live Molten Lava Cracks (pop vividly against cool twilight basalt!)
  const jewelGroup = new THREE.Group();
  const lavaMat = new THREE.MeshBasicMaterial({ color: lava });
  const lavaBrightMat = new THREE.MeshBasicMaterial({ color: lavaBright });
  const lavaCoreMat = new THREE.MeshBasicMaterial({ color: lavaCore });

  // Back Furnace Black-Sun Glowing Ring (visible in Base & Ascended!)
  const backSunRing = new THREE.Mesh(
    cachedGeometry('v1_v2_back_sun_ring', () => new THREE.TorusGeometry(0.145, 0.026, 6, 20)),
    lavaBrightMat
  );
  backSunRing.position.set(0, 0.86, -0.415);
  jewelGroup.add(backSunRing);

  if (ascended) {
    // Blazing Chest Solar Furnace Orb
    const chestOrb = addOutline(
      new THREE.Mesh(cachedGeometry('v1_chest_solar_orb', () => new THREE.OctahedronGeometry(0.106, 1)), lavaMat),
      0.015,
      INK_HEX
    );
    chestOrb.position.set(0, 0.86, 0.35);
    const chestGlint = new THREE.Mesh(
      cachedGeometry('v1_chest_solar_glint', () => new THREE.OctahedronGeometry(0.062, 0)),
      lavaCoreMat
    );
    chestGlint.position.set(0, 0.87, 0.392);

    // Belt Radiant Amber Diamond Jewel
    const beltGem = addOutline(
      new THREE.Mesh(cachedGeometry('v1_belt_gem', () => new THREE.OctahedronGeometry(0.098, 0)), lavaBrightMat),
      0.015,
      INK_HEX
    );
    beltGem.position.set(0, 0.54, 0.39);
    beltGem.scale.set(0.95, 1.18, 0.65);

    // Forehead Black-Sun Solar Ring Glint
    const browRing = new THREE.Mesh(
      cachedGeometry('v1_v2_brow_sun_ring', () => new THREE.TorusGeometry(0.118, 0.024, 6, 20)),
      lavaBrightMat
    );
    browRing.position.set(0, 1.90, 0.495);
    browRing.rotation.x = -0.16;

    // Live Unlit Glowing Solar-Amber Magma Cracks across Chest, Pauldrons & Helmet Temples!
    const crackGeo = cachedGeometry('v1_magma_crack_strip', () => new THREE.BoxGeometry(0.20, 0.032, 0.032));
    const crackSpecs = [
      { p: [-0.22, 0.96, 0.32], r: [0.06, 0.24, -0.32], s: [1.0, 1, 1] },
      { p: [0.22, 0.96, 0.32], r: [0.06, -0.24, 0.32], s: [1.0, 1, 1] },
      { p: [-0.17, 0.74, 0.33], r: [0, 0.16, 0.44], s: [0.82, 1, 1] },
      { p: [0.17, 0.74, 0.33], r: [0, -0.16, -0.44], s: [0.82, 1, 1] },
      { p: [-0.58, 1.02, 0.20], r: [0.12, 0.44, 0.36], s: [0.95, 1, 1] },
      { p: [0.58, 1.02, 0.20], r: [0.12, -0.44, -0.36], s: [0.95, 1, 1] },
    ];
    for (let i = 0; i < crackSpecs.length; i++) {
      const cs = crackSpecs[i];
      const cr = new THREE.Mesh(crackGeo, i % 2 === 0 ? lavaMat : lavaBrightMat);
      cr.position.set(cs.p[0], cs.p[1], cs.p[2]);
      cr.rotation.set(cs.r[0], cs.r[1], cs.r[2]);
      cr.scale.set(cs.s[0], cs.s[1], cs.s[2]);
      jewelGroup.add(cr);
    }

    // Forearm Glowing Solar Gems
    for (const s of [-1, 1]) {
      const fGem = addOutline(
        new THREE.Mesh(cachedGeometry('v1_forearm_gem', () => new THREE.OctahedronGeometry(0.058, 0)), lavaBrightMat),
        0.014,
        INK_HEX
      );
      fGem.position.set(s * 0.69, 0.62, 0.14);
      fGem.scale.set(0.75, 1.30, 0.75);
      jewelGroup.add(fGem);
    }
    jewelGroup.add(chestOrb, chestGlint, beltGem, browRing);
  }
  jewelGroup.traverse((c) => {
    c.userData.noFlash = true;
  });
  bodyGroup.add(jewelGroup);

  // 7) Ascended Colossal Blazing Solar Eclipse Back Halo (V1) + 12 Cut-Gemstone Astral Crystal Wings (V3 × Seleneira S1!)
  let ascendedHalo = null;
  let fairyWingL = null;
  let fairyWingR = null;
  if (ascended) {
    ascendedHalo = makeSolarCoronaBackHalo(p);
    ascendedHalo.position.set(0, 1.86, -0.46);
    ascendedHalo.userData.baseY = 1.86;
    bodyGroup.add(ascendedHalo);

    fairyWingL = makeVulkanoxAstralCrystalWing(-1, p);
    fairyWingL.position.set(-0.26, 1.00, -0.30);
    fairyWingR = makeVulkanoxAstralCrystalWing(1, p);
    fairyWingR.position.set(0.26, 1.00, -0.30);
    bodyGroup.add(fairyWingL, fairyWingR);
  }

  // 8) Self-Cast Solar Corona Surge Aura (flares beneath Vulkanox during Megabomba de la Corona Eclipse Supernova!)
  const umbralCastAura = new THREE.Group();
  umbralCastAura.visible = false;
  const ringMat = new THREE.MeshBasicMaterial({
    map: getSolarCoronaMandalaTexture(true),
    transparent: true,
    opacity: 0.90,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const castDisc = new THREE.Mesh(
    cachedGeometry('v1_cast_vortex_disc', () => new THREE.PlaneGeometry(3.4, 3.4)),
    ringMat
  );
  castDisc.rotation.x = -Math.PI / 2;
  castDisc.position.y = 0.068;
  umbralCastAura.add(castDisc);

  const flameMatA = new THREE.MeshBasicMaterial({
    color: lava,
    transparent: true,
    opacity: 0.80,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const flameMatB = new THREE.MeshBasicMaterial({
    color: violet,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const featherGeo = getFeatherBladeGeo();
  const flameTongues = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const tongue = new THREE.Mesh(featherGeo, i % 2 === 0 ? flameMatA : flameMatB);
    tongue.position.set(Math.cos(ang) * 1.05, 0.56, Math.sin(ang) * 1.05);
    tongue.rotation.y = -ang + Math.PI / 2;
    tongue.rotation.x = -0.24;
    tongue.scale.set(0.42, 1.08, 0.36);
    umbralCastAura.add(tongue);
    flameTongues.push(tongue);
  }
  umbralCastAura.traverse((c) => {
    c.userData.noFlash = true;
  });
  umbralCastAura.userData = { ringMat, flameMatA, flameMatB, flameTongues };
  root.add(umbralCastAura);

  // 9) Shared Status Paralysis Icon
  const paralysisIcon = new THREE.Group();
  paralysisIcon.position.set(0, 3.04, 0);
  paralysisIcon.visible = false;
  const boltParts = [
    { g: PRIM.box(), c: lava, p: [0.06, 0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
    { g: PRIM.box(), c: goldBright, p: [0.0, 0.0, 0], r: [0, 0, 0.36], s: [0.26, 0.13, 0.10] },
    { g: PRIM.box(), c: violet, p: [-0.06, -0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
  ];
  const boltMesh = buildMergedParts(boltParts, 0.022, false, lava, 0.65);
  boltMesh.userData.noFlash = true;
  paralysisIcon.add(boltMesh);
  root.add(paralysisIcon);

  // 10) Heavy Titan Mortar Weapon Pivots (sleek slightly angled artillery grip so torso & mortar both read clearly!)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.64, 0.60, 0.14);
  weaponPivot.rotation.y = 0.14;
  bodyGroup.add(weaponPivot);

  const offhandWeaponPivot = new THREE.Group();
  offhandWeaponPivot.position.set(-0.64, 0.60, 0.14);
  offhandWeaponPivot.visible = false;
  bodyGroup.add(offhandWeaponPivot);

  root.userData.skinId = skin.id;
  root.userData.ascendedVisual = Boolean(ascended);

  return {
    root,
    bodyGroup,
    weaponPivot,
    offhandWeaponPivot,
    leftLeg,
    rightLeg,
    auraRing,
    shadowBlob,
    footFlameCrown,
    ascendedHalo,
    runeOrbGroup: null,
    runeOrbGroup2: null,
    dualFuryAura: null,
    umbralCastAura,
    fairyWingL,
    fairyWingR,
    paralysisIcon,
    skinId: skin.id,
  };
}

/**
 * Builds Vulkanox V1 3D Weapon Skin: "Mortero de la Corona" (`wskin_vulkanox_eclipse`)!
 * Faithful 1-to-1 to `CORONA MORTAR` in `vulkanox_prop_v1_1798512251077.jpg` with crisp proportionate cannon diameter:
 * - Rounded stepped golden breech cap, sculpted cool twilight-basalt drum receiver, top carry handle & grip
 * - Glowing incandescent solar-amber magma side chambers + unlit cracked forward basalt barrel
 * - Flared golden-rimmed muzzle collar with deep blazing amber-gold bore
 * - Animated Floating Spiked Golden Solar-Corona Ring (`railRing`) spinning freely around the barrel!
 * - Lv.5 Evolved (`isEvolved`): adds counter-rotating violet Eclipse Rune Ring (`railRing2`) + 4 corona fins!
 */
function buildVulkanoxCoronaMortarMesh(isEvolved = false) {
  const g = new THREE.Group();
  const sc = isEvolved ? 1.06 : 0.96;

  const basalt = 0x2b2342;
  const basaltLight = 0x3f3363;
  const basaltDark = 0x191229;
  const coolEmissive = 0x1b1236;
  const gold = 0xf5c451;
  const goldBright = 0xffe596;
  const goldDeep = 0xc48b2d;
  const lava = 0xff9224;
  const lavaBright = 0xffcf54;
  const lavaCore = 0xfff4c4;
  const violet = 0xa855f7;

  const parts = [
    // Stepped rounded antique-gold breech end-cap & pressure collar
    { g: PRIM.ico1(), c: gold, p: [0, 0.04, -0.22], s: [0.24, 0.24, 0.18] },
    { g: PRIM.cyl(10, 0.50, 0.50), c: goldDeep, p: [0, 0.04, -0.14], r: [Math.PI / 2, 0, 0], s: [0.34, 0.12, 0.34] },
    // Heavy sculpted cool-basalt main mortar receiver drum (diameter ~0.42m!)
    { g: PRIM.cyl(10, 0.50, 0.48), c: basalt, p: [0, 0.04, 0.14], r: [Math.PI / 2, 0, 0], s: [0.44, 0.50, 0.44] },
    { g: PRIM.cyl(10, 0.52, 0.52), c: gold, p: [0, 0.04, 0.38], r: [Math.PI / 2, 0, 0], s: [0.46, 0.09, 0.46] },
    // Forward tapered basalt siege barrel + flared heavy gold-rimmed muzzle lip (diameter ~0.48m!)
    { g: PRIM.cyl(10, 0.48, 0.44), c: basaltLight, p: [0, 0.04, 0.62], r: [Math.PI / 2, 0, 0], s: [0.42, 0.42, 0.42] },
    { g: PRIM.cyl(10, 0.54, 0.48), c: basalt, p: [0, 0.04, 0.85], r: [Math.PI / 2, 0, 0], s: [0.50, 0.18, 0.50] },
    { g: PRIM.cyl(10, 0.56, 0.54), c: gold, p: [0, 0.04, 0.90], r: [Math.PI / 2, 0, 0], s: [0.52, 0.075, 0.52] },
    // Sculpted Top Carry Handle & Reinforced Bottom Pistol Grip
    { g: PRIM.box(), c: basaltDark, p: [0, 0.28, 0.06], s: [0.10, 0.075, 0.42] },
    { g: PRIM.box(), c: gold, p: [0, 0.21, -0.09], r: [0.22, 0, 0], s: [0.11, 0.14, 0.08] },
    { g: PRIM.box(), c: gold, p: [0, 0.21, 0.22], r: [-0.20, 0, 0], s: [0.11, 0.14, 0.08] },
    { g: PRIM.box(), c: basaltDark, p: [0, -0.18, 0.06], r: [0.22, 0, 0], s: [0.15, 0.24, 0.18] },
    { g: PRIM.box(), c: gold, p: [0, -0.28, 0.03], s: [0.18, 0.06, 0.21] },
    // Twin Side Golden Containment Frames for the Solar Magma Fuel Chambers
    { g: PRIM.box(), c: gold, p: [-0.22, 0.04, 0.14], s: [0.08, 0.17, 0.38] },
    { g: PRIM.box(), c: gold, p: [0.22, 0.04, 0.14], s: [0.08, 0.17, 0.38] },
  ];

  if (isEvolved) {
    // 4 Swept Golden-Violet Solar Corona Barrel Stabilizer Fins for Lv.5 Evolved Mortar!
    const finAngles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
    for (let i = 0; i < finAngles.length; i++) {
      const a = finAngles[i];
      parts.push({
        g: PRIM.cone(4),
        c: i % 2 === 0 ? goldBright : violet,
        p: [Math.cos(a) * 0.26, 0.04 + Math.sin(a) * 0.26, 0.74],
        r: [0.42, 0, a - Math.PI / 2],
        s: [0.085, 0.22, 0.11],
      });
    }
  }

  const bodyMesh = buildMergedParts(parts, 0.032, true, coolEmissive, 0.06);
  bodyMesh.scale.setScalar(sc);
  g.add(bodyMesh);

  // Glowing Side Magma Fuel Chambers, Live Barrel Lava Cracks & Blazing Molten Muzzle Bore!
  const glowGroup = new THREE.Group();
  glowGroup.scale.setScalar(sc);

  const lavaMat = new THREE.MeshBasicMaterial({ color: lava });
  const lavaBrightMat = new THREE.MeshBasicMaterial({ color: lavaBright });
  const lavaCoreMat = new THREE.MeshBasicMaterial({ color: lavaCore });

  const chamberGeo = cachedGeometry('v1_wpn_chamber_v2', () => new THREE.CylinderGeometry(0.052, 0.052, 0.30, 8));
  for (const s of [-1, 1]) {
    const ch = new THREE.Mesh(chamberGeo, lavaBrightMat);
    ch.rotation.x = Math.PI / 2;
    ch.position.set(s * 0.245, 0.04, 0.14);
    glowGroup.add(ch);
  }

  // Live glowing solar-amber lava cracks along top & sides of the forward barrel
  const crackGeo = cachedGeometry('v1_wpn_crack_v2', () => new THREE.BoxGeometry(0.038, 0.034, 0.32));
  const cTop = new THREE.Mesh(crackGeo, lavaMat);
  cTop.position.set(0, 0.245, 0.62);
  cTop.rotation.y = 0.26;
  const cL = new THREE.Mesh(crackGeo, lavaBrightMat);
  cL.position.set(-0.205, 0.08, 0.62);
  cL.rotation.x = 0.16;
  const cR = new THREE.Mesh(crackGeo, lavaBrightMat);
  cR.position.set(0.205, 0.08, 0.62);
  cR.rotation.x = -0.16;
  glowGroup.add(cTop, cL, cR);

  // Deep blazing molten amber-gold mortar bore framed by a crisp dark inner muzzle wall!
  const boreRim = new THREE.Mesh(
    cachedGeometry('v1_wpn_bore_dark_v2', () => new THREE.CylinderGeometry(0.215, 0.215, 0.05, 12)),
    new THREE.MeshBasicMaterial({ color: 0x12091c })
  );
  boreRim.rotation.x = Math.PI / 2;
  boreRim.position.set(0, 0.04, 0.925);

  const boreOuter = new THREE.Mesh(
    cachedGeometry('v1_wpn_bore_outer_v2', () => new THREE.CylinderGeometry(0.185, 0.185, 0.06, 12)),
    lavaMat
  );
  boreOuter.rotation.x = Math.PI / 2;
  boreOuter.position.set(0, 0.04, 0.935);

  const boreInner = new THREE.Mesh(
    cachedGeometry('v1_wpn_bore_inner_v2', () => new THREE.CylinderGeometry(0.115, 0.115, 0.07, 12)),
    lavaCoreMat
  );
  boreInner.rotation.x = Math.PI / 2;
  boreInner.position.set(0, 0.04, 0.945);
  glowGroup.add(boreRim, boreOuter, boreInner);

  // THE SIGNATURE SHOWSTOPPER: Floating Spiked Golden Solar-Corona Ring orbiting freely around the barrel (`railRing`)!
  const railRing = new THREE.Group();
  railRing.position.set(0, 0.04, 0.52);
  railRing.userData.baseScale = [1, 1, 1];
  const solarRingGeo = cachedGeometry('v1_wpn_solar_corona_ring_v2', () => {
    const sh = new THREE.Shape();
    const spk = 8;
    const n = spk * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = i % 2 === 0 ? 0.43 : 0.315;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    }
    sh.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.265, 0, Math.PI * 2, true);
    sh.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.036, bevelEnabled: false });
    geo.translate(0, 0, -0.018);
    return geo;
  });
  const solarRingMesh = addOutline(
    new THREE.Mesh(solarRingGeo, new THREE.MeshBasicMaterial({ color: goldBright })),
    0.014,
    INK_HEX
  );
  const solarInnerRim = new THREE.Mesh(
    cachedGeometry('v1_wpn_solar_inner_torus_v2', () => new THREE.TorusGeometry(0.295, 0.022, 6, 22)),
    lavaMat
  );
  railRing.add(solarRingMesh, solarInnerRim);
  glowGroup.add(railRing);

  let railRing2 = null;
  if (isEvolved) {
    // Secondary Counter-Rotating Eclipse-Violet Ring near the muzzle for Lv.5 Evolved!
    railRing2 = new THREE.Group();
    railRing2.position.set(0, 0.04, 0.78);
    railRing2.userData.baseScale = [1, 1, 1];
    const vTorus = new THREE.Mesh(
      cachedGeometry('v1_wpn_lv5_violet_ring_v2', () => new THREE.TorusGeometry(0.32, 0.020, 6, 22)),
      new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    const vPipGeo = cachedGeometry('v1_wpn_lv5_pip_v2', () => new THREE.OctahedronGeometry(0.046, 0));
    const vPipMat = new THREE.MeshBasicMaterial({ color: goldBright });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const pMesh = new THREE.Mesh(vPipGeo, vPipMat);
      pMesh.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0);
      railRing2.add(pMesh);
    }
    railRing2.add(vTorus);
    glowGroup.add(railRing2);
  }

  glowGroup.traverse((c) => {
    c.userData.noFlash = true;
  });
  g.add(glowGroup);
  g.userData.railRing = railRing;
  if (railRing2) g.userData.railRing2 = railRing2;
  return g;
}

// ===================================================================================================
// ==================== PETALIA · HADA ESTELAR DEL ECLIPSE (Concepto L3 · Paleta Eclipse) ============
// ===================================================================================================
// Exact 1-to-1 sculptural translation of `petalia_prop_l3_v2_1798512372889.jpg` adapted to Season I's
// signature Dark Eclipse Purple + Antique Gold + Radiant Amethyst & Starlight Gold palette!

const _cutPetaliaOuterMat = new THREE.MeshBasicMaterial({ color: 0xf3e5ff });
const _cutPetaliaMidMat = new THREE.MeshBasicMaterial({ color: 0x9333ea });
const _cutPetaliaDeepMat = new THREE.MeshBasicMaterial({ color: 0x2e0b5c });
const _cutPetaliaSpecMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });

/**
 * Shared 4-Layer Cut Eclipse-Amethyst Gemstone Crystal Builder (Seleneira/Vulkanox/Nyxario Gemstone Standard):
 * Symmetric front-and-back multi-faceted refraction depth in Pale Lavender-Gold, Royal Amethyst,
 * Deep Midnight-Plum shadow root, and Champagne-White specular glint!
 */
function makeCutEclipseAmethystCrystal(sx, sy, sz, outlineW = 0.017) {
  const grp = new THREE.Group();
  const shell = addOutline(new THREE.Mesh(PRIM.octa(), _cutPetaliaOuterMat), outlineW, INK_HEX);
  shell.scale.set(sx, sy, sz);
  const heart = new THREE.Mesh(PRIM.octa(), _cutPetaliaMidMat);
  heart.position.set(0, -sy * 0.03, 0);
  heart.scale.set(sx * 0.76, sy * 0.84, sz * 1.16);
  const rootBevel = new THREE.Mesh(PRIM.octa(), _cutPetaliaDeepMat);
  rootBevel.position.set(0, -sy * 0.30, 0);
  rootBevel.scale.set(sx * 0.54, sy * 0.48, sz * 1.24);
  const glint = new THREE.Mesh(PRIM.octa(), _cutPetaliaSpecMat);
  glint.position.set(-sx * 0.16, sy * 0.24, 0);
  glint.scale.set(sx * 0.28, sy * 0.56, sz * 1.32);
  grp.add(shell, heart, rootBevel, glint);
  grp.traverse((c) => {
    c.userData.noFlash = true;
  });
  return grp;
}

function getPetaliaL3Star4Geo() {
  return cachedGeometry('petalia_l3_star4_v1', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.28);
    sh.lineTo(0.068, 0.068);
    sh.lineTo(0.26, 0);
    sh.lineTo(0.068, -0.068);
    sh.lineTo(0, -0.28);
    sh.lineTo(-0.068, -0.068);
    sh.lineTo(-0.26, 0);
    sh.lineTo(-0.068, 0.068);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 1,
    });
    g.translate(0, 0, -0.0275);
    const nonIdx = g.toNonIndexed();
    g.dispose();
    nonIdx.computeVertexNormals();
    return nonIdx;
  });
}

function getPetaliaL3SharpPetalGeo() {
  return cachedGeometry('petalia_l3_sharp_petal_v1', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.0);
    sh.lineTo(0.18, 0.18);
    sh.lineTo(0.13, 0.46);
    sh.lineTo(0, 0.64);
    sh.lineTo(-0.13, 0.46);
    sh.lineTo(-0.18, 0.18);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 1,
    });
    g.translate(0, 0, -0.03);
    const nonIdx = g.toNonIndexed();
    g.dispose();
    nonIdx.computeVertexNormals();
    return nonIdx;
  });
}

function getPetaliaL3MiniCrescentGeo() {
  return cachedGeometry('petalia_l3_mini_crescent_v1', () => {
    const sh = new THREE.Shape();
    const steps = 16;
    const outerR = 0.22;
    const innerR = 0.168;
    const startA = 0.42;
    const endA = Math.PI * 2 - 0.42;
    for (let i = 0; i <= steps; i++) {
      const a = startA + (i / steps) * (endA - startA);
      const x = Math.cos(a) * outerR;
      const y = Math.sin(a) * outerR;
      if (i === 0) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const a = 0.64 + (i / steps) * (Math.PI * 2 - 1.28);
      const x = 0.088 + Math.cos(a) * innerR;
      const y = Math.sin(a) * innerR;
      sh.lineTo(x, y);
    }
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.013,
      bevelSegments: 1,
    });
    g.translate(0, 0, -0.0275);
    const nonIdx = g.toNonIndexed();
    g.dispose();
    nonIdx.computeVertexNormals();
    return nonIdx;
  });
}

/**
 * Adds a sculpted 5-petal Eclipse Moon-Blossom (deep royal-purple + lavender tips + golden star core + tiny leaves)
 * directly into a `parts` array for zero-draw-call merged sharpness!
 */
function pushPetaliaEclipseBlossomParts(parts, cx, cy, cz, rx, ry, rz, sc, p) {
  const petalGeo = getPetaliaL3SharpPetalGeo();
  const baseQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  const localPos = new THREE.Vector3();
  const localQ = new THREE.Quaternion();
  const outEul = new THREE.Euler();

  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    // Slight forward cup so flower reads lush and sculptural from front & 3/4 angles
    localQ.setFromEuler(new THREE.Euler(0.32, 0, a));
    const q = baseQ.clone().multiply(localQ);
    outEul.setFromQuaternion(q);
    localPos.set(Math.sin(-a) * 0.02 * sc, Math.cos(-a) * 0.02 * sc, 0).applyQuaternion(baseQ);
    parts.push({
      g: petalGeo,
      c: k % 2 === 0 ? p.blossom : p.blossomLight,
      p: [cx + localPos.x, cy + localPos.y, cz + localPos.z],
      r: [outEul.x, outEul.y, outEul.z],
      s: [0.34 * sc, 0.34 * sc, 0.36 * sc],
    });
  }
  // Warm golden starlight core gem right in the blossom center!
  const coreOff = new THREE.Vector3(0, 0, 0.045 * sc).applyQuaternion(baseQ);
  parts.push({
    g: PRIM.octa(),
    c: p.blossomCore,
    p: [cx + coreOff.x, cy + coreOff.y, cz + coreOff.z],
    r: [rx, ry, rz],
    s: [0.11 * sc, 0.11 * sc, 0.08 * sc],
  });
}

/**
 * Builds one sculpted S-curved 3D Stained-Glass Lunar-Moth Wing for Petalia L3 (`isEclipseMothWing = true`)!
 * Uses custom curved 3D wing mesh mapped with 512x512 `getPetaliaEclipseMothWingTexture(ascended)`,
 * 3D antique-gold filigree leading-edge bone ribs + jeweled cut-amethyst wing-root rosette,
 * additive starlight shimmer layer (`mothShimmerMesh`), and floating 3D golden 4-point wingtip stars!
 */
function makePetaliaEclipseMothWing(side, ascended, p) {
  const wing = new THREE.Group();
  const s = side > 0 ? 1 : -1;
  const sKey = s > 0 ? 'R' : 'L';
  const wSpan = ascended ? 1.72 : 0.96;
  const hSpan = ascended ? 1.84 : 1.04;

  // 1) Custom Sculpted S-Curved 3D Stained-Glass Wing Surface (smooth butterfly/moth dihedral cup!)
  const wingGeo = cachedGeometry(`petalia_l3_moth_surf_v2_${sKey}_${ascended ? 'asc' : 'base'}`, () => {
    const segU = 10;
    const segV = 8;
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const x = s * (0.04 + u * wSpan);
        const y = (v - 0.50) * hSpan + u * (ascended ? 0.16 : 0.10);
        // Sweeping moth-wing curve: gentle forward cup mid-wing + swept-back trailing tips
        const cup = Math.sin(u * Math.PI) * 0.12 - u * u * 0.24 - Math.abs(v - 0.50) * 0.08;
        positions.push(x, y, cup);
        uvs.push(u, v);
      }
    }
    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        if (s > 0) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  });

  const tex = getPetaliaEclipseMothWingTexture(ascended);
  const mainMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: ascended ? 0.96 : 0.88,
    alphaTest: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mainMesh = new THREE.Mesh(wingGeo, mainMat);
  mainMesh.renderOrder = 2;
  wing.add(mainMesh);

  // 2) Additive Iridescent Starlight Shimmer Layer (pulses vividly when moving, charging bow, or casting!)
  const shimmerMat = new THREE.MeshBasicMaterial({
    map: tex,
    color: ascended ? 0xffe8a8 : 0xd8b4fe,
    transparent: true,
    opacity: ascended ? 0.34 : 0.22,
    alphaTest: 0.08,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mothShimmerMesh = new THREE.Mesh(wingGeo, shimmerMat);
  mothShimmerMesh.position.z = 0.018;
  mothShimmerMesh.renderOrder = 3;
  wing.add(mothShimmerMesh);

  // 3) 3D Sculpted Antique-Gold Filigree Wing-Root Rosette & Leading-Edge Spine Rib
  const boneParts = [
    // Jeweled golden wing-root shoulder clasp
    { g: PRIM.cyl(8, 0.14, 0.15), c: p.trim, p: [s * 0.10, 0.02, 0.01], r: [Math.PI / 2, 0, 0], s: [1.0, 0.08, 1.0] },
    // Sweeping upper leading-edge golden spine arch
    {
      g: PRIM.cyl(6, 0.036, 0.048),
      c: p.trim,
      p: [s * (wSpan * 0.28), hSpan * 0.18, 0.03],
      r: [0.06, -s * 0.08, -s * 1.02],
      s: [1.0, wSpan * 0.56, 1.0],
    },
    {
      g: PRIM.cyl(6, 0.026, 0.036),
      c: p.trimBright,
      p: [s * (wSpan * 0.68), hSpan * 0.39, -0.04],
      r: [0.04, -s * 0.26, -s * 1.12],
      s: [1.0, wSpan * 0.46, 1.0],
    },
    // Lower hindwing golden support rib
    {
      g: PRIM.cyl(6, 0.026, 0.038),
      c: p.trim,
      p: [s * (wSpan * 0.26), -hSpan * 0.14, 0.02],
      r: [-0.04, -s * 0.10, -s * 2.02],
      s: [1.0, wSpan * 0.48, 1.0],
    },
  ];
  const boneMesh = buildMergedParts(boneParts, 0.020, false, p.trim, 0.22);
  wing.add(boneMesh);

  // Cut 4-layer Eclipse Amethyst jewel centered inside the golden wing-root clasp!
  const rootGem = makeCutEclipseAmethystCrystal(0.085, 0.105, 0.075, 0.014);
  rootGem.position.set(s * 0.10, 0.02, 0.04);
  wing.add(rootGem);

  // 4) Floating 3D Golden 4-Point Stars & Amethyst Starlight Motes dancing around the wingtips!
  const wingtipStars = [];
  const starGeo = getPetaliaL3Star4Geo();
  const starMatGold = new THREE.MeshBasicMaterial({ color: p.trimBright });
  const starMatLav = new THREE.MeshBasicMaterial({ color: p.crystalBright });
  const starDefs = ascended
    ? [
        { pos: [s * (wSpan * 0.96), hSpan * 0.48, -0.09], sc: 0.32, gold: true },
        { pos: [s * (wSpan * 1.03), hSpan * 0.22, -0.10], sc: 0.22, gold: false },
        { pos: [s * (wSpan * 0.86), -hSpan * 0.08, -0.06], sc: 0.24, gold: true },
        { pos: [s * (wSpan * 0.62), -hSpan * 0.44, -0.04], sc: 0.26, gold: true },
        { pos: [s * (wSpan * 0.48), hSpan * 0.46, 0.02], sc: 0.20, gold: false },
      ]
    : [
        { pos: [s * (wSpan * 0.94), hSpan * 0.44, -0.05], sc: 0.22, gold: true },
        { pos: [s * (wSpan * 0.64), -hSpan * 0.36, -0.03], sc: 0.18, gold: false },
      ];
  starDefs.forEach((sd, idx) => {
    const st = addOutline(new THREE.Mesh(starGeo, sd.gold ? starMatGold : starMatLav), 0.008, INK_HEX);
    st.position.set(sd.pos[0], sd.pos[1], sd.pos[2]);
    st.scale.setScalar(sd.sc);
    st.userData.baseScale = sd.sc;
    st.userData.basePos = [...sd.pos];
    st.userData.phase = idx * 1.25 + (s > 0 ? 0.5 : 0);
    wing.add(st);
    wingtipStars.push(st);
  });

  wing.traverse((c) => {
    c.userData.noFlash = true;
  });
  wing.userData.isEclipseMothWing = true;
  wing.userData.mothShimmerMesh = mothShimmerMesh;
  wing.userData.wingtipStars = wingtipStars;
  wing.userData.baseY = ascended ? 0.98 : 0.94;
  return wing;
}

/**
 * Builds Ascended Petalia L3's Grand Lunar Crescent & Starlight Eclipse Back Halo (`fixedSpireBackHalo = true` + `eclipseCastFX`)!
 * Exact framing from `petalia_prop_l3_v2_1798512372889.jpg` Hero Showcase, rendered volumetrically for 360° readability:
 * - Sweeping thick beveled golden-champagne Lunar Crescent Arch curving regally over her horned crown
 * - Tall radiant 4-point golden Crown Star at 12 o'clock + flanking 3D golden Crescent Moon + mini Total Eclipse Medallion
 * - Spinning `innerSpinRing` of alternating golden 4-point stars & cut amethyst star-crystals
 * - Full `eclipseCastFX`: Total Lunar Eclipse singularity + 6 crossed 3D golden/violet starlight rays + orbiting twin golden crescents + shockwave ring when casting "Prado del Eclipse Estelar"!
 */
function makePetaliaEclipseCrescentHalo(p) {
  const grp = new THREE.Group();
  const starGeo = getPetaliaL3Star4Geo();
  const miniCresGeo = getPetaliaL3MiniCrescentGeo();

  // 1) Thick Volumetric 3D Sweeping Lunar Crescent Arch (reads boldly from Front, Back, AND 90° Side Profile!)
  const archGeo = cachedGeometry('petalia_l3_halo_crescent_arch_v1', () => {
    const sh = new THREE.Shape();
    const steps = 28;
    const outerR = 1.08;
    const innerR = 0.88;
    // Sweeps generously from lower-left (~210°) over 12 o'clock (90°) down to right (~-20°) like L3 Hero Showcase!
    const aStart = -0.32;
    const aEnd = Math.PI * 1.18;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = aStart + t * (aEnd - aStart);
      sh.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const a = aStart + t * (aEnd - aStart);
      // Taper cleanly to razor crescent horns at both ends while thick & majestic at upper-left/top!
      const bulge = Math.sin(t * Math.PI);
      const rIn = outerR - (0.04 + bulge * (outerR - innerR));
      sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
    }
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.032,
      bevelSize: 0.026,
      bevelSegments: 1,
    });
    g.translate(0, 0, -0.065);
    const nonIdx = g.toNonIndexed();
    g.dispose();
    nonIdx.computeVertexNormals();
    return nonIdx;
  });

  const archOuter = addOutline(
    new THREE.Mesh(
      archGeo,
      new THREE.MeshToonMaterial({
        color: p.trim,
        emissive: p.trim,
        emissiveIntensity: 0.36,
        gradientMap: getToonGradientMap(),
        flatShading: true,
      })
    ),
    0.022,
    INK_HEX
  );
  const archGlowInner = new THREE.Mesh(
    archGeo,
    new THREE.MeshBasicMaterial({
      color: p.trimBright,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  archGlowInner.scale.set(0.96, 0.96, 1.18);
  grp.add(archOuter, archGlowInner);

  // Delicate secondary fine twilight-violet outer astrolabe ring encircling the crescent arch
  const astroRing = new THREE.Mesh(
    cachedGeometry('petalia_l3_halo_astro_ring', () => new THREE.TorusGeometry(0.98, 0.034, 8, 36)),
    new THREE.MeshBasicMaterial({ color: p.crystalBright })
  );
  astroRing.position.z = -0.04;
  grp.add(astroRing);

  // 2) Tall 12 o'clock Radiant 4-Point Crown Star + Left Flank 3D Golden Crescent Moon + Right Flank Mini Eclipse!
  const topStar = addOutline(new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: p.trimBright })), 0.018, INK_HEX);
  topStar.position.set(0.0, 1.06, 0.04);
  topStar.scale.set(1.18, 1.32, 1.15);
  const topStarCore = new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  topStarCore.position.set(0.0, 1.06, 0.06);
  topStarCore.scale.set(0.08, 0.09, 0.08);
  grp.add(topStar, topStarCore);

  // Left-flank sculpted golden Crescent Moon perched gracefully along the arch (exact L3!)
  const leftCrescent = addOutline(new THREE.Mesh(miniCresGeo, new THREE.MeshBasicMaterial({ color: p.trimBright })), 0.016, INK_HEX);
  leftCrescent.position.set(-0.98, 0.24, 0.05);
  leftCrescent.rotation.z = -0.25;
  leftCrescent.scale.setScalar(1.22);
  grp.add(leftCrescent);

  // Upper-left & upper-right flanking 4-point golden stars
  const starUL = addOutline(new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: p.trimBright })), 0.014, INK_HEX);
  starUL.position.set(-0.74, 0.78, 0.04);
  starUL.scale.setScalar(0.76);
  const starUR = addOutline(new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: p.crystalBright })), 0.014, INK_HEX);
  starUR.position.set(0.76, 0.74, 0.04);
  starUR.scale.setScalar(0.68);
  const starR = addOutline(new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: p.trimBright })), 0.014, INK_HEX);
  starR.position.set(0.98, 0.14, 0.04);
  starR.scale.setScalar(0.62);
  grp.add(starUL, starUR, starR);

  // Right-flank Mini Total Eclipse Medallion (dark purple moon orb + blazing gold corona ring)
  const miniEclipseGrp = new THREE.Group();
  miniEclipseGrp.position.set(0.86, 0.44, 0.04);
  const miniMoon = addOutline(new THREE.Mesh(PRIM.ico1(), new THREE.MeshBasicMaterial({ color: p.hoodDark })), 0.012, INK_HEX);
  miniMoon.scale.setScalar(0.11);
  const miniRing = new THREE.Mesh(
    cachedGeometry('petalia_l3_mini_ecl_ring', () => new THREE.TorusGeometry(0.135, 0.024, 8, 20)),
    new THREE.MeshBasicMaterial({ color: p.trimBright })
  );
  miniEclipseGrp.add(miniMoon, miniRing);
  grp.add(miniEclipseGrp);

  // 3) Soft Volumetric Starlight Halo Aura (crossed front + V-angled side planes for 360° profile shimmer!)
  const coronaAuraMesh = new THREE.Group();
  const auraTex = getPetaliaEclipseMandalaTexture(false);
  const coronaAuraMat = new THREE.MeshBasicMaterial({
    map: auraTex,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coronaSideMat = new THREE.MeshBasicMaterial({
    map: auraTex,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraGeo = cachedGeometry('petalia_l3_halo_aura_plane', () => new THREE.PlaneGeometry(2.46, 2.46));
  const auraFront = new THREE.Mesh(auraGeo, coronaAuraMat);
  auraFront.position.z = -0.06;
  const auraSideL = new THREE.Mesh(auraGeo, coronaSideMat);
  auraSideL.rotation.y = 0.62;
  const auraSideR = new THREE.Mesh(auraGeo, coronaSideMat);
  auraSideR.rotation.y = -0.62;
  coronaAuraMesh.add(auraFront, auraSideL, auraSideR);
  grp.add(coronaAuraMesh);

  // 4) Slowly Spinning Inner Constellation Ring (`innerSpinRing`) — 8 tiny alternating golden stars & cut amethyst crystals!
  const innerSpinRing = new THREE.Group();
  const pipMatGold = new THREE.MeshBasicMaterial({ color: p.trimBright });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = 0.78;
    if (i % 2 === 0) {
      const sp = new THREE.Mesh(starGeo, pipMatGold);
      sp.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.01);
      sp.scale.setScalar(0.32);
      innerSpinRing.add(sp);
    } else {
      const gem = makeCutEclipseAmethystCrystal(0.055, 0.085, 0.055, 0.010);
      gem.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.01);
      gem.rotation.z = a - Math.PI / 2;
      innerSpinRing.add(gem);
    }
  }
  grp.add(innerSpinRing);

  // 5) LIVING TOTAL LUNAR ECLIPSE CAST RIG (`eclipseCastFX`) — IGNITES ON "PRADO DEL ECLIPSE ESTELAR"!
  const eclipseSingularity = new THREE.Group();
  eclipseSingularity.visible = false;
  const darkMoonDisk = new THREE.Mesh(
    cachedGeometry('petalia_l3_cast_darkmoon', () => new THREE.CylinderGeometry(0.56, 0.56, 0.14, 28)),
    new THREE.MeshBasicMaterial({ color: 0x0b0318 })
  );
  darkMoonDisk.rotation.x = Math.PI / 2;
  const eclipseDiamondMat = new THREE.MeshBasicMaterial({
    color: 0xfff5cc,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const goldCoronaRing = new THREE.Mesh(
    cachedGeometry('petalia_l3_cast_gold_corona', () => new THREE.TorusGeometry(0.59, 0.095, 10, 32)),
    eclipseDiamondMat
  );
  const violetCoronaRing = new THREE.Mesh(
    cachedGeometry('petalia_l3_cast_violet_corona', () => new THREE.TorusGeometry(0.70, 0.072, 10, 32)),
    new THREE.MeshBasicMaterial({
      color: p.crystal,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const crownDiamondStar = new THREE.Mesh(starGeo, eclipseDiamondMat);
  crownDiamondStar.position.set(0, 0.60, 0.04);
  crownDiamondStar.scale.set(1.3, 1.5, 1.1);
  eclipseSingularity.add(darkMoonDisk, goldCoronaRing, violetCoronaRing, crownDiamondStar);
  grp.add(eclipseSingularity);

  // Crossed 3D Volumetric Starlight Beams
  const eclipseRays = new THREE.Group();
  eclipseRays.visible = false;
  const rayMatGold = new THREE.MeshBasicMaterial({
    color: p.trimBright,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rayMatViolet = new THREE.MeshBasicMaterial({
    color: p.crystalBright,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rayGeo = cachedGeometry('petalia_l3_cast_star_ray', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.58);
    sh.lineTo(0.10, 1.02);
    sh.lineTo(0, 1.84);
    sh.lineTo(-0.10, 1.02);
    sh.closePath();
    return new THREE.ShapeGeometry(sh);
  });
  for (let i = 0; i < 6; i++) {
    const ray = new THREE.Mesh(rayGeo, i % 2 === 0 ? rayMatGold : rayMatViolet);
    ray.rotation.z = (i / 6) * Math.PI * 2;
    eclipseRays.add(ray);
    if (i % 2 === 0) {
      const sideRay = new THREE.Mesh(rayGeo, rayMatGold);
      sideRay.rotation.z = (i / 6) * Math.PI * 2;
      sideRay.rotation.y = Math.PI / 2;
      eclipseRays.add(sideRay);
    }
  }
  grp.add(eclipseRays);

  // Orbiting Twin 3D Golden Crescent Moons & Stars during cast!
  const orbitingCrescents = new THREE.Group();
  orbitingCrescents.visible = false;
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI;
    const cm = addOutline(new THREE.Mesh(miniCresGeo, new THREE.MeshBasicMaterial({ color: p.trimBright })), 0.015, INK_HEX);
    cm.position.set(Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0.08);
    cm.rotation.z = a;
    cm.scale.setScalar(1.15);
    orbitingCrescents.add(cm);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const st = new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? p.trimBright : p.crystalBright }));
    st.position.set(Math.cos(a) * 1.14, Math.sin(a) * 1.14, 0.08);
    st.scale.setScalar(0.68);
    orbitingCrescents.add(st);
  }
  grp.add(orbitingCrescents);

  // Expanding Starlight Corona Shockwave Ring
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: p.trimBright,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const eclipseShockRing = new THREE.Mesh(
    cachedGeometry('petalia_l3_cast_shockring', () => new THREE.TorusGeometry(0.76, 0.070, 10, 34)),
    shockRingMat
  );
  eclipseShockRing.visible = false;
  grp.add(eclipseShockRing);

  grp.traverse((c) => {
    c.userData.noFlash = true;
  });
  grp.userData.fixedSpireBackHalo = true;
  grp.userData.innerSpinRing = innerSpinRing;
  grp.userData.baseY = 1.98;
  grp.userData.eclipseCastFX = {
    coronaAuraMesh,
    coronaAuraMat,
    coronaSideMat,
    idleAuraOpacity: 0.10,
    idleSideOpacity: 0.06,
    eclipseSingularity,
    eclipseDiamondMat,
    eclipseRays,
    rayMatGold,
    rayMatViolet,
    orbitingCrescents,
    eclipseShockRing,
    shockRingMat,
  };
  return grp;
}

/**
 * Builds Petalia Concept L3 ("Hada Estelar del Eclipse") — Base & Ascended Forms!
 * Faithful 1-to-1 to `petalia_prop_l3_v2_1798512372889.jpg`, adapted to Season I's signature
 * Dark Eclipse Purple + Luminous Antique Gold + Radiant Amethyst & Starlight Gold palette:
 * - Iconic large sculpted chibi Starry Velvet Hood (mapped with `getPetaliaStarryVelvetTexture()`)
 * - Warm blush-porcelain rounded chin, recessed pitch-black chibi visor, bright golden-starlight chibi eyes
 * - Twin sleek pointed fairy elf ears + twin curved pale-gold horns w/ antique-gold root rings
 * - Central Golden Crescent Moon Diadem + full 360° wreath of sculpted 5-petal Eclipse Moon-Blossoms
 * - Tapered dark-purple armored velvet bodice + golden filigree V-corset + circular golden chest & shoulder medallions
 *   housing 4-layer cut Eclipse-Amethyst gemstones + armored gauntlets & boots w/ cut diamond knee/wrist gems
 * - Layered front starry petal skirt + articulated 3-panel flowing Starry Night-Sky Fairy Cape (`capePivot`, `capeLowerPivot`, `capeWingL/R`)
 * - Ornate diagonal back quiver w/ golden crescent band & 4 visible Starlight Eclipse Arrows
 * - Living Stained-Glass Lunar-Moth Wings (airy medium wings in Base; GRAND sweeping Empress wings in Ascended!)
 * - Ascended Grand Lunar Crescent & Starlight Eclipse Back Halo + Celestial Eclipse Floor Mandala + Self-Cast Starlight Vortex!
 */
function buildPetaliaEclipseModel(ascended, skin) {
  const p = skin.palette;
  const root = new THREE.Group();
  const accentCss = skin.themeColors?.accent || '#f5c451';
  const secondaryCss = skin.themeColors?.secondary || '#a855f7';

  // 1) Foot sticker ring + glowing Eclipse Rune Aura Ring
  const footMat = new THREE.MeshBasicMaterial({
    map: getFootRingTexture(ascended ? accentCss : secondaryCss, '#120820'),
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(
    cachedGeometry('god_foot_disc', () => new THREE.PlaneGeometry(1.52, 1.52)),
    footMat
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.035;
  shadowBlob.userData.noFlash = true;
  root.add(shadowBlob);

  const auraMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture(ascended ? accentCss : secondaryCss),
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(
    cachedGeometry('god_aura_plane', () => new THREE.PlaneGeometry(2.34, 2.34)),
    auraMat
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.055;
  auraRing.userData.noFlash = true;
  root.add(auraRing);

  // Ascended Celestial Eclipse Floor Mandala (`footFlameCrown`, `isMandala = true`)
  let footFlameCrown = null;
  if (ascended) {
    footFlameCrown = new THREE.Group();
    const mandalaPlane = new THREE.Mesh(
      cachedGeometry('petalia_l3_foot_mandala_plane', () => new THREE.PlaneGeometry(2.74, 2.74)),
      new THREE.MeshBasicMaterial({
        map: getPetaliaEclipseMandalaTexture(false),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    mandalaPlane.rotation.x = -Math.PI / 2;
    mandalaPlane.position.y = 0.068;
    footFlameCrown.add(mandalaPlane);
    footFlameCrown.traverse((c) => {
      c.userData.noFlash = true;
    });
    footFlameCrown.userData.isMandala = true;
    root.add(footFlameCrown);
  }

  // Self-Cast Eclipse Moons & Stars Vortex Aura (`umbralCastAura` — erupts cleanly around Petalia on ability cast!)
  const umbralCastAura = new THREE.Group();
  umbralCastAura.visible = false;
  const castRingMat = new THREE.MeshBasicMaterial({
    map: getPetaliaEclipseMandalaTexture(true),
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const castGroundSeal = new THREE.Mesh(
    cachedGeometry('petalia_l3_cast_vortex_seal', () => new THREE.PlaneGeometry(2.86, 2.86)),
    castRingMat
  );
  castGroundSeal.rotation.x = -Math.PI / 2;
  castGroundSeal.position.y = 0.085;
  umbralCastAura.add(castGroundSeal);

  const flameMatA = new THREE.MeshBasicMaterial({
    color: p.trimBright,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameMatB = new THREE.MeshBasicMaterial({
    color: p.crystalBright,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameTongues = [];
  const star4Geo = getPetaliaL3Star4Geo();
  const miniCresGeo = getPetaliaL3MiniCrescentGeo();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const mesh = new THREE.Mesh(i % 2 === 0 ? star4Geo : miniCresGeo, i % 2 === 0 ? flameMatA : flameMatB);
    mesh.position.set(Math.cos(a) * 0.96, 0.55, Math.sin(a) * 0.96);
    mesh.rotation.y = -a;
    mesh.scale.setScalar(i % 2 === 0 ? 0.65 : 0.72);
    umbralCastAura.add(mesh);
    flameTongues.push(mesh);
  }
  umbralCastAura.traverse((c) => {
    c.userData.noFlash = true;
  });
  umbralCastAura.userData = {
    ringMat: castRingMat,
    flameMatA,
    flameMatB,
    flameTongues,
  };
  root.add(umbralCastAura);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 2) Articulated Sculpted Fairy-Knight Armored Boots & Greaves (`leftLeg`, `rightLeg`)
  const buildLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.21, 0.44, 0);
    const legParts = [
      // Tapered midnight-purple armored thigh & greave
      { g: PRIM.cyl(8, 0.115, 0.125), c: p.hoodDark, p: [0, -0.10, 0], s: [1.0, 0.24, 1.05] },
      { g: PRIM.cyl(8, 0.125, 0.11), c: p.gown, p: [0, -0.24, 0.01], s: [1.05, 0.22, 1.10] },
      // Golden knee bezel & cuff band
      { g: PRIM.cyl(8, 0.145, 0.135), c: p.trim, p: [0, -0.17, 0.02], s: [1.0, 0.075, 1.08] },
      // Sculpted rounded fairy armored boot + golden toe trim
      { g: PRIM.ico1(), c: p.hood, p: [0, -0.35, 0.05], s: [0.155, 0.115, 0.21] },
      { g: PRIM.ico1(), c: p.trim, p: [0, -0.38, 0.13], s: [0.13, 0.075, 0.13] },
    ];
    legPivot.add(buildMergedParts(legParts, 0.026, true, p.gownAccent, ascended ? 0.10 : 0.05));
    // Faceted 4-layer Cut Eclipse-Amethyst Knee Gemstone (exact L3!)
    const kneeGem = makeCutEclipseAmethystCrystal(0.068, 0.092, 0.055, 0.013);
    kneeGem.position.set(0, -0.17, 0.145);
    legPivot.add(kneeGem);
    return legPivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // 3) Sculpted Tapered Armored Velvet Bodice, Layered Starry Petal Skirt, Filigree Pauldrons, Arms & Ornate Back Quiver
  const sharpPetalGeo = getPetaliaL3SharpPetalGeo();
  const tabardGeo = getPointedTabardGeo();
  const torsoParts = [
    // Graceful tapered midnight-purple velvet corset torso
    { g: PRIM.cyl(8, 0.30, 0.38), c: p.gown, p: [0, 0.84, 0], s: [0.96, 0.56, 0.80] },
    { g: PRIM.cyl(8, 0.34, 0.26), c: p.hoodDark, p: [0, 0.62, 0], s: [0.92, 0.22, 0.78] },
    // Golden sculpted V-corset filigree breastplate ribs
    { g: PRIM.cyl(8, 0.31, 0.34), c: p.trim, p: [0, 1.04, 0.02], s: [0.94, 0.085, 0.82] },
    { g: PRIM.box(), c: p.trim, p: [-0.14, 0.88, 0.26], r: [0.06, -0.22, 0.32], s: [0.065, 0.30, 0.055] },
    { g: PRIM.box(), c: p.trim, p: [0.14, 0.88, 0.26], r: [0.06, 0.22, -0.32], s: [0.065, 0.30, 0.055] },
    // Circular Golden Collar Medallion Brooch framing the chest gemstone (exact L3!)
    { g: PRIM.cyl(10, 0.16, 0.17), c: p.trim, p: [0, 0.96, 0.29], r: [Math.PI / 2 - 0.12, 0, 0], s: [1.0, 0.09, 1.0] },
    { g: PRIM.cyl(10, 0.115, 0.12), c: p.hoodDark, p: [0, 0.96, 0.31], r: [Math.PI / 2 - 0.12, 0, 0], s: [1.0, 0.09, 1.0] },
    // Ornate Golden Waist Corset Belt + Diamond Buckle Frame
    { g: PRIM.cyl(8, 0.35, 0.37), c: p.trim, p: [0, 0.64, 0.01], s: [0.96, 0.105, 0.84] },
    { g: PRIM.octa(), c: p.trimBright, p: [0, 0.64, 0.32], s: [0.14, 0.16, 0.09] },
    // Front Central Pointed Starry Skirt Tabard (midnight-purple w/ crisp golden border & golden star!)
    { g: tabardGeo, c: p.trim, p: [0, 0.44, 0.28], r: [-0.22, 0, 0], s: [0.46, 0.48, 0.38] },
    { g: tabardGeo, c: p.gownMid, p: [0, 0.45, 0.305], r: [-0.22, 0, 0], s: [0.38, 0.42, 0.40] },
    { g: star4Geo, c: p.trimBright, p: [0, 0.43, 0.345], r: [-0.22, 0, 0], s: [0.34, 0.34, 0.34] },
  ];

  // Layered Front & Flank Pointed Starry Skirt Petals (double-tiered overlapping midnight-purple & royal-violet petals!)
  const frontSkirtAngles = [-1.22, -0.76, -0.34, 0.34, 0.76, 1.22];
  frontSkirtAngles.forEach((a, idx) => {
    const sx = Math.sin(a) * 0.34;
    const sz = Math.cos(a) * 0.28;
    // Lower wider golden-edged petal
    torsoParts.push({
      g: sharpPetalGeo,
      c: p.trim,
      p: [sx * 0.96, 0.66, sz * 0.96],
      r: [Math.PI - Math.cos(a) * 0.46, a, -Math.sin(a) * 0.46],
      s: [1.02, 0.96, 0.74],
    });
    torsoParts.push({
      g: sharpPetalGeo,
      c: idx % 2 === 0 ? p.gown : p.gownMid,
      p: [sx * 1.04, 0.67, sz * 1.04],
      r: [Math.PI - Math.cos(a) * 0.46, a, -Math.sin(a) * 0.46],
      s: [0.86, 0.86, 0.94],
    });
    // Upper overlapping hip petal in Ascended for fuller royal fairy gown!
    if (ascended) {
      torsoParts.push({
        g: sharpPetalGeo,
        c: idx % 2 === 0 ? p.gownAccent : p.trim,
        p: [sx * 1.08, 0.76, sz * 1.08],
        r: [Math.PI - Math.cos(a) * 0.62, a, -Math.sin(a) * 0.62],
        s: [0.68, 0.58, 0.80],
      });
    }
  });

  // Ornate Rounded Sculpted Eclipse Pauldrons + Circular Gold Shoulder Medallions + Arms + Filigree Gauntlets
  for (const side of [-1, 1]) {
    // Rounded sculpted shoulder dome + layered golden filigree leaf scrolls
    torsoParts.push(
      { g: PRIM.ico1(), c: p.hood, p: [side * 0.41, 1.02, 0.02], r: [0, 0, -side * 0.24], s: [0.24, 0.19, 0.25] },
      { g: PRIM.ico1(), c: p.trim, p: [side * 0.43, 1.07, 0.01], r: [0, 0, -side * 0.30], s: [0.25, 0.085, 0.26] },
      { g: sharpPetalGeo, c: p.trim, p: [side * 0.46, 1.04, 0.02], r: [0.10, side * 0.18, -side * 1.18], s: [0.54, 0.52, 0.54] },
      // Prominent circular golden medallion frame on shoulder front (exact L3!)
      { g: PRIM.cyl(10, 0.145, 0.155), c: p.trim, p: [side * 0.34, 1.00, 0.23], r: [Math.PI / 2 - 0.14, side * 0.22, 0], s: [1.0, 0.08, 1.0] },
      // Slender tapered arm + dark-purple filigree gauntlet + golden cuff + rounded fist
      { g: PRIM.cyl(8, 0.095, 0.105), c: p.hoodDark, p: [side * 0.44, 0.84, 0.06], r: [0.14, 0, -side * 0.14], s: [1.0, 0.24, 1.0] },
      { g: PRIM.cyl(8, 0.115, 0.095), c: p.gownMid, p: [side * 0.46, 0.70, 0.10], r: [0.20, 0, -side * 0.08], s: [1.05, 0.22, 1.08] },
      { g: PRIM.cyl(8, 0.13, 0.125), c: p.trim, p: [side * 0.46, 0.76, 0.09], r: [0.18, 0, -side * 0.08], s: [1.0, 0.06, 1.0] },
      { g: PRIM.ico1(), c: p.hoodDark, p: [side * 0.47, 0.59, 0.13], s: [0.115, 0.11, 0.12] }
    );
    // Tiny sculpted Eclipse Moon-Blossom corsage perched on shoulder ridge!
    pushPetaliaEclipseBlossomParts(torsoParts, side * 0.46, 1.12, 0.08, -0.25, side * 0.42, -side * 0.20, ascended ? 0.58 : 0.46, p);
  }

  // Ornate Diagonal Back Quiver holding 4 Starlight Eclipse Arrows (exact L3 Base & Ascended Back View!)
  torsoParts.push(
    // Dark-purple cylindrical quiver body slanted neatly across the back
    { g: PRIM.cyl(8, 0.135, 0.115), c: p.hoodDark, p: [0.06, 0.90, -0.40], r: [-0.14, 0, -0.46], s: [1.0, 0.62, 0.88] },
    { g: PRIM.cyl(8, 0.155, 0.150), c: p.trim, p: [0.18, 1.16, -0.44], r: [-0.14, 0, -0.46], s: [1.0, 0.08, 0.92] },
    { g: PRIM.cyl(8, 0.145, 0.140), c: p.trim, p: [0.06, 0.90, -0.41], r: [-0.14, 0, -0.46], s: [1.0, 0.065, 0.92] },
    { g: PRIM.cyl(8, 0.135, 0.130), c: p.trim, p: [-0.06, 0.65, -0.37], r: [-0.14, 0, -0.46], s: [1.0, 0.075, 0.90] },
    // Embossed golden crescent emblem on quiver back
    { g: miniCresGeo, c: p.trimBright, p: [0.06, 0.90, -0.52], r: [-0.14, Math.PI, 0.46], s: [0.42, 0.42, 0.40] },
    // Diagonal golden quiver strap across torso
    { g: PRIM.box(), c: p.trim, p: [0.0, 0.88, -0.28], r: [0, 0, -0.56], s: [0.64, 0.055, 0.055] }
  );
  // 4 Starlight Eclipse Arrows peeking cleanly out the top of the quiver!
  const quiverArrows = [
    [0.16, 1.28, -0.45, 0.30],
    [0.24, 1.32, -0.47, 0.36],
    [0.32, 1.26, -0.46, 0.32],
    [0.22, 1.22, -0.40, 0.28],
  ];
  quiverArrows.forEach(([ax, ay, az, len], idx) => {
    torsoParts.push(
      { g: PRIM.cyl(5, 0.022, 0.022), c: p.trim, p: [ax, ay, az], r: [-0.14, 0, -0.46], s: [1.0, len, 1.0] },
      { g: PRIM.octa(), c: idx % 2 === 0 ? p.crystalBright : p.trimBright, p: [ax + 0.06, ay + 0.12, az - 0.02], r: [-0.14, 0, -0.46], s: [0.065, 0.11, 0.05] }
    );
  });

  const torsoMesh = buildMergedParts(torsoParts, 0.032, true, p.gownAccent, ascended ? 0.12 : 0.06);
  bodyGroup.add(torsoMesh);

  // 4-Layer Cut Eclipse-Amethyst Focal Gemstones mounted cleanly on Chest, Waist, Shoulders & Gauntlets!
  const chestGem = makeCutEclipseAmethystCrystal(0.088, 0.105, 0.065, 0.014);
  chestGem.position.set(0, 0.96, 0.355);
  const waistGem = makeCutEclipseAmethystCrystal(0.075, 0.105, 0.065, 0.013);
  waistGem.position.set(0, 0.64, 0.355);
  bodyGroup.add(chestGem, waistGem);
  for (const side of [-1, 1]) {
    const shGem = makeCutEclipseAmethystCrystal(0.076, 0.088, 0.058, 0.013);
    shGem.position.set(side * 0.35, 1.00, 0.29);
    const wristGem = makeCutEclipseAmethystCrystal(0.052, 0.075, 0.050, 0.011);
    wristGem.position.set(side * 0.54, 0.70, 0.12);
    bodyGroup.add(shGem, wristGem);
  }

  // 4) Articulated Flowing 3-Panel Starry Night-Sky Fairy Petal Cape (`capePivot`, `capeLowerPivot`, `capeWingL/R`)
  // Exact 3-lobed starry fairy-moth cape from L3 Base Back & Ascended Back — moves fluidly with breeze & stride!
  const starryVelvetMat = new THREE.MeshToonMaterial({
    map: getPetaliaStarryVelvetTexture(),
    color: 0xffffff,
    emissive: p.gownAccent,
    emissiveIntensity: ascended ? 0.20 : 0.12,
    gradientMap: getToonGradientMap(),
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const capeGoldTrimMat = new THREE.MeshToonMaterial({
    color: p.trim,
    emissive: p.trim,
    emissiveIntensity: 0.18,
    gradientMap: getToonGradientMap(),
    flatShading: true,
  });

  const starryCapePanelGeo = cachedGeometry('petalia_l3_starry_cape_panel_v1', () => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.22, 0.0);
    sh.lineTo(0.22, 0.0);
    sh.lineTo(0.38, -0.44);
    sh.lineTo(0.0, -0.66);
    sh.lineTo(-0.38, -0.44);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 1,
    });
    g.translate(0, 0, -0.0225);
    // Normalize UVs cleanly onto [0,1] so the starry velvet texture displays crisp stars!
    const pos = g.attributes.position;
    const uvArr = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvArr[i * 2] = (pos.getX(i) + 0.42) / 0.84;
      uvArr[i * 2 + 1] = (pos.getY(i) + 0.68) / 0.72;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    const nonIdx = g.toNonIndexed();
    g.dispose();
    nonIdx.computeVertexNormals();
    return nonIdx;
  });

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.82, -0.26);
  capePivot.userData.baseRotX = 0.24;
  capePivot.userData.isFlowingShadowCloak = true;

  // Upper central starry cape panel + golden trim edge (centered at z=0 with thinner rim Z so BOTH front & back show rich starry dark-purple velvet!)
  const capeCenterUpper = addOutline(new THREE.Mesh(starryCapePanelGeo, starryVelvetMat), 0.024, INK_HEX);
  capeCenterUpper.scale.set(0.98, 0.66, 1.0);
  const capeCenterRim = new THREE.Mesh(starryCapePanelGeo, capeGoldTrimMat);
  capeCenterRim.position.set(0, -0.006, 0.0);
  capeCenterRim.scale.set(1.07, 0.71, 0.54);
  capePivot.add(capeCenterUpper, capeCenterRim);

  // Secondary lagged lower hem tail (`capeLowerPivot` — creates true billowing cloth wave!)
  const capeLowerPivot = new THREE.Group();
  capeLowerPivot.position.set(0, -0.34, -0.01);
  capeLowerPivot.userData.baseRotX = 0.14;
  const capeCenterLower = addOutline(new THREE.Mesh(starryCapePanelGeo, starryVelvetMat), 0.022, INK_HEX);
  capeCenterLower.scale.set(0.84, 0.68, 0.96);
  const capeLowerRim = new THREE.Mesh(starryCapePanelGeo, capeGoldTrimMat);
  capeLowerRim.position.set(0, -0.006, 0.0);
  capeLowerRim.scale.set(0.94, 0.73, 0.50);
  const capeHemStar = new THREE.Mesh(star4Geo, new THREE.MeshBasicMaterial({ color: p.trimBright }));
  capeHemStar.position.set(0, -0.28, -0.044);
  capeHemStar.scale.setScalar(0.32);
  capeHemStar.userData.noFlash = true;
  capeLowerPivot.add(capeCenterLower, capeLowerRim, capeHemStar);
  capePivot.add(capeLowerPivot);

  // Side flaring starry wing-cape lobes (`capeWingL` & `capeWingR` — exact 3-lobed silhouette from L3 Back View!)
  const buildSideStarryLobe = (side) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.22, -0.02, 0.01);
    wg.userData.baseRotZ = side * 0.34;
    wg.userData.baseRotX = 0.20;
    const lobe = addOutline(new THREE.Mesh(starryCapePanelGeo, starryVelvetMat), 0.022, INK_HEX);
    lobe.scale.set(0.76, 0.96, 0.96);
    const rim = new THREE.Mesh(starryCapePanelGeo, capeGoldTrimMat);
    rim.position.set(0, -0.006, 0.0);
    rim.scale.set(0.86, 1.02, 0.50);
    wg.add(lobe, rim);
    return wg;
  };
  const capeWingL = buildSideStarryLobe(-1);
  const capeWingR = buildSideStarryLobe(1);
  capePivot.add(capeWingL, capeWingR);
  bodyGroup.add(capePivot);

  // 5) Iconic Sculpted Chibi Starry Velvet Hood, Warm Chin, Elf Ears, Twin Curved Horns & 360° Moon-Flower Tiara!
  const headParts = [
    // Warm blush-porcelain rounded chibi chin & jaw peeking warmly below the dark face visor!
    { g: PRIM.ico1(), c: p.skin, p: [0, 1.27, 0.28], s: [0.34, 0.145, 0.26] },
    // Sculpted rounded side cheek-cowls of the midnight-purple velvet hood framing the face cleanly
    { g: PRIM.ico1(), c: p.hood, p: [-0.42, 1.50, 0.08], r: [0, 0.18, 0.12], s: [0.24, 0.36, 0.36] },
    { g: PRIM.ico1(), c: p.hood, p: [0.42, 1.50, 0.08], r: [0, -0.18, -0.12], s: [0.24, 0.36, 0.36] },
    // Upper pointed velvet brow arch & subtle hood peak sweeping gracefully upward-back
    { g: PRIM.ico1(), c: p.hoodLight, p: [0, 1.84, 0.14], r: [-0.14, 0, 0], s: [0.46, 0.20, 0.34] },
    { g: PRIM.cone(6), c: p.hood, p: [0, 1.98, -0.14], r: [-0.42, 0, 0], s: [0.36, 0.36, 0.36] },
    // Sleek delicate antique-gold braided hood hairline framing the face opening cleanly
    { g: PRIM.torus(14, 0.022), c: p.trim, p: [0, 1.53, 0.31], s: [0.44, 0.38, 0.32] },
    // Draped velvety collar cowl tucked neatly around her chin/shoulders
    { g: PRIM.cyl(8, 0.36, 0.44), c: p.hoodDark, p: [0, 1.13, -0.02], s: [0.96, 0.16, 0.88] },
    { g: PRIM.cyl(8, 0.42, 0.46), c: p.trim, p: [0, 1.09, -0.02], s: [0.96, 0.055, 0.88] },
    // Central Forehead Golden Crescent Moon Diadem (exact L3 signature!)
    { g: miniCresGeo, c: p.trimBright, p: [0, 1.85, 0.46], r: [-0.16, 0, -Math.PI / 2], s: [0.76, 0.76, 0.72] },
  ];

  // Sleek Pointed Fairy Elf Ears poking playfully out from both sides of the hood (exact L3!)
  for (const side of [-1, 1]) {
    headParts.push(
      { g: sharpPetalGeo, c: p.skin, p: [side * 0.45, 1.54, 0.06], r: [0.10, side * 0.26, -side * 1.16], s: [0.58, 0.64, 0.46] },
      { g: sharpPetalGeo, c: 0xd98a9e, p: [side * 0.47, 1.54, 0.09], r: [0.10, side * 0.26, -side * 1.16], s: [0.34, 0.44, 0.32] }
    );
  }

  // Twin Sculpted Multi-Segment Curved Eclipse Horns rising majestically through the starry hood (exact L3!)
  const hornScale = ascended ? 1.08 : 0.92;
  for (const side of [-1, 1]) {
    headParts.push(
      // Ornate antique-gold horn root collar
      { g: PRIM.cyl(8, 0.11, 0.125), c: p.trim, p: [side * 0.31, 1.94, 0.06], r: [-0.08, 0, -side * 0.26], s: [1.0, 0.08, 1.0] },
      // Lower curved pale-gold horn shaft
      { g: PRIM.cyl(8, 0.072, 0.105), c: p.hornBase, p: [side * 0.35, 2.08 * (0.98 + (hornScale - 1) * 0.15), 0.05], r: [-0.08, 0, -side * 0.24], s: [1.0, 0.26 * hornScale, 1.0] },
      // Upper gently inward-curving luminescent horn tip!
      { g: PRIM.cone(7), c: p.horn, p: [side * 0.36, 2.29 + (ascended ? 0.05 : -0.02), 0.04], r: [-0.06, 0, side * 0.14], s: [0.145, 0.30 * hornScale, 0.145] }
    );
  }

  // Full 360° Wreath of Sculpted 5-Petal Eclipse Moon-Blossoms encircling Front Forehead AND Back of Hood (exact L3!)
  const crownFlowerDefs = [
    // Front forehead garland flanking the golden crescent diadem
    [-0.24, 1.84, 0.42, -0.18, -0.45, 0.12, 0.68],
    [0.24, 1.84, 0.42, -0.18, 0.45, -0.12, 0.68],
    [-0.44, 1.76, 0.26, -0.12, -1.02, 0.18, 0.62],
    [0.44, 1.76, 0.26, -0.12, 1.02, -0.18, 0.62],
    // Side-rear blossoms connecting seamlessly around the hood
    [-0.46, 1.78, -0.08, 0.06, -1.78, 0.12, 0.60],
    [0.46, 1.78, -0.08, 0.06, 1.78, -0.12, 0.60],
    // Back of hood full floral wreath (exact L3 Base Back & Ascended Back!)
    [-0.28, 1.81, -0.36, 0.16, -2.52, 0.08, 0.64],
    [0.0, 1.84, -0.44, 0.20, Math.PI, 0.0, 0.72],
    [0.28, 1.81, -0.36, 0.16, 2.52, -0.08, 0.64],
  ];
  for (const [fx, fy, fz, rx, ry, rz, sc] of crownFlowerDefs) {
    pushPetaliaEclipseBlossomParts(headParts, fx, fy, fz, rx, ry, rz, sc, p);
  }

  const headMesh = buildMergedParts(headParts, 0.034, true, p.gownAccent, ascended ? 0.12 : 0.06);
  bodyGroup.add(headMesh);

  // Starry Cosmic-Velvet Main Hood Dome (mapped with `getPetaliaStarryVelvetTexture()` so stars shine cleanly on her hood!)
  const hoodDomeGeo = cachedGeometry('petalia_l3_starry_hood_dome', () => new THREE.SphereGeometry(0.49, 14, 12));
  const hoodDome = addOutline(new THREE.Mesh(hoodDomeGeo, starryVelvetMat), 0.036, INK_HEX);
  hoodDome.position.set(0, 1.57, -0.04);
  hoodDome.scale.set(1.06, 0.94, 0.98);
  hoodDome.castShadow = true;
  hoodDome.receiveShadow = true;
  bodyGroup.add(hoodDome);

  // Cut 4-Layer Amethyst Star Gem nestled directly inside the forehead Golden Crescent Diadem!
  const browGem = makeCutEclipseAmethystCrystal(0.056, 0.072, 0.048, 0.011);
  browGem.position.set(0, 1.88, 0.495);
  bodyGroup.add(browGem);

  // Recessed Pitch-Dark Chibi Face Visor & Expressive Large Glowing Golden-Starlight Chibi Eyes (exact L3!)
  const visorMesh = new THREE.Mesh(
    cachedGeometry('petalia_l3_chibi_visor', () => new THREE.BoxGeometry(0.66, 0.36, 0.14)),
    new THREE.MeshBasicMaterial({ color: p.visor })
  );
  visorMesh.position.set(0, 1.51, 0.34);
  visorMesh.userData.noFlash = true;
  bodyGroup.add(visorMesh);

  const eyeOuterMat = new THREE.MeshBasicMaterial({ color: p.eyes });
  const eyeCoreMat = new THREE.MeshBasicMaterial({ color: p.eyeCore });
  const eyeGeoOuter = cachedGeometry('petalia_l3_eye_outer', () => new THREE.BoxGeometry(0.145, 0.175, 0.045));
  const eyeGeoCore = cachedGeometry('petalia_l3_eye_core', () => new THREE.BoxGeometry(0.105, 0.135, 0.055));
  for (const side of [-1, 1]) {
    const eo = new THREE.Mesh(eyeGeoOuter, eyeOuterMat);
    eo.position.set(side * 0.155, 1.52, 0.405);
    eo.userData.noFlash = true;
    const ec = new THREE.Mesh(eyeGeoCore, eyeCoreMat);
    ec.position.set(side * 0.155, 1.525, 0.412);
    ec.userData.noFlash = true;
    bodyGroup.add(eo, ec);
  }

  // 6) Living Stained-Glass Lunar-Moth Wings (Delicate airy wings in Base; GRAND Empress wings in Ascended!)
  const fairyWingL = makePetaliaEclipseMothWing(-1, ascended, p);
  fairyWingL.position.set(-0.20, ascended ? 0.98 : 0.94, -0.32);
  const fairyWingR = makePetaliaEclipseMothWing(1, ascended, p);
  fairyWingR.position.set(0.20, ascended ? 0.98 : 0.94, -0.32);
  bodyGroup.add(fairyWingL, fairyWingR);

  // 7) Ascended Grand Lunar Crescent & Starlight Eclipse Back Halo (exact L3 Hero Showcase!)
  let ascendedHalo = null;
  if (ascended) {
    ascendedHalo = makePetaliaEclipseCrescentHalo(p);
    ascendedHalo.position.set(0, 1.98, -0.54);
    bodyGroup.add(ascendedHalo);
  }

  // 8) Shared Status Paralysis Icon & Weapon Pivots (matching Classic Petalia coordinates!)
  const paralysisIcon = new THREE.Group();
  paralysisIcon.position.set(0, 2.75, 0);
  paralysisIcon.visible = false;
  const boltParts = [
    { g: PRIM.box(), c: p.crystal, p: [0.06, 0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
    { g: PRIM.box(), c: p.trimBright, p: [0.0, 0.0, 0], r: [0, 0, 0.36], s: [0.26, 0.13, 0.10] },
    { g: PRIM.box(), c: p.crystalBright, p: [-0.06, -0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
  ];
  const boltMesh = buildMergedParts(boltParts, 0.022, false, p.crystal, 0.65);
  boltMesh.userData.noFlash = true;
  paralysisIcon.add(boltMesh);
  root.add(paralysisIcon);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.49, 0.84, 0.16);
  bodyGroup.add(weaponPivot);

  const offhandWeaponPivot = new THREE.Group();
  offhandWeaponPivot.position.set(-0.49, 0.84, 0.16);
  offhandWeaponPivot.visible = false;
  bodyGroup.add(offhandWeaponPivot);

  root.userData.skinId = skin.id;
  root.userData.ascendedVisual = Boolean(ascended);

  return {
    root,
    bodyGroup,
    weaponPivot,
    offhandWeaponPivot,
    leftLeg,
    rightLeg,
    auraRing,
    shadowBlob,
    ascendedHalo,
    footFlameCrown,
    umbralCastAura,
    capePivot,
    capeLowerPivot,
    capeWingL,
    capeWingR,
    runeOrbGroup: null,
    runeOrbGroup2: null,
    dualFuryAura: null,
    fairyWingL,
    fairyWingR,
    paralysisIcon,
    skinId: skin.id,
  };
}

/**
 * Builds Petalia L3's Bespoke 3D Weapon Skin: "Arco del Eclipse Estelar" (`wskin_petalia_eclipse`)!
 * Faithful 1-to-1 to the Starlight Bloom Bow in `petalia_prop_l3_v2_1798512372889.jpg`, adapted to
 * Dark Eclipse Purple + Luminous Antique Gold + 4-Layer Cut Amethyst Centerpiece + Sculpted 5-Petal
 * Eclipse Blossoms + Lv.5 Spinning Golden Star-Crescent Halo (`railRing`) + Full Live Bow-Draw Physics!
 */
function buildPetaliaEclipseBowMesh(isEvolved = false) {
  const g = new THREE.Group();
  const p = SKINS_DATA.petalia_eclipse.palette;
  const sc = isEvolved ? 1.08 : 1.0;
  const starGeo = getPetaliaL3Star4Geo();
  const miniCresGeo = getPetaliaL3MiniCrescentGeo();

  const bowParts = [
    // Ornate midnight-purple velvet & antique-gold crescent riser grip
    { g: PRIM.cyl(8, 0.085, 0.085), c: p.hoodDark, p: [0, 0, 0.44], s: [1.0, 0.34, 1.12] },
    { g: PRIM.cyl(8, 0.105, 0.105), c: p.trim, p: [0, 0.13, 0.44], s: [1.0, 0.055, 1.14] },
    { g: PRIM.cyl(8, 0.105, 0.105), c: p.trim, p: [0, -0.13, 0.44], s: [1.0, 0.055, 1.14] },
    // Sculpted golden front crescent cradle framing the cut amethyst centerpiece!
    { g: miniCresGeo, c: p.trimBright, p: [0, 0, 0.52], r: [0, Math.PI / 2, 0], s: [0.88, 0.88, 0.72] },
  ];

  // Sweeping S-Curved Recurve Limbs (upper + lower, dark-purple inner stave armored in antique gold filigree + curled crescent tips!)
  for (const dir of [1, -1]) {
    bowParts.push(
      // Inner curved dark-purple limb core
      { g: PRIM.cyl(7, 0.058, 0.072), c: p.hood, p: [0, dir * 0.28, 0.40], r: [-dir * 0.24, 0, 0], s: [0.92, 0.34, 1.15] },
      { g: PRIM.cyl(7, 0.048, 0.058), c: p.gownMid, p: [0, dir * 0.56, 0.28], r: [-dir * 0.52, 0, 0], s: [0.88, 0.36, 1.12] },
      { g: PRIM.cyl(6, 0.036, 0.048), c: p.trim, p: [0, dir * 0.78, 0.11], r: [-dir * 0.78, 0, 0], s: [0.90, 0.28, 1.05] },
      // Outer sculpted antique-gold filigree spine hugging the recurve silhouette
      { g: PRIM.box(), c: p.trim, p: [0, dir * 0.29, 0.46], r: [-dir * 0.24, 0, 0], s: [0.068, 0.34, 0.048] },
      { g: PRIM.box(), c: p.trimBright, p: [0, dir * 0.57, 0.34], r: [-dir * 0.52, 0, 0], s: [0.056, 0.34, 0.042] },
      // Curled golden crescent-hook nock tip (exact L3 Starlight Bloom Bow!)
      { g: miniCresGeo, c: p.trimBright, p: [0, dir * 0.87, 0.04], r: [0, Math.PI / 2, dir > 0 ? 0.35 : Math.PI - 0.35], s: [0.58, 0.58, 0.55] }
    );
    // Lush Sculpted 5-Petal Eclipse Moon-Blossoms perched along upper & lower limbs!
    pushPetaliaEclipseBlossomParts(bowParts, 0.075, dir * 0.44, 0.36, 0, Math.PI / 2, dir * 0.22, 0.56, p);
    pushPetaliaEclipseBlossomParts(bowParts, -0.075, dir * 0.44, 0.36, 0, -Math.PI / 2, -dir * 0.22, 0.56, p);
    if (isEvolved) {
      // Lv.5 Evolved secondary blossoms near tips + golden-amethyst crystalline vines!
      pushPetaliaEclipseBlossomParts(bowParts, 0.055, dir * 0.68, 0.21, 0, Math.PI / 2, dir * 0.45, 0.40, p);
      bowParts.push({
        g: PRIM.cyl(6, 0.025, 0.030),
        c: p.crystalBright,
        p: [0.06, dir * 0.22, 0.43],
        r: [-dir * 0.20, 0, dir * 0.28],
        s: [1.0, 0.26, 1.0],
      });
    }
  }

  const bowMesh = buildMergedParts(bowParts, 0.026, true, p.crystal, isEvolved ? 0.26 : 0.16);
  bowMesh.scale.setScalar(sc);
  g.add(bowMesh);

  // 4-Layer Cut Eclipse-Amethyst Centerpiece Gem nestled inside the golden riser cradle!
  const riserGem = makeCutEclipseAmethystCrystal(0.088 * sc, 0.115 * sc, 0.072 * sc, 0.013);
  riserGem.position.set(0, 0, 0.555 * sc);
  g.add(riserGem);

  // Luminous Celestial Gold-Starlight Bowstring (top & bottom halves wired cleanly to player.js pullback!)
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const stringTop = new THREE.Mesh(
    cachedGeometry('petalia_l3_bow_str_seg', () => new THREE.CylinderGeometry(0.018, 0.018, 0.84, 5)),
    stringMat
  );
  stringTop.position.set(0, 0.42 * sc, -0.02);
  stringTop.userData.noFlash = true;
  const stringBot = new THREE.Mesh(
    cachedGeometry('petalia_l3_bow_str_seg', () => new THREE.CylinderGeometry(0.018, 0.018, 0.84, 5)),
    stringMat
  );
  stringBot.position.set(0, -0.42 * sc, -0.02);
  stringBot.userData.noFlash = true;
  g.add(stringTop, stringBot);

  // Retractable Starlight Eclipse Arrow (`bowArrow`, positioned cleanly at z = 0 at rest so player.js `-pullDist` works 1-to-1!)
  const arrowGroup = new THREE.Group();
  const arrowParts = [
    // Dark-purple celestial shaft wrapped in antique gold
    { g: PRIM.cyl(6, 0.028, 0.028), c: p.hoodDark, p: [0, 0, 0.48 * sc], r: [Math.PI / 2, 0, 0], s: [1.0, 0.96 * sc, 1.0] },
    { g: PRIM.cyl(6, 0.036, 0.036), c: p.trim, p: [0, 0, 0.78 * sc], r: [Math.PI / 2, 0, 0], s: [1.0, 0.08 * sc, 1.0] },
    // Glowing lavender-gold starlight fletching feathers at nock
    { g: PRIM.box(), c: p.crystalBright, p: [0, 0.072 * sc, 0.12 * sc], r: [0.34, 0, 0], s: [0.028, 0.115 * sc, 0.22 * sc] },
    { g: PRIM.box(), c: p.crystalBright, p: [0, -0.072 * sc, 0.12 * sc], r: [-0.34, 0, 0], s: [0.028, 0.115 * sc, 0.22 * sc] },
    { g: PRIM.box(), c: p.trimBright, p: [0.072 * sc, 0, 0.12 * sc], r: [0, -0.34, 0], s: [0.115 * sc, 0.028, 0.22 * sc] },
    { g: PRIM.box(), c: p.trimBright, p: [-0.072 * sc, 0, 0.12 * sc], r: [0, 0.34, 0], s: [0.115 * sc, 0.028, 0.22 * sc] },
    // Golden crescent guard + faceted Eclipse Starlight arrowhead!
    { g: miniCresGeo, c: p.trimBright, p: [0, 0, 0.85 * sc], r: [Math.PI / 2, 0, -Math.PI / 2], s: [0.55 * sc, 0.55 * sc, 0.45 * sc] },
    { g: PRIM.cone(4), c: p.crystalBright, p: [0, 0, 1.02 * sc], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.16 * sc, 0.28 * sc, 0.16 * sc] },
  ];
  arrowGroup.add(buildMergedParts(arrowParts, 0.020, false, p.trimBright, 0.34));
  g.add(arrowGroup);

  // Charge-ready glowing starlight crystal at the arrow tip (`bowTipGlow`, scales & shifts lavender -> blazing gold!)
  const tipGlowMat = new THREE.MeshBasicMaterial({
    color: p.crystal,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const tipGlow = new THREE.Mesh(starGeo, tipGlowMat);
  tipGlow.position.set(0, 0, 0.96 * sc);
  tipGlow.scale.setScalar(0.32);
  tipGlow.userData.noFlash = true;
  g.add(tipGlow);

  // Lv.5 Evolved Floating Spinning Golden Star-Crescent Orbit Halo (`railRing` animated automatically in Codex & Combat!)
  let railRing = null;
  if (isEvolved) {
    railRing = new THREE.Group();
    railRing.position.set(0, 0, 0.56 * sc);
    const ringMesh = new THREE.Mesh(
      cachedGeometry('petalia_l3_bow_ev_ring', () => new THREE.TorusGeometry(0.28, 0.020, 8, 24)),
      new THREE.MeshBasicMaterial({ color: p.trimBright })
    );
    railRing.add(ringMesh);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const st = new THREE.Mesh(
        starGeo,
        new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? p.trimBright : p.crystalBright })
      );
      st.position.set(Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0);
      st.scale.setScalar(0.28);
      railRing.add(st);
    }
    railRing.traverse((c) => {
      c.userData.noFlash = true;
    });
    g.add(railRing);
  }

  g.userData.isBow = true;
  g.userData.bowArrow = arrowGroup;
  g.userData.bowStringTop = stringTop;
  g.userData.bowStringBot = stringBot;
  g.userData.bowTipGlow = tipGlow;
  g.userData.bowTipGlowMat = tipGlowMat;
  g.userData.bowChargeColor = p.crystal;
  g.userData.bowFullChargeColor = p.trimBright;
  if (railRing) g.userData.railRing = railRing;
  return g;
}

/**
 * Builds a bespoke Season I ("Eclipse del Olimpo") 3D God Model for `skinId`.
 * Returns null if `skinId` is unknown so caller can fall back cleanly to default god model.
 */
export function createSkinGodModel(godId, ascended = false, skinId = null) {
  const skin = skinId ? SKINS_DATA[skinId] : null;
  if (!skin || skin.godId !== godId) return null;

  if (skinId === 'aurelius_eclipse_solar') {
    return buildAureliusTwilightHeraldModel(Boolean(ascended), skin);
  }
  if (skinId === 'aurelius_eclipse_astral') {
    return buildAureliusPorcelainRubyModel(Boolean(ascended), skin);
  }
  if (skinId === 'aurelius_eclipse_imperial') {
    return buildAureliusImperialEmperorModel(Boolean(ascended), skin);
  }
  if (skinId === 'seleneira_eclipse') {
    return buildSeleneiraBlackMoonModel(Boolean(ascended), skin);
  }
  if (skinId === 'nyxario_eclipse') {
    return buildNyxarioUmbralCoronaModel(Boolean(ascended), skin);
  }
  if (skinId === 'vulkanox_eclipse') {
    return buildVulkanoxSolarCoronaModel(Boolean(ascended), skin);
  }
  if (skinId === 'petalia_eclipse') {
    return buildPetaliaEclipseModel(Boolean(ascended), skin);
  }

  const root = new THREE.Group();
  const isCrimson = skinId === 'aurelius_eclipse_astral';
  const accentCss = skin.themeColors?.accent || '#ffcf54';
  const secondaryCss = skin.themeColors?.secondary || '#c084fc';

  // 1) Foot sticker ring + glowing Eclipse Rune Aura Ring
  const footMat = new THREE.MeshBasicMaterial({
    map: getFootRingTexture(ascended ? accentCss : secondaryCss, '#120d1f'),
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(
    cachedGeometry('god_foot_disc', () => new THREE.PlaneGeometry(1.52, 1.52)),
    footMat
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.035;
  shadowBlob.userData.noFlash = true;
  root.add(shadowBlob);

  const auraMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture(ascended ? accentCss : secondaryCss),
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(
    cachedGeometry('god_aura_plane', () => new THREE.PlaneGeometry(2.32, 2.32)),
    auraMat
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.055;
  auraRing.userData.noFlash = true;
  root.add(auraRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Shared boot-leg builder tailored per skin
  const bootMain = isCrimson ? 0x2a101d : 0x18172b;
  const bootTrim = skin.palette?.trim || 0xf5c451;
  const buildLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.24, 0.42, 0);
    const parts = [
      { g: PRIM.box(), c: bootMain, p: [0, -0.14, 0], s: [0.22, 0.28, 0.24] },
      { g: PRIM.box(), c: ascended ? bootTrim : 0x292544, p: [0, -0.32, 0.05], s: [0.25, 0.16, 0.34] },
      { g: PRIM.box(), c: bootTrim, p: [0, -0.22, 0.02], s: [0.26, 0.06, 0.28] },
    ];
    legPivot.add(buildMergedParts(parts, 0.034, true));
    return legPivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  let ascendedHalo = null;
  let runeOrbGroup = null;
  let runeOrbGroup2 = null;
  let dualFuryAura = null;
  let fairyWingL = null;
  let fairyWingR = null;

  // ==================== AURELIUS ECLIPSE SOLAR (BP LV.1) & ECLIPSE CARMESÍ PRESTIGIO (BP LV.30) ====================
  if (godId === 'aurelius') {
    const p = skin.palette;
    const armorParts = [
      // Sculpted heroic breastplate + layered obsidian/porcelain abdomen
      { g: PRIM.box(), c: p.armor, p: [0, 0.86, 0], s: [0.84, 0.72, 0.56] },
      { g: PRIM.box(), c: p.armorDark, p: [0, 0.60, 0], s: [0.76, 0.24, 0.52] },
      // Gilded eclipse belt + royal front tasset banner
      { g: PRIM.box(), c: p.trim, p: [0, 0.56, 0.02], s: [0.88, 0.12, 0.60] },
      { g: PRIM.box(), c: p.cape, p: [0, 0.36, 0.27], s: [0.30, 0.34, 0.07] },
      { g: PRIM.box(), c: p.trim, p: [0, 0.34, 0.29], s: [0.16, 0.26, 0.04] },
      // Chest Eclipse Crest (golden diamond housing an eclipsed dark-sun core)
      { g: PRIM.octa(), c: p.trim, p: [0, 0.90, 0.30], s: [0.26, 0.30, 0.12] },
      { g: PRIM.octa(), c: p.armorDark, p: [0, 0.90, 0.35], s: [0.14, 0.16, 0.08] },
      // High armored collar gorget
      { g: PRIM.box(), c: p.trim, p: [0, 1.24, -0.02], s: [0.68, 0.12, 0.56] },
      // Sculpted multi-tiered pauldrons with eclipse spikes
      { g: PRIM.box(), c: p.armor, p: [-0.56, 1.10, 0], r: [0, 0, 0.22], s: [0.36, 0.28, 0.44] },
      { g: PRIM.box(), c: p.trim, p: [-0.60, 1.20, 0], r: [0, 0, 0.26], s: [0.40, 0.10, 0.48] },
      { g: PRIM.cone(4), c: p.trim, p: [-0.70, 1.32, 0], r: [0, 0, 0.45], s: [0.12, 0.26, 0.12] },
      { g: PRIM.box(), c: p.armor, p: [0.56, 1.10, 0], r: [0, 0, -0.22], s: [0.36, 0.28, 0.44] },
      { g: PRIM.box(), c: p.trim, p: [0.60, 1.20, 0], r: [0, 0, -0.26], s: [0.40, 0.10, 0.48] },
      { g: PRIM.cone(4), c: p.trim, p: [0.70, 1.32, 0], r: [0, 0, -0.45], s: [0.12, 0.26, 0.12] },
      // Gauntlets & arms
      { g: PRIM.box(), c: p.armorDark, p: [-0.54, 0.78, 0.06], s: [0.22, 0.34, 0.24] },
      { g: PRIM.box(), c: p.trim, p: [-0.54, 0.66, 0.08], s: [0.25, 0.12, 0.26] },
      { g: PRIM.box(), c: p.armorDark, p: [0.54, 0.78, 0.06], s: [0.22, 0.34, 0.24] },
      { g: PRIM.box(), c: p.trim, p: [0.54, 0.66, 0.08], s: [0.25, 0.12, 0.26] },
      // Flowing Royal Astral Mantle (two-layer cape with golden trim!)
      { g: PRIM.box(), c: p.cape, p: [0, 0.74, -0.34], r: [0.18, 0, 0], s: [0.88, 0.94, 0.09] },
      { g: PRIM.box(), c: p.capeInner, p: [0, 0.72, -0.31], r: [0.18, 0, 0], s: [0.72, 0.84, 0.05] },
      { g: PRIM.box(), c: p.trim, p: [0, 0.30, -0.42], r: [0.18, 0, 0], s: [0.90, 0.09, 0.10] },
      // Iconic Chibi-Heroic Eclipse Helm (sleek dark faceplate + crowned crest)
      { g: PRIM.box(), c: p.armor, p: [0, 1.56, 0], s: [0.68, 0.62, 0.64] },
      { g: PRIM.box(), c: 0x100c1c, p: [0, 1.54, 0.26], s: [0.52, 0.24, 0.16] },
      // Crown of the Eclipse (3-pronged solar crown + side wing-crests!)
      { g: PRIM.box(), c: p.trim, p: [0, 1.88, 0.08], s: [0.72, 0.11, 0.56] },
      { g: PRIM.cone(4), c: p.trim, p: [0, 2.12, 0.12], s: [0.18, 0.38, 0.16] },
      { g: PRIM.cone(4), c: p.haloInner, p: [-0.26, 2.04, 0.12], r: [0, 0, 0.34], s: [0.13, 0.28, 0.13] },
      { g: PRIM.cone(4), c: p.haloInner, p: [0.26, 2.04, 0.12], r: [0, 0, -0.34], s: [0.13, 0.28, 0.13] },
      // Sweeping side helm plume-fins
      { g: PRIM.box(), c: p.trim, p: [-0.38, 1.66, -0.06], r: [-0.24, 0, 0.25], s: [0.08, 0.32, 0.34] },
      { g: PRIM.box(), c: p.trim, p: [0.38, 1.66, -0.06], r: [-0.24, 0, -0.25], s: [0.08, 0.32, 0.34] },
    ];
    bodyGroup.add(buildMergedParts(armorParts, 0.044, true, p.trimEmissive, ascended ? 0.16 : 0.08));

    // Glowing Eclipse Visor Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: p.visor });
    const eyeGeo = new THREE.BoxGeometry(0.14, 0.08, 0.05);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.14, 1.54, 0.34);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.14, 1.54, 0.34);
    eyeL.userData.noFlash = true;
    eyeR.userData.noFlash = true;
    bodyGroup.add(eyeL, eyeR);

    // Floating Rotating Eclipse Halo behind head (upgraded to Double Halo when Ascended!)
    ascendedHalo = makeSolarEclipseHalo(p.halo, p.haloInner, p.armorDark, isCrimson, ascended);
    ascendedHalo.position.set(0, 1.72, -0.44);
    bodyGroup.add(ascendedHalo);

    // Orbiting Eclipse Star-Shards (2 in Base, 4 in Ascended!)
    runeOrbGroup = makeOrbitCrystals(ascended ? 4 : 2, ascended ? 0.96 : 0.78, p.halo, p.haloInner, 1.55);
    bodyGroup.add(runeOrbGroup);

    // Articulated Solar / Crimson Eclipse Wings when Ascended!
    if (ascended) {
      fairyWingL = makeArticulatedWing(-1, p.wing, p.wingEdge, isCrimson ? 'crimson' : 'solar', true);
      fairyWingL.position.set(-0.26, 1.12, -0.34);
      fairyWingR = makeArticulatedWing(1, p.wing, p.wingEdge, isCrimson ? 'crimson' : 'solar', true);
      fairyWingR.position.set(0.26, 1.12, -0.34);
      bodyGroup.add(fairyWingL, fairyWingR);
    }

    // Bespoke Dual Fury Aura (Eclipse Violet-Gold or Crimson-Gold!)
    dualFuryAura = new THREE.Group();
    dualFuryAura.visible = false;
    const fRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.06, 8, 28),
      new THREE.MeshBasicMaterial({ color: skin.vfx.primaryHex, transparent: true, opacity: 0.85 })
    );
    fRing.rotation.x = Math.PI / 2;
    fRing.position.y = 0.24;
    const fRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.045, 6, 24),
      new THREE.MeshBasicMaterial({ color: skin.vfx.secondaryHex, transparent: true, opacity: 0.78 })
    );
    fRing2.rotation.x = Math.PI / 2;
    fRing2.position.y = 0.96;
    dualFuryAura.add(fRing, fRing2);
    dualFuryAura.traverse((c) => { c.userData.noFlash = true; });
    bodyGroup.add(dualFuryAura);
  }

  // ==================== SELENEIRA · ORÁCULO DE LA LUNA NEGRA ====================
  else if (godId === 'seleneira') {
    const p = skin.palette;
    const parts = [
      // Flowing layered midnight-indigo & gold starlit gown
      { g: PRIM.cyl(8), c: p.robe, p: [0, 0.56, 0], s: [0.58, 0.72, 0.56] },
      { g: PRIM.cyl(8), c: p.trim, p: [0, 0.24, 0], s: [0.62, 0.08, 0.60] },
      { g: PRIM.box(), c: p.robeInner, p: [0, 0.96, 0], s: [0.64, 0.48, 0.46] },
      { g: PRIM.octa(), c: p.trim, p: [0, 0.98, 0.26], s: [0.20, 0.24, 0.10] },
      // Celestial draped sleeves & gilded shoulder arcs
      { g: PRIM.box(), c: p.robe, p: [-0.46, 0.92, 0.02], r: [0, 0, 0.24], s: [0.26, 0.42, 0.28] },
      { g: PRIM.box(), c: p.robe, p: [0.46, 0.92, 0.02], r: [0, 0, -0.24], s: [0.26, 0.42, 0.28] },
      { g: PRIM.box(), c: p.trim, p: [-0.48, 1.12, 0], r: [0, 0, 0.3], s: [0.30, 0.08, 0.32] },
      { g: PRIM.box(), c: p.trim, p: [0.48, 1.12, 0], r: [0, 0, -0.3], s: [0.30, 0.08, 0.32] },
      // Starlight cape
      { g: PRIM.box(), c: p.moon, p: [0, 0.74, -0.32], r: [0.16, 0, 0], s: [0.74, 0.88, 0.08] },
      // Head & Hooded Black-Moon Diadem
      { g: PRIM.box(), c: 0x16122c, p: [0, 1.50, 0], s: [0.64, 0.58, 0.60] },
      { g: PRIM.box(), c: p.robe, p: [0, 1.62, -0.06], s: [0.72, 0.44, 0.58] },
      { g: PRIM.box(), c: p.trim, p: [0, 1.84, 0.14], s: [0.64, 0.09, 0.22] },
      // Crescent Moon Crown atop brow
      { g: PRIM.cone(4), c: p.moonRim, p: [-0.18, 2.02, 0.16], r: [0, 0, 0.45], s: [0.11, 0.30, 0.10] },
      { g: PRIM.cone(4), c: p.moonRim, p: [0.18, 2.02, 0.16], r: [0, 0, -0.45], s: [0.11, 0.30, 0.10] },
      { g: PRIM.octa(), c: 0x818cf8, p: [0, 2.02, 0.16], s: [0.15, 0.18, 0.12] },
    ];
    if (ascended) {
      parts.push(
        { g: PRIM.cone(4), c: 0xffe485, p: [0, 2.24, 0.14], s: [0.14, 0.34, 0.12] },
        { g: PRIM.box(), c: p.trim, p: [0, 0.54, 0.30], s: [0.22, 0.42, 0.06] }
      );
    }
    bodyGroup.add(buildMergedParts(parts, 0.042, true, p.trimEmissive, ascended ? 0.18 : 0.08));

    const eyeMat = new THREE.MeshBasicMaterial({ color: p.eyes });
    const eL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.05), eyeMat);
    eL.position.set(-0.14, 1.48, 0.31);
    const eR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.05), eyeMat);
    eR.position.set(0.14, 1.48, 0.31);
    bodyGroup.add(eL, eR);

    ascendedHalo = makeSolarEclipseHalo(p.halo, 0x818cf8, p.moon, false, ascended);
    ascendedHalo.position.set(0, 1.66, -0.42);
    bodyGroup.add(ascendedHalo);

    runeOrbGroup = makeOrbitCrystals(ascended ? 5 : 3, ascended ? 0.92 : 0.76, 0xffe07c, 0x818cf8, 1.52);
    bodyGroup.add(runeOrbGroup);
  }

  // ==================== NYXARIO · SOBERANO DEL ECLIPSE UMBRÍO ====================
  else if (godId === 'nyxario') {
    const p = skin.palette;
    const parts = [
      // Sleek obsidian eclipse assassin vest & golden trim sash
      { g: PRIM.box(), c: p.cloak, p: [0, 0.84, 0], s: [0.74, 0.68, 0.48] },
      { g: PRIM.box(), c: p.trim, p: [0, 0.58, 0.02], s: [0.78, 0.10, 0.52] },
      // Iconic sweeping Golden Eclipse Scarf wrapping collar & trailing behind!
      { g: PRIM.box(), c: p.scarf, p: [0, 1.22, 0.02], s: [0.76, 0.16, 0.56] },
      { g: PRIM.box(), c: p.scarf, p: [0.24, 0.94, -0.34], r: [0.34, 0.12, -0.14], s: [0.22, 0.66, 0.07] },
      { g: PRIM.box(), c: p.aura, p: [-0.20, 0.88, -0.36], r: [0.38, -0.1, 0.14], s: [0.18, 0.58, 0.06] },
      // Jagged obsidian-gold assassin pauldrons
      { g: PRIM.cone(4), c: p.trim, p: [-0.54, 1.14, 0], r: [0, 0, 0.7], s: [0.22, 0.36, 0.24] },
      { g: PRIM.cone(4), c: p.trim, p: [0.54, 1.14, 0], r: [0, 0, -0.7], s: [0.22, 0.36, 0.24] },
      // Arms
      { g: PRIM.box(), c: p.cloak, p: [-0.48, 0.78, 0.05], s: [0.20, 0.34, 0.22] },
      { g: PRIM.box(), c: p.cloak, p: [0.48, 0.78, 0.05], s: [0.20, 0.34, 0.22] },
      // Hooded Eclipse Mask Head
      { g: PRIM.box(), c: p.mask, p: [0, 1.54, 0], s: [0.64, 0.58, 0.60] },
      { g: PRIM.box(), c: 0x0d0917, p: [0, 1.52, 0.26], s: [0.50, 0.24, 0.14] },
      // Twin Golden Crescent Horns
      { g: PRIM.cone(4), c: p.trim, p: [-0.28, 1.94, 0.06], r: [-0.15, 0, 0.42], s: [0.12, 0.38, 0.12] },
      { g: PRIM.cone(4), c: p.trim, p: [0.28, 1.94, 0.06], r: [-0.15, 0, -0.42], s: [0.12, 0.38, 0.12] },
    ];
    bodyGroup.add(buildMergedParts(parts, 0.042, true, p.aura, ascended ? 0.18 : 0.09));

    const eyeMat = new THREE.MeshBasicMaterial({ color: p.eyes });
    const eL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.07, 0.05), eyeMat);
    eL.position.set(-0.14, 1.52, 0.34);
    eL.rotation.z = -0.18;
    const eR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.07, 0.05), eyeMat);
    eR.position.set(0.14, 1.52, 0.34);
    eR.rotation.z = 0.18;
    bodyGroup.add(eL, eR);

    ascendedHalo = makeSolarEclipseHalo(p.trim, p.aura, 0x110a1e, false, ascended);
    ascendedHalo.position.set(0, 1.66, -0.42);
    bodyGroup.add(ascendedHalo);

    if (ascended) {
      fairyWingL = makeArticulatedWing(-1, 0x261240, p.trim, 'solar', true);
      fairyWingL.position.set(-0.22, 1.08, -0.32);
      fairyWingR = makeArticulatedWing(1, 0x261240, p.trim, 'solar', true);
      fairyWingR.position.set(0.22, 1.08, -0.32);
      bodyGroup.add(fairyWingL, fairyWingR);
    }
  }

  // ==================== VULKANOX · TITÁN DE LA CORONA SOLAR ====================
  else if (godId === 'vulkanox') {
    const p = skin.palette;
    const parts = [
      // Massive obsidian-basalt titan chest + glowing Eclipse Furnace core
      { g: PRIM.box(), c: p.body, p: [0, 0.88, 0], s: [0.96, 0.78, 0.64] },
      { g: PRIM.octa(), c: p.lava, p: [0, 0.90, 0.34], s: [0.28, 0.32, 0.14] },
      { g: PRIM.octa(), c: p.lavaSecondary, p: [0, 0.90, 0.39], s: [0.15, 0.18, 0.08] },
      { g: PRIM.box(), c: p.trim, p: [0, 0.56, 0.02], s: [1.00, 0.13, 0.68] },
      // Towering volcanic eclipse shoulder vents with molten gold plumes
      { g: PRIM.box(), c: p.plates, p: [-0.66, 1.18, 0], r: [0, 0, 0.16], s: [0.42, 0.38, 0.48] },
      { g: PRIM.cone(5), c: p.lava, p: [-0.68, 1.48, 0], s: [0.22, 0.32, 0.22] },
      { g: PRIM.box(), c: p.plates, p: [0.66, 1.18, 0], r: [0, 0, -0.16], s: [0.42, 0.38, 0.48] },
      { g: PRIM.cone(5), c: p.lava, p: [0.68, 1.48, 0], s: [0.22, 0.32, 0.22] },
      // Heavy gauntlets
      { g: PRIM.box(), c: p.body, p: [-0.64, 0.76, 0.06], s: [0.28, 0.36, 0.28] },
      { g: PRIM.box(), c: p.trim, p: [-0.64, 0.64, 0.08], s: [0.31, 0.12, 0.31] },
      { g: PRIM.box(), c: p.body, p: [0.64, 0.76, 0.06], s: [0.28, 0.36, 0.28] },
      { g: PRIM.box(), c: p.trim, p: [0.64, 0.64, 0.08], s: [0.31, 0.12, 0.31] },
      // Horned Solar-Corona Titan Helm
      { g: PRIM.box(), c: p.plates, p: [0, 1.56, 0], s: [0.72, 0.60, 0.64] },
      { g: PRIM.box(), c: 0x100a14, p: [0, 1.54, 0.28], s: [0.54, 0.22, 0.14] },
      { g: PRIM.cone(4), c: p.trim, p: [-0.34, 1.94, 0.06], r: [0, 0, 0.55], s: [0.16, 0.42, 0.16] },
      { g: PRIM.cone(4), c: p.trim, p: [0.34, 1.94, 0.06], r: [0, 0, -0.55], s: [0.16, 0.42, 0.16] },
      { g: PRIM.cone(4), c: p.lavaSecondary, p: [0, 2.02, 0.08], s: [0.16, 0.34, 0.16] },
    ];
    bodyGroup.add(buildMergedParts(parts, 0.046, true, p.lava, ascended ? 0.20 : 0.10));

    const eyeMat = new THREE.MeshBasicMaterial({ color: p.eyes });
    const eL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.05), eyeMat);
    eL.position.set(-0.15, 1.54, 0.36);
    const eR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.05), eyeMat);
    eR.position.set(0.15, 1.54, 0.36);
    bodyGroup.add(eL, eR);

    ascendedHalo = makeSolarEclipseHalo(p.lava, p.lavaSecondary, 0x180b1c, false, ascended);
    ascendedHalo.position.set(0, 1.72, -0.46);
    bodyGroup.add(ascendedHalo);

    runeOrbGroup = makeOrbitCrystals(ascended ? 4 : 2, 1.02, p.lava, p.lavaSecondary, 1.38);
    bodyGroup.add(runeOrbGroup);
  }

  // ==================== PETALIA · DAMA DE LA FLOR NOCTURNA ====================
  else if (godId === 'petalia') {
    const p = skin.palette;
    const parts = [
      // Layered midnight-violet & magenta petal skirt edged with lunar gold
      { g: PRIM.cyl(8), c: p.gown, p: [0, 0.54, 0], s: [0.62, 0.62, 0.60] },
      { g: PRIM.cyl(8), c: p.gownAccent, p: [0, 0.34, 0], s: [0.68, 0.22, 0.66] },
      { g: PRIM.cyl(8), c: p.trim, p: [0, 0.24, 0], s: [0.70, 0.06, 0.68] },
      // Bodice with golden moon blossom brooch
      { g: PRIM.box(), c: p.gown, p: [0, 0.96, 0], s: [0.58, 0.44, 0.44] },
      { g: PRIM.octa(), c: p.trim, p: [0, 0.98, 0.24], s: [0.18, 0.20, 0.08] },
      // Dainty arms with golden cuffs
      { g: PRIM.box(), c: 0xfbe0d4, p: [-0.40, 0.88, 0.06], s: [0.16, 0.30, 0.16] },
      { g: PRIM.box(), c: p.trim, p: [-0.40, 0.76, 0.06], s: [0.19, 0.08, 0.19] },
      { g: PRIM.box(), c: 0xfbe0d4, p: [0.40, 0.88, 0.06], s: [0.16, 0.30, 0.16] },
      { g: PRIM.box(), c: p.trim, p: [0.40, 0.76, 0.06], s: [0.19, 0.08, 0.19] },
      // Head, twilight hair silhouette & Golden Lunar Blossom Tiara
      { g: PRIM.box(), c: 0xfde4d8, p: [0, 1.46, 0.04], s: [0.58, 0.54, 0.54] },
      { g: PRIM.box(), c: p.hair, p: [0, 1.58, -0.06], s: [0.68, 0.48, 0.56] },
      { g: PRIM.box(), c: p.hair, p: [-0.32, 1.24, -0.10], s: [0.16, 0.46, 0.24] },
      { g: PRIM.box(), c: p.hair, p: [0.32, 1.24, -0.10], s: [0.16, 0.46, 0.24] },
      // Golden moon-blossom crown
      { g: PRIM.box(), c: p.trim, p: [0, 1.82, 0.14], s: [0.58, 0.08, 0.18] },
      { g: PRIM.octa(), c: p.blossom, p: [0, 1.94, 0.16], s: [0.18, 0.18, 0.12] },
      { g: PRIM.cone(4), c: p.trim, p: [-0.22, 1.96, 0.14], r: [0, 0, 0.35], s: [0.10, 0.24, 0.10] },
      { g: PRIM.cone(4), c: p.trim, p: [0.22, 1.96, 0.14], r: [0, 0, -0.35], s: [0.10, 0.24, 0.10] },
    ];
    bodyGroup.add(buildMergedParts(parts, 0.038, true, p.blossom, ascended ? 0.16 : 0.08));

    // Expressive glowing twilight eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe485 });
    const eL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.04), eyeMat);
    eL.position.set(-0.13, 1.44, 0.32);
    const eR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.04), eyeMat);
    eR.position.set(0.13, 1.44, 0.32);
    bodyGroup.add(eL, eR);

    // Articulated Nocturnal Eclipse Butterfly Wings (always active, grander in Ascended!)
    fairyWingL = makeArticulatedWing(-1, p.wings, p.wingsGold, 'moth', ascended);
    fairyWingL.position.set(-0.20, 1.06, -0.26);
    fairyWingR = makeArticulatedWing(1, p.wings, p.wingsGold, 'moth', ascended);
    fairyWingR.position.set(0.20, 1.06, -0.26);
    bodyGroup.add(fairyWingL, fairyWingR);

    ascendedHalo = makeSolarEclipseHalo(p.trim, p.blossom, 0x240c30, false, ascended);
    ascendedHalo.position.set(0, 1.66, -0.38);
    bodyGroup.add(ascendedHalo);

    runeOrbGroup = makeOrbitCrystals(ascended ? 5 : 3, 0.86, p.trim, p.blossom, 1.50);
    bodyGroup.add(runeOrbGroup);
  }

  // Shared Status Paralysis Icon (matches models.js interface)
  const paralysisIcon = new THREE.Group();
  paralysisIcon.position.set(0, 2.55, 0);
  paralysisIcon.visible = false;
  const boltParts = [
    { g: PRIM.box(), c: 0xff66c4, p: [0.06, 0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
    { g: PRIM.box(), c: 0xffe45e, p: [0.0, 0.0, 0], r: [0, 0, 0.36], s: [0.26, 0.13, 0.10] },
    { g: PRIM.box(), c: 0xd07cff, p: [-0.06, -0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
  ];
  const boltMesh = buildMergedParts(boltParts, 0.022, false, 0xff66c4, 0.65);
  boltMesh.userData.noFlash = true;
  paralysisIcon.add(boltMesh);
  root.add(paralysisIcon);

  // Weapon Pivots (exact coordinates matching models.js)
  const weaponPivot = new THREE.Group();
  if (godId === 'petalia') {
    weaponPivot.position.set(0.49, 0.84, 0.16);
  } else {
    weaponPivot.position.set(0.56, 0.74, 0.15);
  }
  bodyGroup.add(weaponPivot);

  const offhandWeaponPivot = new THREE.Group();
  offhandWeaponPivot.position.set(-0.56, 0.74, 0.15);
  offhandWeaponPivot.visible = false;
  bodyGroup.add(offhandWeaponPivot);

  root.userData.skinId = skinId;
  root.userData.ascendedVisual = Boolean(ascended);

  return {
    root,
    bodyGroup,
    weaponPivot,
    offhandWeaponPivot,
    leftLeg,
    rightLeg,
    auraRing,
    shadowBlob,
    ascendedHalo,
    runeOrbGroup,
    runeOrbGroup2,
    dualFuryAura,
    fairyWingL,
    fairyWingR,
    paralysisIcon,
    skinId,
  };
}

/**
 * Builds a bespoke 3D Weapon Skin mesh for Season I Eclipse Weapons.
 * Returns null if `weaponSkinId` is not recognized.
 */
export function createSkinWeaponMesh(weaponSkinId, isEvolved = false) {
  if (!weaponSkinId) return null;
  if (weaponSkinId === 'wskin_aurelius_eclipse_solar') {
    return buildAureliusTwilightWeaponMesh(Boolean(isEvolved));
  }
  if (weaponSkinId === 'wskin_aurelius_eclipse_astral') {
    return buildAureliusCrimsonCoronaBladeMesh(Boolean(isEvolved));
  }
  if (weaponSkinId === 'wskin_aurelius_eclipse_imperial') {
    return buildAureliusImperialRailBladeMesh(Boolean(isEvolved));
  }
  if (weaponSkinId === 'wskin_seleneira_eclipse') {
    return buildSeleneiraBlackMoonCrossbowMesh(Boolean(isEvolved));
  }
  if (weaponSkinId === 'wskin_nyxario_eclipse') {
    return buildNyxarioTwilightDaggerMesh(Boolean(isEvolved));
  }
  if (weaponSkinId === 'wskin_vulkanox_eclipse') {
    return buildVulkanoxCoronaMortarMesh(Boolean(isEvolved));
  }
  if (weaponSkinId === 'wskin_petalia_eclipse') {
    return buildPetaliaEclipseBowMesh(Boolean(isEvolved));
  }

  return null;
}

const _SKIN_PICKUP_BADGE_TEX_CACHE = new Map();

function _getSkinPickupBadgeTexture(godName, accentHex, secondaryHex, bgTop) {
  const key = `${godName}|${accentHex}|${secondaryHex}|${bgTop}`;
  if (_SKIN_PICKUP_BADGE_TEX_CACHE.has(key)) return _SKIN_PICKUP_BADGE_TEX_CACHE.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const r = 24;
    ctx.clearRect(0, 0, 256, 64);
    ctx.beginPath();
    ctx.roundRect(8, 10, 240, 44, r);
    const grad = ctx.createLinearGradient(8, 10, 248, 54);
    grad.addColorStop(0, bgTop || '#241236');
    grad.addColorStop(1, '#0f0a1a');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = accentHex || '#ffd15c';
    ctx.stroke();

    // Inner subtle secondary gleam
    ctx.beginPath();
    ctx.roundRect(13, 15, 230, 34, 19);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = secondaryHex || '#c084fc';
    ctx.globalAlpha = 0.55;
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.font = '800 22px "Oxanium", "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#090710';
    ctx.fillText(`✦ ${godName}`, 129, 34);
    ctx.fillStyle = accentHex || '#ffe38f';
    ctx.fillText(`✦ ${godName}`, 128, 33);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _SKIN_PICKUP_BADGE_TEX_CACHE.set(key, tex);
  return tex;
}

function _getSkinMandalaTextureForPickup(skinId) {
  switch (skinId) {
    case 'aurelius_eclipse_solar':
      return getTwilightFuryAuraTexture();
    case 'aurelius_eclipse_astral':
      return getPorcelainRubyMandalaTexture();
    case 'aurelius_eclipse_imperial':
      return getImperialMandalaTexture();
    case 'seleneira_eclipse':
      return getBlackMoonMandalaTexture();
    case 'nyxario_eclipse':
      return getUmbralCoronaMandalaTexture();
    case 'vulkanox_eclipse':
      return getSolarCoronaMandalaTexture();
    case 'petalia_eclipse':
      return getPetaliaEclipseMandalaTexture();
    default:
      return getRuneRingTexture('#ffd15c');
  }
}

/**
 * Builds a distinctive 3D Skin & God Aura around any ground weapon drop or merchant pedestal
 * whose weapon currently has an equipped Weapon Skin:
 *  - Bespoke Skin Mandala rune ring on the floor (or collar around pedestal top)
 *  - Translucent rising divine energy pillar tinted to the skin palette
 *  - 3 orbiting faceted crystal shards in the skin's primary + secondary VFX colors
 *  - Crisp floating `✦ GODNAME` mini-crest badge so the player immediately knows whose skin it is!
 */
export function createWeaponPickupSkinAura(weaponSkinId, { isPedestal = false } = {}) {
  const ws = weaponSkinId ? WEAPON_SKINS_DATA[weaponSkinId] : null;
  const skin = ws?.skinId ? SKINS_DATA[ws.skinId] : null;
  if (!ws || !skin) return null;

  const auraGroup = new THREE.Group();
  const primaryHex = skin.vfx?.primaryHex ?? 0xffb347;
  const secondaryHex = skin.vfx?.secondaryHex ?? 0xc084fc;
  const accentCss = skin.themeColors?.accent || '#ffd15c';
  const secondaryCss = skin.themeColors?.secondary || '#c084fc';
  const bgTopCss = skin.themeColors?.bgTop || '#241236';
  const godName = (GODS_DATA[skin.godId]?.name || skin.godId || 'GOD').toUpperCase();

  // 1) Bespoke Skin Mandala Ground Ring
  const mandalaSize = isPedestal ? 1.55 : 2.35;
  const mandalaY = isPedestal ? -0.32 : 0.068;
  const mandala = new THREE.Mesh(
    new THREE.PlaneGeometry(mandalaSize, mandalaSize),
    new THREE.MeshBasicMaterial({
      map: _getSkinMandalaTextureForPickup(skin.id),
      transparent: true,
      opacity: isPedestal ? 0.84 : 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  mandala.rotation.x = -Math.PI / 2;
  mandala.position.y = mandalaY;
  auraGroup.add(mandala);

  // 2) Subtle rising tapered light pillar matching skin accent
  const pillarH = isPedestal ? 1.15 : 1.45;
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(isPedestal ? 0.34 : 0.44, isPedestal ? 0.52 : 0.72, pillarH, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: primaryHex,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  pillar.position.y = (isPedestal ? -0.30 : 0.06) + pillarH * 0.5;
  auraGroup.add(pillar);

  // 3) 3 Orbiting faceted skin crystal shards
  const orbitGroup = new THREE.Group();
  orbitGroup.position.y = isPedestal ? 0.08 : 0.78;
  const orbitR = isPedestal ? 0.62 : 0.76;
  const shards = [];
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const shard = new THREE.Mesh(
      PRIM.octa(),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? primaryHex : secondaryHex,
        transparent: true,
        opacity: 0.92,
      })
    );
    shard.scale.set(0.085, 0.16, 0.085);
    shard.position.set(Math.cos(ang) * orbitR, Math.sin(ang * 2) * 0.12, Math.sin(ang) * orbitR);
    orbitGroup.add(shard);
    shards.push(shard);
  }
  auraGroup.add(orbitGroup);

  // 4) Floating crisp God & Skin crest badge sprite (`✦ PETALIA`, `✦ AURELIUS`, etc.)
  const badgeTex = _getSkinPickupBadgeTexture(godName, accentCss, secondaryCss, bgTopCss);
  const badgeMat = new THREE.SpriteMaterial({
    map: badgeTex,
    transparent: true,
    depthTest: false,
  });
  badgeMat.userData = { shared: true };
  const badge = new THREE.Sprite(badgeMat);
  const badgeBaseY = isPedestal ? 0.96 : 1.66;
  badge.position.set(0, badgeBaseY, 0);
  badge.scale.set(isPedestal ? 1.48 : 1.68, isPedestal ? 0.37 : 0.42, 1);
  badge.renderOrder = 11;
  auraGroup.add(badge);

  auraGroup.userData = {
    mandala,
    pillar,
    orbitGroup,
    shards,
    badge,
    badgeBaseY,
    skinId: skin.id,
    weaponSkinId,
    godId: skin.godId,
  };
  return auraGroup;
}

/**
 * Smoothly animates the ground/pedestal weapon skin aura (mandala spin, crystal orbit & gentle badge hover).
 */
export function animateWeaponPickupSkinAura(auraGroup, dt, time, phase = 0) {
  if (!auraGroup?.userData) return;
  const ud = auraGroup.userData;
  if (ud.mandala) {
    ud.mandala.rotation.z += dt * 1.15;
    const sc = 0.96 + Math.sin(time * 3.2 + phase) * 0.06;
    ud.mandala.scale.setScalar(sc);
  }
  if (ud.pillar?.material) {
    ud.pillar.material.opacity = 0.12 + Math.sin(time * 3.8 + phase) * 0.05;
  }
  if (ud.orbitGroup) {
    ud.orbitGroup.rotation.y += dt * 2.2;
    if (ud.shards) {
      for (let i = 0; i < ud.shards.length; i++) {
        ud.shards[i].rotation.y += dt * 3.5;
        ud.shards[i].position.y = Math.sin(time * 4.2 + phase + i * 2.1) * 0.14;
      }
    }
  }
  if (ud.badge) {
    ud.badge.position.y = (ud.badgeBaseY ?? 1.66) + Math.sin(time * 2.9 + phase) * 0.08;
  }
}
