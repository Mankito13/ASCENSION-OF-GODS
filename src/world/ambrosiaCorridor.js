// Secret Tier 4 Dark Obsidian Temple Corridor ("El Santuario de la Ambrosía")
// Triggered only on a rare lucky roll (0.5% Hard T0 -> 1.0% Torment V; 0% Normal) after conquering Tier 4!
// Features a long dark obsidian sanctuary walkway surrounded by infinite starless void,
// towering carved obsidian pillars with rose-gold celestial braziers, ornate stepped dark-crystal pedestal,
// levitating rotating prismatic Ambrosia Fragment, and a Forger-style 3D pickup cinematic!

import * as THREE from 'three';
import { PRIM, mergeParts, ensureOutlineNormals } from '../core/geometry.js';
import { getToonGradientMap, getRuneRingTexture } from '../core/textures.js';
import { clamp, dist2D, damp } from '../core/math.js';

const INK_HEX = 0x0c0814;

function makeOutlineMat(thickness = 0.055, colorHex = INK_HEX) {
  return new THREE.ShaderMaterial({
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
}

function buildDarkParts(parts, outline = 0.052, emissiveHex = 0x000000, emissiveIntensity = 0.0) {
  const geo = mergeParts(parts);
  const mat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    vertexColors: true,
    emissive: emissiveHex,
    emissiveIntensity,
    gradientMap: getToonGradientMap(),
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  if (outline > 0) {
    ensureOutlineNormals(geo);
    const out = new THREE.Mesh(geo, makeOutlineMat(outline, INK_HEX));
    out.userData.isOutline = true;
    mesh.add(out);
  }
  return mesh;
}

export class AmbrosiaCorridorScene {
  constructor() {
    this.group = new THREE.Group();
    this.time = 0;

    // Spawn at south end (+Z), altar pedestal at north end (-Z)
    this.playerSpawn = { x: 0, z: 15.5 };
    this.pedestalPos = { x: 0, z: -13.5 };
    this.halfWidth = 3.6;
    this.minZ = -11.4;
    this.maxZ = 17.0;

    this.braziers = [];
    this.motes = [];
    this.gemGroup = null;
    this.lightBeam = null;
    this.altarRings = [];
    this.pickupRings = [];
    this.flashSphere = null;

    // Cinematic state
    this.gemCollected = false;
    this.cinematic = null;

    this._buildCorridor();
  }

  _buildCorridor() {
    const obsidianDark = 0x120d1d;
    const obsidianMid = 0x1e1530;
    const obsidianEdge = 0x2f204a;
    const roseGold = 0xf472b6;
    const solarGold = 0xf5c451;
    const paleRose = 0xffcde7;

    // 1) Long Dark Obsidian Walkway Slab + Rose-Gold inlaid Runner Carpet
    const floorParts = [
      // Main floating obsidian temple bridge (width 8.8, length 38)
      { g: PRIM.box(), c: obsidianDark, p: [0, -0.45, 1.2], s: [8.8, 0.9, 38.0] },
      // Carved obsidian border curbs along left & right edges
      { g: PRIM.box(), c: obsidianEdge, p: [-4.25, 0.14, 1.2], s: [0.56, 0.28, 37.8] },
      { g: PRIM.box(), c: obsidianEdge, p: [4.25, 0.14, 1.2], s: [0.56, 0.28, 37.8] },
      // Glowing rose-gold inlaid trim lines flanking the central runner
      { g: PRIM.box(), c: solarGold, p: [-1.45, 0.03, 1.8], s: [0.16, 0.05, 31.0] },
      { g: PRIM.box(), c: solarGold, p: [1.45, 0.03, 1.8], s: [0.16, 0.05, 31.0] },
      { g: PRIM.box(), c: obsidianMid, p: [0, 0.02, 1.8], s: [2.72, 0.04, 31.0] },
    ];
    // Transverse etched obsidian chevron stone tiles along the corridor
    for (let z = 15; z >= -10; z -= 3.5) {
      floorParts.push(
        { g: PRIM.box(), c: obsidianMid, p: [0, 0.015, z], s: [7.6, 0.03, 0.42] },
        { g: PRIM.octa(), c: roseGold, p: [0, 0.05, z], s: [0.36, 0.08, 0.36] }
      );
    }
    this.group.add(buildDarkParts(floorParts, 0.06, 0x261238, 0.14));

    // 2) Grand Sanctuary Octagonal Dais at North End
    const daisParts = [
      { g: PRIM.cyl(8, 1.0, 1.08), c: obsidianDark, p: [0, -0.35, -13.5], s: [11.6, 0.9, 11.6] },
      { g: PRIM.cyl(8, 1.0, 1.04), c: obsidianMid, p: [0, 0.16, -13.5], s: [8.4, 0.32, 8.4] },
      { g: PRIM.cyl(8, 1.0, 1.04), c: obsidianEdge, p: [0, 0.42, -13.5], s: [5.4, 0.28, 5.4] },
      { g: PRIM.cyl(8, 1.0, 1.04), c: solarGold, p: [0, 0.58, -13.5], s: [4.6, 0.10, 4.6] },
      // Ornate Dark-Obsidian & Rose-Gold Pedestal Column
      { g: PRIM.cyl(8, 0.92, 1.08), c: obsidianDark, p: [0, 1.25, -13.5], s: [1.55, 1.30, 1.55] },
      { g: PRIM.cyl(8, 1.06, 0.94), c: obsidianEdge, p: [0, 1.96, -13.5], s: [1.85, 0.24, 1.85] },
      { g: PRIM.cyl(8, 1.0, 1.0), c: solarGold, p: [0, 2.12, -13.5], s: [1.62, 0.12, 1.62] },
      // 4 Curved Obsidian-Gold Cradle Claws holding the floating gem
      { g: PRIM.cone(4), c: solarGold, p: [-0.72, 2.38, -13.5], r: [0, 0, -0.38], s: [0.22, 0.62, 0.22] },
      { g: PRIM.cone(4), c: solarGold, p: [0.72, 2.38, -13.5], r: [0, 0, 0.38], s: [0.22, 0.62, 0.22] },
      { g: PRIM.cone(4), c: roseGold, p: [0, 2.38, -14.22], r: [0.38, 0, 0], s: [0.22, 0.62, 0.22] },
      { g: PRIM.cone(4), c: roseGold, p: [0, 2.38, -12.78], r: [-0.38, 0, 0], s: [0.22, 0.62, 0.22] },
      // Monumental Eclipse Archway framing the altar behind it
      { g: PRIM.box(), c: obsidianDark, p: [-3.9, 3.6, -16.8], s: [1.15, 7.2, 1.15] },
      { g: PRIM.box(), c: obsidianDark, p: [3.9, 3.6, -16.8], s: [1.15, 7.2, 1.15] },
      { g: PRIM.box(), c: obsidianMid, p: [0, 7.3, -16.8], s: [9.4, 1.05, 1.35] },
      { g: PRIM.box(), c: solarGold, p: [0, 6.72, -16.25], s: [8.4, 0.22, 0.26] },
      { g: PRIM.torus(14, 0.14), c: solarGold, p: [0, 8.65, -16.8], s: [2.2, 2.2, 1.0] },
      { g: PRIM.octa(), c: roseGold, p: [0, 8.65, -16.8], s: [0.85, 1.15, 0.55] },
    ];
    this.group.add(buildDarkParts(daisParts, 0.056, 0x3a144a, 0.22));

    // 3) Flanking Obsidian Colonade Pillars + Rose-Gold Celestial Braziers (6 pairs along the dark corridor)
    const pillarZ = [13.0, 7.5, 2.0, -3.5, -8.8, -13.5];
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff85c8 });
    const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xffe485 });

    for (let i = 0; i < pillarZ.length; i++) {
      const z = pillarZ[i];
      const xOff = i === pillarZ.length - 1 ? 5.2 : 4.3;
      for (const side of [-1, 1]) {
        const px = side * xOff;
        const pParts = [
          { g: PRIM.box(), c: obsidianDark, p: [0, 0.45, 0], s: [1.35, 0.90, 1.35] },
          { g: PRIM.cyl(8, 0.85, 0.95), c: obsidianMid, p: [0, 2.95, 0], s: [0.92, 4.4, 0.92] },
          { g: PRIM.box(), c: solarGold, p: [0, 5.15, 0], s: [1.28, 0.26, 1.28] },
          { g: PRIM.cone(4), c: obsidianEdge, p: [0, 5.75, 0], s: [0.95, 0.95, 0.95] },
          // Hanging Rose-Gold Brazier Bowl on inner corridor face
          { g: PRIM.cyl(6, 1.0, 0.55), c: obsidianEdge, p: [-side * 0.82, 2.35, 0], s: [0.64, 0.48, 0.64] },
          { g: PRIM.cyl(6, 1.0, 1.0), c: solarGold, p: [-side * 0.82, 2.60, 0], s: [0.70, 0.10, 0.70] },
        ];
        const pMesh = buildDarkParts(pParts, 0.048, 0x28103c, 0.16);
        pMesh.position.set(px, 0, z);
        this.group.add(pMesh);

        // Flickering rose-gold brazier flame
        const flameGroup = new THREE.Group();
        flameGroup.position.set(px - side * 0.82, 2.86, z);
        const outerFlame = new THREE.Mesh(PRIM.cone(5), flameMat);
        outerFlame.scale.set(0.36, 0.76, 0.36);
        const innerFlame = new THREE.Mesh(PRIM.octa(), flameCoreMat);
        innerFlame.scale.set(0.22, 0.46, 0.22);
        innerFlame.position.y = -0.06;
        flameGroup.add(outerFlame, innerFlame);
        this.group.add(flameGroup);
        this.braziers.push({ group: flameGroup, phase: i * 1.1 + (side > 0 ? 0.5 : 0) });
      }
    }

    // 4) Luminous Floor Rune Rings around the Altar
    const ringTex = getRuneRingTexture('#f472b6');
    const ringTexGold = getRuneRingTexture('#f5c451');
    const rOuter = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 7.2),
      new THREE.MeshBasicMaterial({
        map: ringTex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    rOuter.rotation.x = -Math.PI / 2;
    rOuter.position.set(0, 0.66, -13.5);
    const rInner = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4.4),
      new THREE.MeshBasicMaterial({
        map: ringTexGold,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    rInner.rotation.x = -Math.PI / 2;
    rInner.position.set(0, 0.69, -13.5);
    this.group.add(rOuter, rInner);
    this.altarRings.push(rOuter, rInner);

    // 5) Vertical Celestial Light Column bathing the Ambrosia Fragment
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.lightBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.05, 16, 16, 1, true), beamMat);
    this.lightBeam.position.set(0, 8.6, -13.5);
    this.group.add(this.lightBeam);

    // 6) THE AMBROSIA FRAGMENT ✦ (Multi-layered Prismatic Rose-Gold Celestial Crystal!)
    this.gemGroup = new THREE.Group();
    this.gemGroup.position.set(0, 3.05, -13.5);

    const gemParts = [
      // Tall prismatic rose-gold crystal core
      { g: PRIM.octa(), c: roseGold, p: [0, 0, 0], s: [0.58, 1.08, 0.58] },
      // Inner radiant star-white/gold core facets
      { g: PRIM.octa(), c: paleRose, p: [0, 0, 0], r: [0, Math.PI / 4, 0], s: [0.46, 0.84, 0.46] },
      // Orbiting golden crown shards
      { g: PRIM.cone(4), c: solarGold, p: [0, 0.78, 0], s: [0.22, 0.42, 0.22] },
      { g: PRIM.cone(4), c: solarGold, p: [0, -0.78, 0], r: [Math.PI, 0, 0], s: [0.22, 0.42, 0.22] },
    ];
    const gemCore = buildDarkParts(gemParts, 0.032, 0xff5ca8, 0.65);

    const gemHaloA = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.045, 6, 20),
      new THREE.MeshBasicMaterial({
        color: 0xffe485,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
      })
    );
    gemHaloA.rotation.x = Math.PI / 3;

    const gemHaloB = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.032, 6, 20),
      new THREE.MeshBasicMaterial({
        color: 0xff77c8,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
      })
    );
    gemHaloB.rotation.y = Math.PI / 4;
    gemHaloB.rotation.x = -Math.PI / 4;

    this.gemGroup.add(gemCore, gemHaloA, gemHaloB);
    this.gemGroup.userData = { gemCore, gemHaloA, gemHaloB };
    this.group.add(this.gemGroup);

    // 7) Dedicated Dramatic Altar Point Light (warm rose-gold pool in the dark temple!)
    this.altarLight = new THREE.PointLight(0xff79c6, 4.2, 24, 1.3);
    this.altarLight.position.set(0, 4.2, -13.2);
    this.group.add(this.altarLight);

    this.corridorLight = new THREE.PointLight(0xd49bff, 2.2, 28, 1.4);
    this.corridorLight.position.set(0, 5.2, 5.0);
    this.group.add(this.corridorLight);

    // 8) Floating Stardust Ambrosia Motes drifting gently up out of the dark abyss
    const moteGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 34; i++) {
      const mMat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffe485 : i % 2 === 0 ? 0xff77c8 : 0xc084fc,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(moteGeo, mMat);
      const bx = (Math.random() - 0.5) * 14.5;
      const bz = -16 + Math.random() * 34;
      const by = 0.5 + Math.random() * 6.5;
      m.position.set(bx, by, bz);
      this.group.add(m);
      this.motes.push({
        mesh: m,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        speed: 0.45 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 9) Pickup Cinematic Flash Sphere + Swirl Rings (hidden until pickup!)
    this.flashSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xffc8ec,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.flashSphere.visible = false;
    this.group.add(this.flashSphere);

    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.1 + i * 0.45, 0.06, 6, 24),
        new THREE.MeshBasicMaterial({
          color: i === 1 ? 0xffe485 : 0xff6fc4,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ring.rotation.x = Math.PI / 2;
      ring.visible = false;
      this.group.add(ring);
      this.pickupRings.push(ring);
    }
  }

  reset() {
    this.time = 0;
    this.gemCollected = false;
    this.cinematic = null;
    if (this.gemGroup) {
      this.gemGroup.visible = true;
      this.gemGroup.position.set(0, 3.05, -13.5);
      this.gemGroup.scale.setScalar(1);
    }
    if (this.lightBeam) {
      this.lightBeam.visible = true;
      this.lightBeam.material.opacity = 0.16;
    }
    if (this.flashSphere) {
      this.flashSphere.visible = false;
      this.flashSphere.material.opacity = 0;
    }
    for (const r of this.pickupRings) {
      r.visible = false;
      r.material.opacity = 0;
    }
  }

  /**
   * Resolves player collision cleanly against the obsidian corridor edges and the altar pedestal.
   */
  resolveEntityCollision(entity, radius = 0.62) {
    // Wider sanctuary dais near the north altar
    const inDais = entity.z < -8.8;
    const hw = inDais ? 4.6 : this.halfWidth;
    entity.x = clamp(entity.x, -hw + radius, hw - radius);
    entity.z = clamp(entity.z, this.minZ, this.maxZ);

    // Keep player smoothly outside the pedestal base cylinder
    const dx = entity.x - this.pedestalPos.x;
    const dz = entity.z - this.pedestalPos.z;
    const d = Math.hypot(dx, dz);
    const minDist = 1.65 + radius;
    if (d < minDist && d > 0.0001) {
      entity.x = this.pedestalPos.x + (dx / d) * minDist;
      entity.z = this.pedestalPos.z + (dz / d) * minDist;
    }
  }

  hasLineOfSight() {
    return true;
  }

  projectileHitsWall() {
    return false;
  }

  isNearPedestal(player) {
    if (this.gemCollected || this.cinematic) return false;
    return dist2D(player.x, player.z, this.pedestalPos.x, this.pedestalPos.z) <= 4.1;
  }

  /**
   * Starts the Forger-style 3D pickup cinematic:
   * Phase 0 (0.0–0.85s): God walks up to altar front & faces gem; camera zooms in dramatically.
   * Phase 1 (0.85–2.25s): God raises arms/weapon, gem floats down into their hands while rose-gold rings swirl.
   * Phase 2 (2.25–3.45s): Radiant prismatic burst + `+1 ✦ FRAGMENTO DE AMBROSÍA` granted!
   * Phase 3 (3.45–4.15s): Calm celestial afterglow, then invokes `onComplete()`.
   */
  startPickupCinematic(player, { onAward = null, onComplete = null } = {}) {
    if (this.gemCollected || this.cinematic) return false;
    this.cinematic = {
      t: 0,
      duration: 4.15,
      awarded: false,
      startX: player.x,
      startZ: player.z,
      targetX: 0,
      targetZ: -11.05,
      onAward,
      onComplete,
    };
    return true;
  }

  update(dt, player = null, camera = null) {
    this.time += dt;

    // Flicker rose-gold temple braziers
    for (const b of this.braziers) {
      const flick = 1.0 + Math.sin(this.time * 8.2 + b.phase) * 0.14;
      b.group.scale.set(1.0, flick, 1.0);
    }

    // Rotate floor altar rune rings
    if (this.altarRings[0]) this.altarRings[0].rotation.z += dt * 0.42;
    if (this.altarRings[1]) this.altarRings[1].rotation.z -= dt * 0.76;

    // Drift glowing stardust motes upwards
    for (const m of this.motes) {
      const yCycle = ((m.baseY + this.time * m.speed) % 7.5) + 0.3;
      m.mesh.position.set(
        m.baseX + Math.sin(this.time * 1.4 + m.phase) * 0.35,
        yCycle,
        m.baseZ + Math.cos(this.time * 1.1 + m.phase) * 0.25
      );
      m.mesh.rotation.y += dt * 1.8;
    }

    // Idle Ambrosia Fragment levitation & dual-halo rotation
    if (this.gemGroup && this.gemGroup.visible && !this.cinematic) {
      this.gemGroup.position.y = 3.05 + Math.sin(this.time * 2.6) * 0.22;
      const ud = this.gemGroup.userData;
      if (ud.gemCore) ud.gemCore.rotation.y += dt * 1.35;
      if (ud.gemHaloA) {
        ud.gemHaloA.rotation.z += dt * 1.9;
        ud.gemHaloA.rotation.y += dt * 0.9;
      }
      if (ud.gemHaloB) {
        ud.gemHaloB.rotation.z -= dt * 1.4;
        ud.gemHaloB.rotation.x += dt * 0.8;
      }
    }

    // Pulse altar light & column
    if (this.altarLight) {
      this.altarLight.intensity = (this.cinematic ? 6.5 : 4.2) + Math.sin(this.time * 4.2) * 0.55;
    }
    if (this.lightBeam && this.lightBeam.visible && !this.cinematic) {
      this.lightBeam.material.opacity = 0.14 + Math.sin(this.time * 2.8) * 0.04;
    }

    // Update Forger-style 3D Pickup Cinematic if active
    if (this.cinematic && player) {
      const c = this.cinematic;
      c.t += dt;

      if (c.t <= 0.85) {
        // Phase 0: Step smoothly to altar front facing north (-PI/2)
        const p = clamp(c.t / 0.85, 0, 1);
        const ease = 1 - Math.pow(1 - p, 3);
        player.x = c.startX + (c.targetX - c.startX) * ease;
        player.z = c.startZ + (c.targetZ - c.startZ) * ease;
        player.facingAngle = -Math.PI / 2;
        player.aimAngle = -Math.PI / 2;
        player.walkCycle = p < 0.92 ? c.t * 11 : 0;
        player._updateVisuals(dt);
      } else if (c.t <= 2.25) {
        // Phase 1: Reach upward as the Ambrosia Gem descends smoothly into the god's hands!
        const p = clamp((c.t - 0.85) / 1.4, 0, 1);
        const ease = p * p * (3 - 2 * p);
        player.x = c.targetX;
        player.z = c.targetZ;
        player.facingAngle = -Math.PI / 2;
        player.walkCycle = 0;
        player._updateVisuals(dt);
        if (player.model?.bodyGroup) {
          player.model.bodyGroup.position.y = Math.sin(p * Math.PI) * 0.34;
          if (player.model.weaponPivot) {
            player.model.weaponPivot.rotation.x = -0.85 * ease;
          }
        }
        // Gem glides from pedestal (0, 3.05, -13.5) right into the god's outstretched hands (0, 1.85, -11.55)
        if (this.gemGroup) {
          this.gemGroup.position.set(
            0,
            3.05 + (1.85 - 3.05) * ease + Math.sin(p * Math.PI) * 0.55,
            -13.5 + (-11.55 - -13.5) * ease
          );
          this.gemGroup.rotation.y += dt * (4.0 + p * 8.0);
          this.gemGroup.scale.setScalar(1.0 + Math.sin(p * Math.PI) * 0.32);
        }
        // Swirling rose-gold energy rings rise around the god!
        for (let i = 0; i < this.pickupRings.length; i++) {
          const r = this.pickupRings[i];
          r.visible = true;
          r.position.set(player.x, 0.35 + ((p * 2.2 + i * 0.33) % 2.4), player.z);
          r.rotation.z += dt * (4.0 + i * 2.0);
          r.scale.setScalar(0.85 + Math.sin(p * Math.PI) * 0.45);
          r.material.opacity = Math.sin(p * Math.PI) * 0.85;
        }
      } else if (c.t <= 3.45) {
        // Phase 2: Radiant absorption flash + Award +1 Ambrosia Fragment!
        const p = clamp((c.t - 2.25) / 1.2, 0, 1);
        if (!c.awarded) {
          c.awarded = true;
          this.gemCollected = true;
          if (this.gemGroup) this.gemGroup.visible = false;
          if (this.lightBeam) this.lightBeam.visible = false;
          if (typeof c.onAward === 'function') c.onAward();
        }
        player.walkCycle = 0;
        player._updateVisuals(dt);
        if (player.model?.bodyGroup) {
          player.model.bodyGroup.position.y = (1 - p) * 0.25;
        }
        if (this.flashSphere) {
          this.flashSphere.visible = true;
          this.flashSphere.position.set(player.x, 1.4, player.z);
          this.flashSphere.scale.setScalar(0.6 + p * 7.8);
          this.flashSphere.material.opacity = Math.max(0, (1 - p) * 0.78);
        }
        for (const r of this.pickupRings) {
          r.scale.setScalar(1.2 + p * 2.4);
          r.material.opacity = Math.max(0, (1 - p) * 0.7);
        }
      } else {
        // Phase 3: Calm settle then finish
        player.walkCycle = 0;
        player._updateVisuals(dt);
        if (this.flashSphere) this.flashSphere.visible = false;
        for (const r of this.pickupRings) r.visible = false;
        if (c.t >= c.duration) {
          const doneCb = c.onComplete;
          this.cinematic = null;
          if (typeof doneCb === 'function') doneCb();
        }
      }

      // Smooth dramatic camera orbit/zoom during pickup cinematic
      if (camera) {
        const focusPhase = clamp(c.t / 1.4, 0, 1);
        const angleOff = Math.sin(clamp(c.t / 3.4, 0, 1) * Math.PI) * 3.4;
        const desiredCamX = player.x + angleOff;
        const desiredCamY = damp(camera.position.y, 11.2 - focusPhase * 3.8, 4.5, dt);
        const desiredCamZ = damp(camera.position.z, player.z + 9.4 - focusPhase * 2.4, 4.5, dt);
        camera.position.x = damp(camera.position.x, desiredCamX, 4.5, dt);
        camera.position.y = desiredCamY;
        camera.position.z = desiredCamZ;
        camera.lookAt(player.x, 1.65, player.z - 1.1);
      }
    }
  }
}
