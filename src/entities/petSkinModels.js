// Season I ("Eclipse del Olimpo") Bespoke 3D Pet Skin Model Builders & Procedural Animations
// Follows `aog-3d-character-design`:
// - NEVER modifies Classic/Base pet models in `src/entities/models.js`.
// - Every pet skin has sculpted 3D Active Form (Front & Back), custom Lv.5 Awakened Halo,
//   bespoke 3D Rest Form (`Caparazón Sellado` / `Siesta Tricéfala`), and smooth live animations.

import * as THREE from 'three';
import {
  getToonGradientMap,
  getPetEclipseFloorMandalaTexture,
  getCerberitoFlameTailTexture,
} from '../core/textures.js';
import { PRIM, mergeParts, ensureOutlineNormals } from '../core/geometry.js';

const INK_HEX = 0x1b2633;

function makeToonMat(colorHex, emissiveHex = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshToonMaterial({
    color: colorHex,
    gradientMap: getToonGradientMap(),
    emissive: emissiveHex,
    emissiveIntensity,
  });
}

function addOutline(mesh, thickness = 0.026, outlineColor = INK_HEX) {
  if (!mesh || !mesh.geometry) return mesh;
  ensureOutlineNormals(mesh.geometry);
  const oMat = new THREE.MeshBasicMaterial({
    color: outlineColor,
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(mesh.geometry, oMat);
  outline.scale.setScalar(1 + thickness);
  outline.userData.isOutline = true;
  mesh.add(outline);
  return mesh;
}

function buildMergedParts(
  parts,
  outlineThickness = 0.032,
  emissiveHex = 0x000000,
  emissiveIntensity = 0,
  outlineColor = INK_HEX
) {
  const geo = mergeParts(parts);
  const mat = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: getToonGradientMap(),
    emissive: emissiveHex,
    emissiveIntensity,
  });
  const mesh = new THREE.Mesh(geo, mat);
  if (outlineThickness > 0) {
    ensureOutlineNormals(geo);
    const out = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: outlineColor, side: THREE.BackSide })
    );
    out.scale.setScalar(1 + outlineThickness);
    out.userData.isOutline = true;
    mesh.add(out);
  }
  return mesh;
}

function buildEmissiveParts(parts) {
  const geo = mergeParts(parts);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.noFlash = true;
  return mesh;
}

function makeFacetedGem(radius, colorHex, coreHex, outline = 0.055, scaleVec = [1, 1.35, 1]) {
  const g = new THREE.Group();
  const outer = addOutline(
    new THREE.Mesh(PRIM.octa(), makeToonMat(colorHex, colorHex, 0.48)),
    outline,
    INK_HEX
  );
  outer.scale.set(radius * scaleVec[0], radius * scaleVec[1], radius * scaleVec[2]);
  const inner = new THREE.Mesh(
    PRIM.octa(),
    new THREE.MeshBasicMaterial({ color: coreHex, transparent: true, opacity: 0.92 })
  );
  inner.scale.set(
    radius * scaleVec[0] * 0.58,
    radius * scaleVec[1] * 0.58,
    radius * scaleVec[2] * 0.58
  );
  inner.userData.noFlash = true;
  g.add(outer, inner);
  return g;
}

function makeSleepZzzGroup(colorHex = '#f5c451', secondaryHex = '#e879f9') {
  const g = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 44px "Segoe UI", system-ui, sans-serif';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#1b2633';
  ctx.strokeText('Z', 44, 84);
  ctx.fillStyle = colorHex;
  ctx.fillText('Z', 44, 84);
  ctx.font = '900 32px "Segoe UI", system-ui, sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeText('z', 84, 46);
  ctx.fillStyle = secondaryHex;
  ctx.fillText('z', 84, 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  sprite.scale.set(0.46, 0.46, 1);
  sprite.userData.noFlash = true;
  g.add(sprite);
  return g;
}

function createPetHpBar(yPos) {
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.13),
    new THREE.MeshBasicMaterial({ color: 0x0c131d, side: THREE.DoubleSide })
  );
  hpBg.position.set(0, yPos, 0);
  hpBg.visible = false;

  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 0.08),
    new THREE.MeshBasicMaterial({ color: 0x52f29b, side: THREE.DoubleSide })
  );
  hpFill.position.set(0, 0, 0.01);
  hpBg.add(hpFill);
  return { hpBg, hpFill };
}

function createGroundMandala(style, size = 1.65, opacity = 0.62) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      map: getPetEclipseFloorMandalaTexture(style),
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.05;
  mesh.userData.noFlash = true;
  return mesh;
}

// =================================================================================================
// 1. QUELONIO Q1 — "FORTALEZA DEL ECLIPSE SOLAR" (Battle Pass T1 Free Lv. 11)
//    Exact 1-to-1 fidelity to `chelonio_prop_q1`:
//    - Faceted slate-blue chibi tortoise with luminous glowing golden almond eyes & miniature 3-point crown
//    - Stepped royal-obsidian carapace framed in clean flush molten-gold hex bands + rear solar sigil
//    - Twin flush-mounted lateral golden astrolabe medallions spinning purely in-plane on both flanks
//    - 3 radiant faceted amethyst-amber dorsal crystal spires seated in golden hexagonal bezels + solar ring
//    - Lv.5 Awakened Black Sun Corona halo hovering cleanly above the rear crystal spire
//    - Sealed Obsidian-Gold Fortress Dome Rest Form with recessed limb pocket & orbiting molten-gold ribbon
// =================================================================================================
function buildChelonioEclipseSolarModel(level = 1, treeAwakened = false) {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 16),
    new THREE.MeshBasicMaterial({ color: 0x0c131d, transparent: true, opacity: 0.36, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const activeGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();

  // Lifted obsidian tones so faceted scute plates stay crisp & architectural even on dark backdrops
  const obsidian = 0x3b334f;
  const obsidianMid = 0x4b4163;
  const obsidianDeep = 0x262038;
  const gold = 0xf5c451;
  const goldBright = 0xffe696;
  const goldDeep = 0xc98b26;
  const slate = 0x62738c;
  const slateDark = 0x48566e;
  const slateChin = 0x8293ad;
  const socket = 0x161d2b;
  const violet = 0xc084fc;
  const amber = 0xffaa2b;

  const coreParts = [
    // Heavy sculpted golden lower carapace rim skirt + dark obsidian plastron belly
    { g: PRIM.cyl(8, 0.49, 0.54), c: gold, p: [0, 0.215, -0.02], s: [1.10, 0.115, 1.22] },
    { g: PRIM.cyl(8, 0.46, 0.50), c: obsidianDeep, p: [0, 0.155, -0.02], s: [1.04, 0.065, 1.14] },
    // Clean multi-tiered faceted obsidian octagonal dome carapace (ZERO stray sticking-out rods!)
    { g: PRIM.cyl(8, 0.40, 0.49), c: obsidian, p: [0, 0.355, -0.02], s: [1.06, 0.26, 1.18] },
    { g: PRIM.cyl(8, 0.28, 0.39), c: obsidianMid, p: [0, 0.525, -0.02], s: [1.02, 0.16, 1.10] },
    { g: PRIM.cyl(8, 0.17, 0.27), c: obsidian, p: [0, 0.615, -0.02], s: [1.00, 0.06, 1.06] },
    // Flush golden hexagonal seam rings hugging each carapace tier cleanly
    { g: PRIM.torus(8, 0.036), c: gold, p: [0, 0.275, -0.02], r: [Math.PI / 2, 0, Math.PI / 8], s: [0.515, 0.565, 0.40] },
    { g: PRIM.torus(8, 0.042), c: goldBright, p: [0, 0.475, -0.02], r: [Math.PI / 2, 0, Math.PI / 8], s: [0.415, 0.455, 0.38] },
    { g: PRIM.torus(8, 0.046), c: goldBright, p: [0, 0.605, -0.02], r: [Math.PI / 2, 0, Math.PI / 8], s: [0.295, 0.320, 0.34] },
    // Golden hexagonal bezels seating the 3 dorsal amethyst crystal spires cleanly into the dome
    { g: PRIM.cyl(6, 0.155, 0.185), c: gold, p: [0, 0.645, -0.02], s: [1.0, 0.075, 1.0] },
    { g: PRIM.cyl(6, 0.095, 0.115), c: gold, p: [0, 0.565, 0.215], r: [0.34, 0, 0], s: [1.0, 0.065, 1.0] },
    { g: PRIM.cyl(6, 0.095, 0.115), c: gold, p: [0, 0.555, -0.255], r: [-0.34, 0, 0], s: [1.0, 0.065, 1.0] },
    // Sculpted slate-blue turtle neck & expressive faceted chibi head
    { g: PRIM.cyl(7, 0.135, 0.165), c: slate, p: [0, 0.295, 0.455], r: [Math.PI / 2 - 0.18, 0, 0], s: [1, 0.26, 1] },
    { g: PRIM.ico1(), c: slate, p: [0, 0.395, 0.645], s: [0.375, 0.315, 0.405] },
    { g: PRIM.ico1(), c: slateChin, p: [0, 0.315, 0.705], s: [0.275, 0.135, 0.25] },
    // Subtle eye socket shadow frames
    { g: PRIM.ico1(), c: socket, p: [-0.125, 0.415, 0.775], r: [0, -0.48, 0], s: [0.092, 0.088, 0.036] },
    { g: PRIM.ico1(), c: socket, p: [0.125, 0.415, 0.775], r: [0, 0.48, 0], s: [0.092, 0.088, 0.036] },
    // 4 sturdy slate legs clad in sculpted obsidian & molten-gold greaves + golden claws
    { g: PRIM.cyl(6, 0.115, 0.135), c: slate, p: [-0.36, 0.135, 0.31], s: [1, 0.25, 1] },
    { g: PRIM.cyl(6, 0.115, 0.135), c: slate, p: [0.36, 0.135, 0.31], s: [1, 0.25, 1] },
    { g: PRIM.cyl(6, 0.115, 0.135), c: slateDark, p: [-0.36, 0.135, -0.33], s: [1, 0.25, 1] },
    { g: PRIM.cyl(6, 0.115, 0.135), c: slateDark, p: [0.36, 0.135, -0.33], s: [1, 0.25, 1] },
    // Obsidian-and-gold armored bracers on front & rear legs
    { g: PRIM.cyl(6, 0.145, 0.155), c: obsidian, p: [-0.36, 0.14, 0.31], s: [1, 0.135, 1] },
    { g: PRIM.cyl(6, 0.145, 0.155), c: obsidian, p: [0.36, 0.14, 0.31], s: [1, 0.135, 1] },
    { g: PRIM.cyl(6, 0.154, 0.154), c: gold, p: [-0.36, 0.202, 0.31], s: [1, 0.038, 1] },
    { g: PRIM.cyl(6, 0.154, 0.154), c: gold, p: [0.36, 0.202, 0.31], s: [1, 0.038, 1] },
    { g: PRIM.cyl(6, 0.158, 0.158), c: gold, p: [-0.36, 0.084, 0.31], s: [1, 0.035, 1] },
    { g: PRIM.cyl(6, 0.158, 0.158), c: gold, p: [0.36, 0.084, 0.31], s: [1, 0.035, 1] },
    { g: PRIM.cyl(6, 0.142, 0.148), c: obsidian, p: [-0.36, 0.13, -0.33], s: [1, 0.11, 1] },
    { g: PRIM.cyl(6, 0.142, 0.148), c: obsidian, p: [0.36, 0.13, -0.33], s: [1, 0.11, 1] },
    { g: PRIM.cyl(6, 0.148, 0.152), c: gold, p: [-0.36, 0.18, -0.33], s: [1, 0.036, 1] },
    { g: PRIM.cyl(6, 0.148, 0.152), c: gold, p: [0.36, 0.18, -0.33], s: [1, 0.036, 1] },
    // Crisp golden claws
    { g: PRIM.cone(4), c: goldBright, p: [-0.41, 0.04, 0.425], r: [Math.PI / 2, 0, 0], s: [0.044, 0.09, 0.044] },
    { g: PRIM.cone(4), c: goldBright, p: [-0.31, 0.04, 0.435], r: [Math.PI / 2, 0, 0], s: [0.044, 0.09, 0.044] },
    { g: PRIM.cone(4), c: goldBright, p: [0.31, 0.04, 0.435], r: [Math.PI / 2, 0, 0], s: [0.044, 0.09, 0.044] },
    { g: PRIM.cone(4), c: goldBright, p: [0.41, 0.04, 0.425], r: [Math.PI / 2, 0, 0], s: [0.044, 0.09, 0.044] },
  ];
  bodyGroup.add(buildMergedParts(coreParts, 0.030));

  // Fine gold filigree pass (ultra-thin outline so crown, brow crest & rear solar emblem read crisp!)
  const fineGoldParts = [
    // Golden forehead diamond crest + sleek 3-point royal miniature crown seated cleanly on head
    { g: PRIM.octa(), c: goldBright, p: [0, 0.47, 0.795], r: [0.24, 0, 0], s: [0.068, 0.082, 0.042] },
    { g: PRIM.cyl(6, 0.118, 0.105), c: gold, p: [0, 0.545, 0.625], s: [1.0, 0.055, 1.0] },
    { g: PRIM.cone(4), c: goldBright, p: [0, 0.618, 0.68], s: [0.042, 0.105, 0.042] },
    { g: PRIM.cone(4), c: gold, p: [-0.082, 0.598, 0.595], r: [0, 0, 0.24], s: [0.036, 0.09, 0.036] },
    { g: PRIM.cone(4), c: gold, p: [0.082, 0.598, 0.595], r: [0, 0, -0.24], s: [0.036, 0.09, 0.036] },
    { g: PRIM.octa(), c: violet, p: [0, 0.562, 0.715], s: [0.042, 0.056, 0.032] },
    // Rear embossed golden Sun-Eclipse emblem flush on the back carapace slope (matches Q1 rear 3/4!)
    { g: PRIM.torus(12, 0.115), c: goldBright, p: [0, 0.375, -0.528], r: [0.32, 0, 0], s: [0.135, 0.135, 0.075] },
    { g: PRIM.cyl(10, 0.10, 0.10), c: obsidianDeep, p: [0, 0.375, -0.522], r: [Math.PI / 2 + 0.32, 0, 0], s: [1.0, 0.025, 1.0] },
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = Math.cos(a) * 0.155;
    const ry = Math.sin(a) * 0.155;
    fineGoldParts.push({
      g: PRIM.cone(4),
      c: goldBright,
      p: [rx, 0.375 + ry * Math.cos(0.32), -0.528 + ry * Math.sin(0.32)],
      r: [0.32, 0, a - Math.PI / 2],
      s: [0.026, 0.055, 0.020],
    });
  }
  bodyGroup.add(buildMergedParts(fineGoldParts, 0.014, goldDeep, 0.16));

  // Un-shaded LUMINOUS GOLDEN ALMOND EYES sitting cleanly proud of the eye sockets!
  const eyeGlowParts = [
    { g: PRIM.ico1(), c: 0xffd84d, p: [-0.133, 0.418, 0.798], r: [0, -0.48, 0.10], s: [0.072, 0.058, 0.026] },
    { g: PRIM.ico1(), c: 0xffd84d, p: [0.133, 0.418, 0.798], r: [0, 0.48, -0.10], s: [0.072, 0.058, 0.026] },
    { g: PRIM.ico1(), c: 0xfff8cc, p: [-0.129, 0.427, 0.812], r: [0, -0.48, 0.10], s: [0.036, 0.028, 0.016] },
    { g: PRIM.ico1(), c: 0xfff8cc, p: [0.129, 0.427, 0.812], r: [0, 0.48, -0.10], s: [0.036, 0.028, 0.016] },
  ];
  bodyGroup.add(buildEmissiveParts(eyeGlowParts));

  // Twin Flush-Mounted Lateral Golden Astrolabe Medallions!
  // Stationary outer `mount` hugs carapace slope; ONLY child `wheel` rotates around local `z`!
  const buildAstrolabeMount = (side) => {
    const mount = new THREE.Group();
    mount.position.set(side * 0.435, 0.395, -0.02);
    mount.rotation.order = 'YXZ';
    mount.rotation.y = side * (Math.PI / 2);
    mount.rotation.x = -0.38; // flat against carapace side slope!

    // Recessed obsidian backing disc seated tightly into the flank
    const backPlate = new THREE.Mesh(
      PRIM.cyl(12, 0.175, 0.185),
      makeToonMat(obsidianDeep)
    );
    backPlate.rotation.x = Math.PI / 2;
    backPlate.scale.set(1, 0.03, 1);
    backPlate.position.z = -0.01;
    mount.add(backPlate);

    const wheel = new THREE.Group();
    const parts = [
      { g: PRIM.torus(16, 0.095), c: gold, p: [0, 0, 0.008], s: [0.185, 0.185, 0.10] },
      { g: PRIM.torus(12, 0.090), c: goldBright, p: [0, 0, 0.014], s: [0.102, 0.102, 0.09] },
      { g: PRIM.cyl(8, 0.048, 0.048), c: gold, p: [0, 0, 0.018], r: [Math.PI / 2, 0, 0], s: [1, 0.032, 1] },
      { g: PRIM.octa(), c: amber, p: [0, 0, 0.034], s: [0.034, 0.034, 0.024] },
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      // Sleek internal spokes contained strictly within outer ring
      parts.push({
        g: PRIM.box(),
        c: gold,
        p: [Math.cos(a) * 0.092, Math.sin(a) * 0.092, 0.010],
        r: [0, 0, a],
        s: [0.16, 0.020, 0.020],
      });
      // Compact flush perimeter gear teeth touching the outer ring cleanly
      parts.push({
        g: PRIM.box(),
        c: goldBright,
        p: [Math.cos(a) * 0.205, Math.sin(a) * 0.205, 0.006],
        r: [0, 0, a],
        s: [0.036, 0.036, 0.024],
      });
    }
    wheel.add(buildMergedParts(parts, 0.016, goldDeep, 0.18));
    mount.add(wheel);
    return { mount, wheel };
  };
  const astroL = buildAstrolabeMount(-1);
  const astroR = buildAstrolabeMount(1);
  bodyGroup.add(astroL.mount, astroR.mount);

  // 3 Radiant Faceted Amethyst-Amber Dorsal Crystal Spires seated cleanly in their gold bezels!
  const crystalGroup = new THREE.Group();
  const centerSpire = makeFacetedGem(0.21, violet, 0xffe49e, 0.048, [0.88, 2.02, 0.88]);
  centerSpire.position.set(0, 0.85, -0.02);
  const frontSpire = makeFacetedGem(0.125, violet, amber, 0.048, [0.88, 1.72, 0.88]);
  frontSpire.position.set(0, 0.69, 0.235);
  frontSpire.rotation.x = 0.34;
  const backSpire = makeFacetedGem(0.125, violet, amber, 0.048, [0.88, 1.72, 0.88]);
  backSpire.position.set(0, 0.68, -0.275);
  backSpire.rotation.x = -0.34;
  crystalGroup.add(centerSpire, frontSpire, backSpire);
  bodyGroup.add(crystalGroup);

  // Floating Horizontal Molten-Gold Solar Eclipse Ring orbiting the central crystal spire!
  const solarRingPivot = new THREE.Group();
  solarRingPivot.position.set(0, 0.92, -0.02);
  const ringMesh = addOutline(
    new THREE.Mesh(
      new THREE.TorusGeometry(0.31, 0.028, 8, 24),
      makeToonMat(goldBright, amber, 0.38)
    ),
    0.032,
    INK_HEX
  );
  ringMesh.rotation.x = Math.PI / 2;
  solarRingPivot.add(ringMesh);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const pip = new THREE.Mesh(
      PRIM.octa(),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffe696 : 0xe9d5ff })
    );
    pip.position.set(Math.cos(a) * 0.37, 0.02, Math.sin(a) * 0.37);
    pip.scale.set(0.034, 0.034, 0.034);
    pip.userData.noFlash = true;
    solarRingPivot.add(pip);
  }
  bodyGroup.add(solarRingPivot);

  // Crystal-tipped armored tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.18, -0.56);
  const tailBase = buildMergedParts(
    [{ g: PRIM.cone(5), c: slate, p: [0, 0.02, -0.09], r: [-Math.PI / 2 + 0.15, 0, 0], s: [0.095, 0.22, 0.095] }],
    0.028
  );
  const tailCrystal = makeFacetedGem(0.095, violet, amber, 0.052, [0.88, 1.48, 0.88]);
  tailCrystal.position.set(0, 0.05, -0.22);
  tailCrystal.rotation.x = -Math.PI / 2 + 0.18;
  tailPivot.add(tailBase, tailCrystal);
  bodyGroup.add(tailPivot);

  // Lv. 5 Tree Awakened Floating Black Sun Corona Halo! (matches Q1 Rear 3/4 view)
  let treeHalo = null;
  if (treeAwakened) {
    treeHalo = new THREE.Group();
    treeHalo.position.set(0.0, 1.24, -0.28);
    treeHalo.userData.fixedSpireBackHalo = true;

    const sunDisk = addOutline(
      new THREE.Mesh(PRIM.cyl(14, 0.155, 0.155), makeToonMat(0x160e26, 0x3b1763, 0.18)),
      0.035,
      INK_HEX
    );
    sunDisk.rotation.x = Math.PI / 2;
    sunDisk.scale.set(1, 0.06, 1);

    const coronaRing = addOutline(
      new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.030, 8, 22), makeToonMat(goldBright, amber, 0.48)),
      0.035,
      INK_HEX
    );

    const raySpinner = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const ray = addOutline(
        new THREE.Mesh(PRIM.cone(4), makeToonMat(i % 2 === 0 ? goldBright : amber, amber, 0.38)),
        0.032,
        INK_HEX
      );
      const rLen = i % 2 === 0 ? 0.125 : 0.09;
      ray.scale.set(0.038, rLen, 0.025);
      ray.position.set(Math.cos(a) * (0.205 + rLen * 0.48), Math.sin(a) * (0.205 + rLen * 0.48), 0);
      ray.rotation.z = a - Math.PI / 2;
      raySpinner.add(ray);
    }
    treeHalo.userData.innerSpinRing = raySpinner;
    treeHalo.add(sunDisk, coronaRing, raySpinner);
    bodyGroup.add(treeHalo);
  }

  activeGroup.add(bodyGroup);
  root.add(activeGroup);

  // REST FORM ("Caparazón Sellado" — Pure Obsidian-Gold Domed Fortress Shell + Orbiting Molten-Gold Ribbon!)
  // ZERO stray boxes & ZERO brown emissive wash!
  const restGroup = new THREE.Group();
  const restParts = [
    // Heavy golden lower lip & tucked obsidian-slate armored belly arch
    { g: PRIM.cyl(8, 0.54, 0.58), c: gold, p: [0, 0.10, 0], s: [1.08, 0.125, 1.18] },
    { g: PRIM.cyl(8, 0.48, 0.52), c: obsidianDeep, p: [0, 0.04, 0], s: [1.04, 0.055, 1.12] },
    // Recessed slate tucked-head pocket visible cleanly at the front arch (matches Q1 Rest view!)
    { g: PRIM.ico1(), c: slateDark, p: [0, 0.13, 0.44], s: [0.30, 0.145, 0.16] },
    // Clean stepped faceted obsidian dome carapace
    { g: PRIM.cyl(8, 0.42, 0.53), c: obsidian, p: [0, 0.265, 0], s: [1.06, 0.25, 1.16] },
    { g: PRIM.cyl(8, 0.28, 0.41), c: obsidianMid, p: [0, 0.445, 0], s: [1.02, 0.16, 1.10] },
    { g: PRIM.cyl(8, 0.17, 0.27), c: obsidian, p: [0, 0.535, 0], s: [1.0, 0.06, 1.05] },
    // Crisp flush golden horizontal hex-seam bands hugging the dome contour
    { g: PRIM.torus(8, 0.036), c: gold, p: [0, 0.195, 0], r: [Math.PI / 2, 0, Math.PI / 8], s: [0.545, 0.595, 0.42] },
    { g: PRIM.torus(8, 0.040), c: goldBright, p: [0, 0.385, 0], r: [Math.PI / 2, 0, Math.PI / 8], s: [0.44, 0.48, 0.40] },
    { g: PRIM.torus(8, 0.044), c: goldBright, p: [0, 0.525, 0], r: [Math.PI / 2, 0, Math.PI / 8], s: [0.30, 0.325, 0.36] },
    // Central golden bezel collar on crown
    { g: PRIM.cyl(6, 0.13, 0.15), c: gold, p: [0, 0.565, 0], s: [1.0, 0.06, 1.0] },
  ];
  restGroup.add(buildMergedParts(restParts, 0.034));

  const restGem = makeFacetedGem(0.145, violet, 0xffe49e, 0.048, [0.92, 1.58, 0.92]);
  restGem.position.set(0, 0.69, 0);
  restGroup.add(restGem);

  // Glowing golden orbital eclipse ribbons sweeping smoothly around the sealed shell!
  const restOrbitGroup = new THREE.Group();
  restOrbitGroup.position.set(0, 0.36, 0);
  const arcMat = new THREE.MeshBasicMaterial({ color: 0xffe07d, transparent: true, opacity: 0.94 });
  const arc1 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.025, 6, 26, Math.PI * 0.92), arcMat);
  arc1.rotation.set(Math.PI / 2 + 0.18, 0, 0);
  const arc2 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.025, 6, 26, Math.PI * 0.92), arcMat);
  arc2.rotation.set(Math.PI / 2 - 0.18, 0, Math.PI);
  arc1.userData.noFlash = true;
  arc2.userData.noFlash = true;
  restOrbitGroup.add(arc1, arc2);
  restGroup.add(restOrbitGroup);

  const restRing = createGroundMandala('chelonio_eclipse_solar', 1.78, 0.64);
  restGroup.add(restRing);
  restGroup.userData.restRing = restRing;
  restGroup.userData.restOrbitGroup = restOrbitGroup;
  restGroup.visible = false;
  root.add(restGroup);

  const { hpBg, hpFill } = createPetHpBar(1.56);
  root.add(hpBg);

  return {
    root,
    activeGroup,
    bodyGroup,
    restGroup,
    wingL: null,
    wingR: null,
    tailPivot,
    antennaL: null,
    antennaR: null,
    legSetA: null,
    legSetB: null,
    crownMesh: null,
    treeHalo,
    shieldAura: null,
    hpBg,
    hpFill,
    shadow,
    skinId: 'pet_chelonio_eclipse_solar',
    skinExtras: {
      solarRingPivot,
      astrolabeL: astroL.wheel,
      astrolabeR: astroR.wheel,
      crystalGroup,
      restOrbitGroup,
    },
  };
}

// =================================================================================================
// 2. CERBERITO C1 — "CACHORRO DEL ECLIPSE CREPUSCULAR" (Battle Pass T1 Free Lv. 27)
//    Exact 1-to-1 fidelity to `cerberito_prop_c1`:
//    - Rich smoky-plum / charcoal-lavender 3-headed puppy with expressive luminous violet-amber eyes
//    - Layered spiky royal-violet mane ruff + bold golden collar with Black Sun chest medallion
//    - Sculpted molten-gold dorsal saddle + spiked gold wrist cuffs + blazing crystal-flame tail
//    - Lv.5 Awakened horizontal Black Sun halo with golden orbital ring & twinkling diamond stars
//    - Plush rounded violet-velvet oval cushion with golden braided rim & 3 BIG cozy sleeping pups!
// =================================================================================================
function buildCerberitoEclipseTwilightModel(level = 1, treeAwakened = false) {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 16),
    new THREE.MeshBasicMaterial({ color: 0x0c131d, transparent: true, opacity: 0.35, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const activeGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();

  // Lifted smoky-plum & royal-violet palette for crisp 3D cel-shaded depth on every backdrop!
  const fur = 0x574c70;
  const furDark = 0x3e3554;
  const furSnout = 0x776a96;
  const earInner = 0xa36f99;
  const mane = 0x7054d6;
  const maneLight = 0x977af7;
  const gold = 0xf5c451;
  const goldBright = 0xffe696;
  const goldDeep = 0xc98b26;
  const eyeAmber = 0xffd15c;
  const eyeMagenta = 0xf085ff;
  const nose = 0x1b152b;
  const fang = 0xfffaf0;

  const eyeGlowParts = [];

  const addTwilightHead = (ox, oy, oz, ry, rz = 0, sc = 1.0) => {
    const sr = Math.sin(ry);
    const cr = Math.cos(ry);
    const pt = (fwd, side, up) => [ox + sr * fwd + cr * side, oy + up, oz + cr * fwd - sr * side];

    // Push luminous magenta-to-amber glowing eye lenses onto the un-shaded emissive pass!
    eyeGlowParts.push(
      { g: PRIM.ico1(), c: eyeMagenta, p: pt(0.140 * sc, -0.072 * sc, 0.036 * sc), r: [0, ry - 0.34, rz], s: [0.060 * sc, 0.066 * sc, 0.025 * sc] },
      { g: PRIM.ico1(), c: eyeMagenta, p: pt(0.140 * sc, 0.072 * sc, 0.036 * sc), r: [0, ry + 0.34, rz], s: [0.060 * sc, 0.066 * sc, 0.025 * sc] },
      { g: PRIM.ico1(), c: eyeAmber, p: pt(0.149 * sc, -0.072 * sc, 0.033 * sc), r: [0, ry - 0.34, rz], s: [0.042 * sc, 0.046 * sc, 0.018 * sc] },
      { g: PRIM.ico1(), c: eyeAmber, p: pt(0.149 * sc, 0.072 * sc, 0.033 * sc), r: [0, ry + 0.34, rz], s: [0.042 * sc, 0.046 * sc, 0.018 * sc] },
      { g: PRIM.ico1(), c: 0xffffff, p: pt(0.156 * sc, -0.060 * sc, 0.052 * sc), r: [0, ry - 0.34, rz], s: [0.023 * sc, 0.024 * sc, 0.014 * sc] },
      { g: PRIM.ico1(), c: 0xffffff, p: pt(0.156 * sc, 0.082 * sc, 0.052 * sc), r: [0, ry + 0.34, rz], s: [0.023 * sc, 0.024 * sc, 0.014 * sc] }
    );

    return [
      // Rounded smoky-plum chibi puppy head + fluffy cheek tufts
      { g: PRIM.ico1(), c: fur, p: [ox, oy, oz], r: [0, ry, rz], s: [0.32 * sc, 0.29 * sc, 0.315 * sc] },
      { g: PRIM.ico1(), c: furSnout, p: pt(0.128 * sc, 0, -0.035 * sc), r: [0, ry, rz], s: [0.19 * sc, 0.13 * sc, 0.16 * sc] },
      // Layered spiky violet nape mane behind each head (exact match to C1 rear 3/4!)
      { g: PRIM.cone(5), c: mane, p: pt(-0.12 * sc, 0, -0.05 * sc), r: [-0.88, ry, 0], s: [0.15 * sc, 0.23 * sc, 0.13 * sc] },
      { g: PRIM.cone(5), c: maneLight, p: pt(-0.10 * sc, -0.07 * sc, -0.06 * sc), r: [-0.80, ry, 0.32], s: [0.10 * sc, 0.18 * sc, 0.10 * sc] },
      { g: PRIM.cone(5), c: maneLight, p: pt(-0.10 * sc, 0.07 * sc, -0.06 * sc), r: [-0.80, ry, -0.32], s: [0.10 * sc, 0.18 * sc, 0.10 * sc] },
      { g: PRIM.ico1(), c: nose, p: pt(0.20 * sc, 0, -0.008 * sc), r: [0, ry, rz], s: [0.068 * sc, 0.05 * sc, 0.05 * sc] },
      // Playful little fangs
      { g: PRIM.cone(4), c: fang, p: pt(0.16 * sc, -0.040 * sc, -0.082 * sc), r: [Math.PI, ry, 0], s: [0.026 * sc, 0.048 * sc, 0.026 * sc] },
      { g: PRIM.cone(4), c: fang, p: pt(0.16 * sc, 0.040 * sc, -0.082 * sc), r: [Math.PI, ry, 0], s: [0.026 * sc, 0.048 * sc, 0.026 * sc] },
      // Crisp dark eye socket rim
      { g: PRIM.ico1(), c: nose, p: pt(0.128 * sc, -0.071 * sc, 0.036 * sc), r: [0, ry - 0.34, rz], s: [0.078 * sc, 0.086 * sc, 0.038 * sc] },
      { g: PRIM.ico1(), c: nose, p: pt(0.128 * sc, 0.071 * sc, 0.036 * sc), r: [0, ry + 0.34, rz], s: [0.078 * sc, 0.086 * sc, 0.038 * sc] },
      // Perky pointed wolf-pup ears with soft mauve-violet inner ears
      { g: PRIM.cone(4), c: fur, p: pt(-0.01 * sc, -0.10 * sc, 0.18 * sc), r: [0, ry, rz + 0.24], s: [0.088 * sc, 0.195 * sc, 0.088 * sc] },
      { g: PRIM.cone(4), c: fur, p: pt(-0.01 * sc, 0.10 * sc, 0.18 * sc), r: [0, ry, rz - 0.24], s: [0.088 * sc, 0.195 * sc, 0.088 * sc] },
      { g: PRIM.cone(4), c: earInner, p: pt(0.020 * sc, -0.097 * sc, 0.165 * sc), r: [0, ry, rz + 0.24], s: [0.048 * sc, 0.125 * sc, 0.048 * sc] },
      { g: PRIM.cone(4), c: earInner, p: pt(0.020 * sc, 0.097 * sc, 0.165 * sc), r: [0, ry, rz - 0.24], s: [0.048 * sc, 0.125 * sc, 0.048 * sc] },
    ];
  };

  const coreParts = [
    // Compact muscular smoky-plum body
    { g: PRIM.ico1(), c: fur, p: [0, 0.34, -0.06], s: [0.54, 0.43, 0.66] },
    // Lush layered spiky royal-indigo chest & shoulder mane ruff (replaces smooth ball!)
    { g: PRIM.ico1(), c: mane, p: [0, 0.38, 0.16], s: [0.48, 0.31, 0.32] },
    { g: PRIM.cone(5), c: maneLight, p: [0, 0.23, 0.30], r: [Math.PI, 0, 0], s: [0.21, 0.22, 0.14] },
    { g: PRIM.cone(5), c: mane, p: [-0.17, 0.26, 0.24], r: [Math.PI - 0.25, 0, 0.32], s: [0.16, 0.20, 0.13] },
    { g: PRIM.cone(5), c: mane, p: [0.17, 0.26, 0.24], r: [Math.PI - 0.25, 0, -0.32], s: [0.16, 0.20, 0.13] },
    { g: PRIM.cone(5), c: maneLight, p: [-0.26, 0.36, 0.14], r: [0.25, 0, 0.62], s: [0.15, 0.24, 0.13] },
    { g: PRIM.cone(5), c: maneLight, p: [0.26, 0.36, 0.14], r: [0.25, 0, -0.62], s: [0.15, 0.24, 0.13] },
    { g: PRIM.ico1(), c: mane, p: [0, 0.51, -0.04], s: [0.44, 0.24, 0.28] },
    // Ornate molten-gold contoured back saddle armor (matches C1 back 3/4 view!)
    { g: PRIM.cyl(6, 0.21, 0.25), c: gold, p: [0, 0.50, -0.14], s: [1.14, 0.095, 1.04] },
    { g: PRIM.box(), c: goldBright, p: [0, 0.548, -0.15], s: [0.24, 0.032, 0.22] },
    // Pure pitch-obsidian Black Sun core disc (no gold emissive wash!) inside the molten-gold chest medallion
    { g: PRIM.cyl(12, 0.106, 0.106), c: 0x0f081c, p: [0, 0.385, 0.352], r: [Math.PI / 2, 0, 0], s: [1.0, 0.048, 1.0] },
    // 3 sculpted adorable heads!
    ...addTwilightHead(0, 0.76, 0.28, 0, 0, 1.08),
    ...addTwilightHead(-0.31, 0.62, 0.19, 0.34, 0.11, 0.90),
    ...addTwilightHead(0.31, 0.62, 0.19, -0.34, -0.11, 0.90),
    // 4 sturdy legs + sculpted dark paws + SPIKED MOLTEN-GOLD ANKLE CUFFS!
    { g: PRIM.cyl(6, 0.072, 0.082), c: fur, p: [-0.19, 0.14, 0.16], s: [1, 0.25, 1] },
    { g: PRIM.cyl(6, 0.072, 0.082), c: fur, p: [0.19, 0.14, 0.16], s: [1, 0.25, 1] },
    { g: PRIM.cyl(6, 0.072, 0.082), c: furDark, p: [-0.19, 0.14, -0.24], s: [1, 0.25, 1] },
    { g: PRIM.cyl(6, 0.072, 0.082), c: furDark, p: [0.19, 0.14, -0.24], s: [1, 0.25, 1] },
    { g: PRIM.ico1(), c: furDark, p: [-0.19, 0.048, 0.18], s: [0.135, 0.075, 0.165] },
    { g: PRIM.ico1(), c: furDark, p: [0.19, 0.048, 0.18], s: [0.135, 0.075, 0.165] },
    { g: PRIM.ico1(), c: furDark, p: [-0.19, 0.048, -0.22], s: [0.135, 0.075, 0.165] },
    { g: PRIM.ico1(), c: furDark, p: [0.19, 0.048, -0.22], s: [0.135, 0.075, 0.165] },
    // Spiked gold cuffs on all 4 ankles
    { g: PRIM.cyl(8, 0.095, 0.095), c: gold, p: [-0.19, 0.105, 0.16], s: [1, 0.062, 1] },
    { g: PRIM.cyl(8, 0.095, 0.095), c: gold, p: [0.19, 0.105, 0.16], s: [1, 0.062, 1] },
    { g: PRIM.cyl(8, 0.092, 0.092), c: gold, p: [-0.19, 0.105, -0.24], s: [1, 0.058, 1] },
    { g: PRIM.cyl(8, 0.092, 0.092), c: gold, p: [0.19, 0.105, -0.24], s: [1, 0.058, 1] },
    { g: PRIM.cone(4), c: goldBright, p: [-0.19, 0.105, 0.255], r: [Math.PI / 2, 0, 0], s: [0.028, 0.055, 0.028] },
    { g: PRIM.cone(4), c: goldBright, p: [0.19, 0.105, 0.255], r: [Math.PI / 2, 0, 0], s: [0.028, 0.055, 0.028] },
  ];
  bodyGroup.add(buildMergedParts(coreParts, 0.030));
  bodyGroup.add(buildEmissiveParts(eyeGlowParts));

  // Rich wide sculpted Golden Collar & Prominent Black Sun Chest Medallion (fine gold outline!)
  const collarParts = [
    { g: PRIM.torus(14, 0.105), c: gold, p: [0, 0.495, 0.185], r: [Math.PI / 2 + 0.36, 0, 0], s: [0.33, 0.31, 0.30] },
    { g: PRIM.torus(14, 0.145), c: goldBright, p: [0, 0.385, 0.345], s: [0.138, 0.138, 0.10] },
    { g: PRIM.cone(4), c: goldBright, p: [0, 0.245, 0.35], r: [Math.PI, 0, 0], s: [0.055, 0.095, 0.042] },
    { g: PRIM.cone(4), c: goldBright, p: [0, 0.522, 0.345], s: [0.048, 0.075, 0.042] },
  ];
  bodyGroup.add(buildMergedParts(collarParts, 0.016, goldDeep, 0.18));

  // BLAZING MULTI-LAYERED CRYSTAL-FLAME TAIL (exact match to C1 sheet!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.38, -0.35);
  const tailBase = buildMergedParts(
    [
      { g: PRIM.cone(5), c: fur, p: [0, 0.07, -0.09], r: [-0.72, 0, 0], s: [0.11, 0.24, 0.11] },
      { g: PRIM.octa(), c: 0xffa629, p: [0, 0.22, -0.19], r: [-0.42, 0, 0], s: [0.125, 0.24, 0.125] },
      { g: PRIM.octa(), c: eyeMagenta, p: [-0.065, 0.27, -0.22], r: [-0.36, 0, 0.28], s: [0.088, 0.20, 0.088] },
      { g: PRIM.octa(), c: eyeMagenta, p: [0.065, 0.27, -0.22], r: [-0.36, 0, -0.28], s: [0.088, 0.20, 0.088] },
    ],
    0.028,
    0xd946ef,
    0.28
  );
  tailPivot.add(tailBase);

  const flamePlumes = new THREE.Group();
  flamePlumes.position.set(0, 0.27, -0.20);
  flamePlumes.rotation.x = -0.35;
  const flameTex = getCerberitoFlameTailTexture();
  const flameMat = new THREE.MeshBasicMaterial({
    map: flameTex,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fp1 = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.54), flameMat);
  const fp2 = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.54), flameMat);
  fp2.rotation.y = Math.PI / 2;
  fp1.userData.noFlash = true;
  fp2.userData.noFlash = true;
  flamePlumes.add(fp1, fp2);
  tailPivot.add(flamePlumes);

  const flameEmbers = [];
  const emberSpecs = [
    [-0.14, 0.35, -0.26, 0xe879f9],
    [0.14, 0.39, -0.28, 0xffd166],
    [0.0, 0.50, -0.24, 0xf0abfc],
  ];
  for (let i = 0; i < emberSpecs.length; i++) {
    const [ex, ey, ez, col] = emberSpecs[i];
    const em = new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: col }));
    em.position.set(ex, ey, ez);
    em.scale.set(0.036, 0.055, 0.036);
    em.userData.basePos = new THREE.Vector3(ex, ey, ez);
    em.userData.phase = i * 2.1;
    em.userData.noFlash = true;
    tailPivot.add(em);
    flameEmbers.push(em);
  }
  bodyGroup.add(tailPivot);

  // Lv. 5 Tree Awakened OVERHEAD HORIZONTAL BLACK SUN HALO (`orbitY`, exact match to C1!)
  let treeHalo = null;
  if (treeAwakened) {
    treeHalo = new THREE.Group();
    treeHalo.position.set(0, 1.18, 0.24);
    treeHalo.userData.orbitY = true;

    const blackSun = addOutline(
      new THREE.Mesh(PRIM.ico1(), makeToonMat(0x160b29, 0x3b1763, 0.18)),
      0.036,
      INK_HEX
    );
    blackSun.scale.setScalar(0.14);

    const sunGlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.175, 0.025, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0xffd86b })
    );
    sunGlowRing.rotation.x = Math.PI / 2;
    sunGlowRing.userData.noFlash = true;

    const orbitRing = new THREE.Group();
    const outerBand = addOutline(
      new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 8, 24), makeToonMat(goldBright, 0xff9f1c, 0.36)),
      0.034,
      INK_HEX
    );
    outerBand.rotation.x = Math.PI / 2;
    orbitRing.add(outerBand);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const star = new THREE.Mesh(
        PRIM.octa(),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffe696 : 0xf0abfc })
      );
      star.position.set(Math.cos(a) * 0.39, i % 2 === 0 ? 0.04 : -0.02, Math.sin(a) * 0.39);
      star.scale.set(0.038, 0.058, 0.038);
      star.userData.noFlash = true;
      orbitRing.add(star);
    }

    treeHalo.userData.orbitRing = orbitRing;
    treeHalo.userData.sunGroup = blackSun;
    treeHalo.add(blackSun, sunGlowRing, orbitRing);
    bodyGroup.add(treeHalo);
  }

  activeGroup.add(bodyGroup);
  root.add(activeGroup);

  // REST FORM ("Siesta del Eclipse Crepuscular" — Plump Oval Violet Velvet Pillow + 3 BIG Cozy Sleeping Pups!)
  const restGroup = new THREE.Group();
  const restParts = [
    // Plump rounded oval royal-violet velvet pillow (replaces flat hockey-puck cylinder!)
    { g: PRIM.ico1(), c: 0x6f51bd, p: [0, 0.145, 0], s: [0.76, 0.23, 0.62] },
    { g: PRIM.ico1(), c: 0x8263d4, p: [0, 0.195, -0.02], s: [0.64, 0.15, 0.50] },
    // Glowing golden corded piping hugging the pillow perimeter
    { g: PRIM.torus(20, 0.052), c: goldBright, p: [0, 0.15, 0], r: [Math.PI / 2, 0, 0], s: [0.74, 0.61, 0.60] },
    // Curled furry puppy back & royal-violet mane peeking behind the 3 heads
    { g: PRIM.ico1(), c: fur, p: [0, 0.28, -0.14], s: [0.62, 0.26, 0.44] },
    { g: PRIM.ico1(), c: maneLight, p: [0, 0.34, -0.16], s: [0.48, 0.22, 0.28] },
    // 3 BIG expressive sleeping smoky-plum puppy heads resting on the pillow edge!
    // Center sleepy head
    { g: PRIM.ico1(), c: fur, p: [0, 0.34, 0.17], s: [0.35, 0.28, 0.33] },
    { g: PRIM.ico1(), c: furSnout, p: [0, 0.285, 0.32], s: [0.20, 0.115, 0.15] },
    { g: PRIM.ico1(), c: nose, p: [0, 0.305, 0.40], s: [0.068, 0.048, 0.048] },
    { g: PRIM.box(), c: nose, p: [-0.080, 0.345, 0.332], r: [0, -0.26, 0.16], s: [0.072, 0.020, 0.022] },
    { g: PRIM.box(), c: nose, p: [0.080, 0.345, 0.332], r: [0, 0.26, -0.16], s: [0.072, 0.020, 0.022] },
    { g: PRIM.cone(4), c: fur, p: [-0.11, 0.50, 0.15], r: [0, 0, 0.24], s: [0.085, 0.185, 0.085] },
    { g: PRIM.cone(4), c: fur, p: [0.11, 0.50, 0.15], r: [0, 0, -0.24], s: [0.085, 0.185, 0.085] },
    { g: PRIM.cone(4), c: earInner, p: [-0.105, 0.49, 0.175], r: [0, 0, 0.24], s: [0.048, 0.115, 0.045] },
    { g: PRIM.cone(4), c: earInner, p: [0.105, 0.49, 0.175], r: [0, 0, -0.24], s: [0.048, 0.115, 0.045] },
    // Left sleepy head
    { g: PRIM.ico1(), c: fur, p: [-0.33, 0.31, 0.09], r: [0, 0.36, 0.08], s: [0.29, 0.24, 0.28] },
    { g: PRIM.ico1(), c: furSnout, p: [-0.38, 0.265, 0.215], r: [0, 0.36, 0], s: [0.16, 0.095, 0.12] },
    { g: PRIM.ico1(), c: nose, p: [-0.41, 0.28, 0.275], s: [0.055, 0.040, 0.040] },
    { g: PRIM.box(), c: nose, p: [-0.37, 0.32, 0.235], r: [0, 0.36, 0.10], s: [0.085, 0.018, 0.020] },
    { g: PRIM.cone(4), c: fur, p: [-0.42, 0.45, 0.08], r: [0, 0.36, 0.28], s: [0.072, 0.155, 0.072] },
    { g: PRIM.cone(4), c: fur, p: [-0.25, 0.45, 0.12], r: [0, 0.36, -0.18], s: [0.072, 0.155, 0.072] },
    // Right sleepy head
    { g: PRIM.ico1(), c: fur, p: [0.33, 0.31, 0.09], r: [0, -0.36, -0.08], s: [0.29, 0.24, 0.28] },
    { g: PRIM.ico1(), c: furSnout, p: [0.38, 0.265, 0.215], r: [0, -0.36, 0], s: [0.16, 0.095, 0.12] },
    { g: PRIM.ico1(), c: nose, p: [0.41, 0.28, 0.275], s: [0.055, 0.040, 0.040] },
    { g: PRIM.box(), c: nose, p: [0.37, 0.32, 0.235], r: [0, -0.36, -0.10], s: [0.085, 0.018, 0.020] },
    { g: PRIM.cone(4), c: fur, p: [0.25, 0.45, 0.12], r: [0, -0.36, 0.18], s: [0.072, 0.155, 0.072] },
    { g: PRIM.cone(4), c: fur, p: [0.42, 0.45, 0.08], r: [0, -0.36, -0.28], s: [0.072, 0.155, 0.072] },
    // Cute tucked front paws with tiny golden bracelets resting under center chin
    { g: PRIM.ico1(), c: furDark, p: [-0.13, 0.22, 0.35], s: [0.12, 0.075, 0.14] },
    { g: PRIM.ico1(), c: furDark, p: [0.13, 0.22, 0.35], s: [0.12, 0.075, 0.14] },
    { g: PRIM.cyl(8, 0.068, 0.068), c: gold, p: [-0.13, 0.23, 0.28], r: [Math.PI / 2, 0, 0], s: [1, 0.042, 1] },
    { g: PRIM.cyl(8, 0.068, 0.068), c: gold, p: [0.13, 0.23, 0.28], r: [Math.PI / 2, 0, 0], s: [1, 0.042, 1] },
  ];
  restGroup.add(buildMergedParts(restParts, 0.032));

  const zzz = makeSleepZzzGroup('#ffe066', '#e879f9');
  zzz.position.set(0.34, 0.72, 0.12);
  restGroup.add(zzz);
  restGroup.userData.sleepZzz = zzz;

  const restRing = createGroundMandala('cerberito_eclipse_twilight', 1.75, 0.62);
  restGroup.add(restRing);
  restGroup.userData.restRing = restRing;
  restGroup.visible = false;
  root.add(restGroup);

  const { hpBg, hpFill } = createPetHpBar(1.56);
  root.add(hpBg);

  return {
    root,
    activeGroup,
    bodyGroup,
    restGroup,
    wingL: null,
    wingR: null,
    tailPivot,
    antennaL: null,
    antennaR: null,
    legSetA: null,
    legSetB: null,
    crownMesh: null,
    treeHalo,
    shieldAura: null,
    hpBg,
    hpFill,
    shadow,
    skinId: 'pet_cerberito_eclipse_twilight',
    skinExtras: {
      flamePlumes,
      flameEmbers,
      sleepZzz: zzz,
    },
  };
}

// =================================================================================================
// 3. CERBERITO C2 — "SABUESO DE PORCELANA Y RUBÍ" (Battle Pass T1 Paid Lv. 30 Prestige Duo!)
//    Exact 1-to-1 fidelity to `cerberito_prop_c2`:
//    - Immaculate snow-white porcelain 3-headed royal puppy + fluffy layered burgundy velvet chest ruff
//    - Softly folded white royal puppy ears tipped in delicate gold filigree + fine golden laurel brow crowns
//    - Contoured white-porcelain curved shoulder pauldrons & porcelain imperial saddle with crimson filigree
//    - Imperial golden greaves on all 4 legs + glowing multifaceted crimson ruby diamond tail
//    - Lv.5 Awakened Imperial Gold Sunburst Halo with 4 cardinal ruby-inlaid sunburst spires
//    - Plump Royal Burgundy Velvet Pillow + 4 gold corner tassels + 3 BIG snowy sleeping pups in mini crowns!
// =================================================================================================
function buildCerberitoPorcelainRubyModel(level = 1, treeAwakened = false) {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 16),
    new THREE.MeshBasicMaterial({ color: 0x0c131d, transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const activeGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();

  const porcelain = 0xfafbfd;
  const porcelainShade = 0xe3e9f2;
  const burgundy = 0x851b39;
  const burgundyLight = 0xa32447;
  const burgundyDeep = 0x571025;
  const gold = 0xf0ba43;
  const goldBright = 0xffe899;
  const goldDeep = 0xc48a20;
  const ruby = 0xe11d48;
  const rubyBright = 0xff4d6d;
  const nose = 0x1c1424;
  const tongue = 0xff8fa3;

  const filigreeParts = [];
  const eyeGlowParts = [];

  const addImperialHead = (ox, oy, oz, ry, rz = 0, sc = 1.0) => {
    const sr = Math.sin(ry);
    const cr = Math.cos(ry);
    const pt = (fwd, side, up) => [ox + sr * fwd + cr * side, oy + up, oz + cr * fwd - sr * side];

    // Delicate golden laurel leaf brow crown + ruby gem + gold folded-ear caps on fine-filigree pass
    // (ZERO thick muddy black ink outlines on delicate jewelry!)
    filigreeParts.push(
      { g: PRIM.cone(4), c: goldBright, p: pt(0.125 * sc, -0.056 * sc, 0.112 * sc), r: [0.14, ry - 0.25, 0.92], s: [0.032 * sc, 0.105 * sc, 0.022 * sc] },
      { g: PRIM.cone(4), c: gold, p: pt(0.108 * sc, -0.098 * sc, 0.095 * sc), r: [0.12, ry - 0.45, 1.15], s: [0.028 * sc, 0.088 * sc, 0.020 * sc] },
      { g: PRIM.cone(4), c: goldBright, p: pt(0.125 * sc, 0.056 * sc, 0.112 * sc), r: [0.14, ry + 0.25, -0.92], s: [0.032 * sc, 0.105 * sc, 0.022 * sc] },
      { g: PRIM.cone(4), c: gold, p: pt(0.108 * sc, 0.098 * sc, 0.095 * sc), r: [0.12, ry + 0.45, -1.15], s: [0.028 * sc, 0.088 * sc, 0.020 * sc] },
      { g: PRIM.octa(), c: rubyBright, p: pt(0.145 * sc, 0, 0.120 * sc), r: [0, ry, rz], s: [0.044 * sc, 0.064 * sc, 0.032 * sc] },
      // Delicate golden ear-bend ornaments hugging the folded puppy ears!
      { g: PRIM.ico1(), c: goldBright, p: pt(0.015 * sc, -0.155 * sc, 0.082 * sc), r: [0.10, ry, rz + 0.35], s: [0.062 * sc, 0.048 * sc, 0.068 * sc] },
      { g: PRIM.ico1(), c: goldBright, p: pt(0.015 * sc, 0.155 * sc, 0.082 * sc), r: [0.10, ry, rz - 0.35], s: [0.062 * sc, 0.048 * sc, 0.068 * sc] }
    );

    // Sparkling glowing crimson-ruby eyes
    eyeGlowParts.push(
      { g: PRIM.ico1(), c: ruby, p: pt(0.140 * sc, -0.070 * sc, 0.032 * sc), r: [0, ry - 0.34, rz], s: [0.054 * sc, 0.062 * sc, 0.024 * sc] },
      { g: PRIM.ico1(), c: ruby, p: pt(0.140 * sc, 0.070 * sc, 0.032 * sc), r: [0, ry + 0.34, rz], s: [0.054 * sc, 0.062 * sc, 0.024 * sc] },
      { g: PRIM.ico1(), c: rubyBright, p: pt(0.148 * sc, -0.070 * sc, 0.024 * sc), r: [0, ry - 0.34, rz], s: [0.034 * sc, 0.036 * sc, 0.018 * sc] },
      { g: PRIM.ico1(), c: rubyBright, p: pt(0.148 * sc, 0.070 * sc, 0.024 * sc), r: [0, ry + 0.34, rz], s: [0.034 * sc, 0.036 * sc, 0.018 * sc] },
      { g: PRIM.ico1(), c: 0xffffff, p: pt(0.155 * sc, -0.058 * sc, 0.049 * sc), r: [0, ry - 0.34, rz], s: [0.024 * sc, 0.026 * sc, 0.014 * sc] },
      { g: PRIM.ico1(), c: 0xffffff, p: pt(0.155 * sc, 0.080 * sc, 0.049 * sc), r: [0, ry + 0.34, rz], s: [0.024 * sc, 0.026 * sc, 0.014 * sc] }
    );

    return [
      // Sculpted pearl-white porcelain chibi puppy cranium + cute cheeks
      { g: PRIM.ico1(), c: porcelain, p: [ox, oy, oz], r: [0, ry, rz], s: [0.315 * sc, 0.285 * sc, 0.315 * sc] },
      { g: PRIM.ico1(), c: porcelain, p: pt(0.128 * sc, 0, -0.036 * sc), r: [0, ry, rz], s: [0.185 * sc, 0.122 * sc, 0.158 * sc] },
      { g: PRIM.ico1(), c: nose, p: pt(0.198 * sc, 0, -0.010 * sc), r: [0, ry, rz], s: [0.066 * sc, 0.048 * sc, 0.048 * sc] },
      { g: PRIM.ico1(), c: tongue, p: pt(0.168 * sc, 0, -0.072 * sc), r: [0, ry, rz], s: [0.055 * sc, 0.038 * sc, 0.035 * sc] },
      // Dark eye rims
      { g: PRIM.ico1(), c: nose, p: pt(0.128 * sc, -0.070 * sc, 0.032 * sc), r: [0, ry - 0.34, rz], s: [0.074 * sc, 0.084 * sc, 0.038 * sc] },
      { g: PRIM.ico1(), c: nose, p: pt(0.128 * sc, 0.070 * sc, 0.032 * sc), r: [0, ry + 0.34, rz], s: [0.074 * sc, 0.084 * sc, 0.038 * sc] },
      // Cute SEMI-FOLDED FLOPPY WHITE PUPPY EARS (1-to-1 with cerberito_prop_c2 — NOT stiff upright cones!)
      { g: PRIM.ico1(), c: porcelain, p: pt(-0.01 * sc, -0.122 * sc, 0.125 * sc), r: [0.12, ry, rz + 0.42], s: [0.105 * sc, 0.082 * sc, 0.095 * sc] },
      { g: PRIM.ico1(), c: porcelain, p: pt(-0.01 * sc, 0.122 * sc, 0.125 * sc), r: [0.12, ry, rz - 0.42], s: [0.105 * sc, 0.082 * sc, 0.095 * sc] },
      { g: PRIM.ico1(), c: porcelainShade, p: pt(0.008 * sc, -0.168 * sc, 0.055 * sc), r: [0.14, ry, rz + 0.22], s: [0.072 * sc, 0.115 * sc, 0.085 * sc] },
      { g: PRIM.ico1(), c: porcelainShade, p: pt(0.008 * sc, 0.168 * sc, 0.055 * sc), r: [0.14, ry, rz - 0.22], s: [0.072 * sc, 0.115 * sc, 0.085 * sc] },
    ];
  };

  const coreParts = [
    // Immaculate pearl-white porcelain body
    { g: PRIM.ico1(), c: porcelain, p: [0, 0.34, -0.06], s: [0.54, 0.43, 0.66] },
    // Fluffy layered Royal Burgundy Velvet chest & neck fur ruff (replaces smooth red sphere!)
    { g: PRIM.ico1(), c: burgundy, p: [0, 0.38, 0.16], s: [0.46, 0.30, 0.30] },
    { g: PRIM.cone(5), c: burgundyLight, p: [0, 0.22, 0.29], r: [Math.PI, 0, 0], s: [0.21, 0.22, 0.14] },
    { g: PRIM.cone(5), c: burgundy, p: [-0.15, 0.25, 0.25], r: [Math.PI - 0.22, 0, 0.28], s: [0.15, 0.19, 0.12] },
    { g: PRIM.cone(5), c: burgundy, p: [0.15, 0.25, 0.25], r: [Math.PI - 0.22, 0, -0.28], s: [0.15, 0.19, 0.12] },
    { g: PRIM.ico1(), c: burgundyDeep, p: [0, 0.50, 0.01], s: [0.46, 0.19, 0.26] },
    // Burgundy saddle belly cinch strap
    { g: PRIM.cyl(10, 0.285, 0.285), c: burgundyDeep, p: [0, 0.34, -0.10], r: [0, 0, Math.PI / 2], s: [0.85, 0.075, 0.92] },
    // Sleek Contoured White-Porcelain Curved Shoulder Armor Pauldrons (BOTH sides!)
    { g: PRIM.ico1(), c: porcelain, p: [-0.285, 0.405, 0.125], r: [0.08, 0.22, 0.42], s: [0.14, 0.21, 0.24] },
    { g: PRIM.ico1(), c: porcelain, p: [0.285, 0.405, 0.125], r: [0.08, -0.22, -0.42], s: [0.14, 0.21, 0.24] },
    // Contoured White-Porcelain Imperial Back Saddlecloth (slimmer & sleeker like C2 rear view!)
    { g: PRIM.cyl(8, 0.245, 0.285), c: porcelain, p: [0, 0.505, -0.14], s: [1.06, 0.095, 1.12] },
    // 3 sculpted adorable porcelain heads!
    ...addImperialHead(0, 0.76, 0.28, 0, 0, 1.08),
    ...addImperialHead(-0.31, 0.62, 0.19, 0.34, 0.10, 0.90),
    ...addImperialHead(0.31, 0.62, 0.19, -0.34, -0.10, 0.90),
    // 4 snowy legs clad in sculpted Imperial Gold Greaves!
    { g: PRIM.cyl(6, 0.074, 0.084), c: porcelain, p: [-0.19, 0.15, 0.16], s: [1, 0.25, 1] },
    { g: PRIM.cyl(6, 0.074, 0.084), c: porcelain, p: [0.19, 0.15, 0.16], s: [1, 0.25, 1] },
    { g: PRIM.cyl(6, 0.074, 0.084), c: porcelainShade, p: [-0.19, 0.15, -0.24], s: [1, 0.25, 1] },
    { g: PRIM.cyl(6, 0.074, 0.084), c: porcelainShade, p: [0.19, 0.15, -0.24], s: [1, 0.25, 1] },
    // Imperial gold greave shin guards
    { g: PRIM.cyl(6, 0.096, 0.090), c: gold, p: [-0.19, 0.125, 0.16], s: [1, 0.115, 1] },
    { g: PRIM.cyl(6, 0.096, 0.090), c: gold, p: [0.19, 0.125, 0.16], s: [1, 0.115, 1] },
    { g: PRIM.cyl(6, 0.093, 0.088), c: gold, p: [-0.19, 0.12, -0.24], s: [1, 0.105, 1] },
    { g: PRIM.cyl(6, 0.093, 0.088), c: gold, p: [0.19, 0.12, -0.24], s: [1, 0.105, 1] },
    // Cute snowy paws
    { g: PRIM.ico1(), c: porcelain, p: [-0.19, 0.045, 0.18], s: [0.132, 0.072, 0.16] },
    { g: PRIM.ico1(), c: porcelain, p: [0.19, 0.045, 0.18], s: [0.132, 0.072, 0.16] },
    { g: PRIM.ico1(), c: porcelainShade, p: [-0.19, 0.045, -0.22], s: [0.132, 0.072, 0.16] },
    { g: PRIM.ico1(), c: porcelainShade, p: [0.19, 0.045, -0.22], s: [0.132, 0.072, 0.16] },
  ];
  bodyGroup.add(buildMergedParts(coreParts, 0.028));
  bodyGroup.add(buildEmissiveParts(eyeGlowParts));

  // Fine Imperial Gold Filigree & Crimson Saddle/Pauldron Insets (thin refined gold-tinted outline!)
  filigreeParts.push(
    // Sleek Imperial Golden Collar Gorget
    { g: PRIM.torus(14, 0.068), c: goldBright, p: [0, 0.50, 0.175], r: [Math.PI / 2 + 0.32, 0, 0], s: [0.31, 0.29, 0.25] },
    // Thin golden borders & crimson ruby diamonds on BOTH porcelain shoulder shields!
    { g: PRIM.torus(10, 0.072), c: gold, p: [-0.305, 0.405, 0.13], r: [0.08, -Math.PI / 2 + 0.22, 0], s: [0.175, 0.145, 0.08] },
    { g: PRIM.octa(), c: rubyBright, p: [-0.345, 0.408, 0.14], s: [0.042, 0.072, 0.048] },
    { g: PRIM.torus(10, 0.072), c: gold, p: [0.305, 0.405, 0.13], r: [0.08, Math.PI / 2 - 0.22, 0], s: [0.175, 0.145, 0.08] },
    { g: PRIM.octa(), c: rubyBright, p: [0.345, 0.408, 0.14], s: [0.042, 0.072, 0.048] },
    // Crisp golden border rim + ornate crimson fleur-diamond crest proudly seated atop the white porcelain saddle!
    { g: PRIM.torus(12, 0.068), c: goldBright, p: [0, 0.545, -0.14], r: [Math.PI / 2, 0, 0], s: [0.275, 0.295, 0.24] },
    { g: PRIM.octa(), c: ruby, p: [0, 0.578, -0.14], s: [0.105, 0.038, 0.148] },
    { g: PRIM.octa(), c: rubyBright, p: [-0.078, 0.575, -0.11], s: [0.055, 0.030, 0.078] },
    { g: PRIM.octa(), c: rubyBright, p: [0.078, 0.575, -0.11], s: [0.055, 0.030, 0.078] }
  );
  bodyGroup.add(buildMergedParts(filigreeParts, 0.012, goldDeep, 0.15, 0x3a2414));

  // Prominent Faceted Crimson Ruby Chest Jewel framed in gold bezel!
  const chestRuby = makeFacetedGem(0.092, rubyBright, 0xffdce6, 0.052, [0.92, 1.38, 0.65]);
  chestRuby.position.set(0, 0.39, 0.345);
  bodyGroup.add(chestRuby);

  // FACETED CRIMSON RUBY DIAMOND TAIL (matches C2!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.39, -0.35);
  const tailStem = buildMergedParts(
    [
      { g: PRIM.cyl(6, 0.048, 0.062), c: porcelain, p: [0, 0.08, -0.10], r: [-0.76, 0, 0], s: [1, 0.24, 1] },
      { g: PRIM.cyl(6, 0.062, 0.062), c: goldBright, p: [0, 0.15, -0.17], r: [-0.76, 0, 0], s: [1, 0.045, 1] },
    ],
    0.026
  );
  const tailRuby = makeFacetedGem(0.138, rubyBright, 0xffe4ec, 0.048, [0.90, 1.58, 0.90]);
  tailRuby.position.set(0, 0.27, -0.26);
  tailRuby.rotation.x = -0.38;
  tailPivot.add(tailStem, tailRuby);

  // Floating ruby sparkle shards dancing around the ruby tail!
  const rubyShards = [];
  const shardCoords = [
    [-0.13, 0.34, -0.28],
    [0.13, 0.38, -0.25],
    [0.0, 0.48, -0.28],
  ];
  for (let i = 0; i < shardCoords.length; i++) {
    const [sx, sy, sz] = shardCoords[i];
    const sh = new THREE.Mesh(
      PRIM.octa(),
      new THREE.MeshBasicMaterial({ color: i === 1 ? 0xffe696 : 0xff6b8b })
    );
    sh.position.set(sx, sy, sz);
    sh.scale.set(0.032, 0.050, 0.032);
    sh.userData.basePos = new THREE.Vector3(sx, sy, sz);
    sh.userData.phase = i * 2.05;
    sh.userData.noFlash = true;
    tailPivot.add(sh);
    rubyShards.push(sh);
  }
  bodyGroup.add(tailPivot);

  // Lv. 5 Tree Awakened IMPERIAL SUNBURST HALO WITH 4 CARDINAL RUBY SPIRES + 4 INTERCARDINAL GOLD RAYS!
  // Exact 1-to-1 fidelity to `cerberito_prop_c2` rear view, cleanly framed behind the 3 heads!
  let treeHalo = null;
  if (treeAwakened) {
    treeHalo = new THREE.Group();
    treeHalo.position.set(0, 0.91, -0.17);
    treeHalo.userData.fixedSpireBackHalo = true;

    const haloR = 0.295;
    const haloRing = addOutline(
      new THREE.Mesh(new THREE.TorusGeometry(haloR, 0.028, 8, 26), makeToonMat(goldBright, 0xd49020, 0.30)),
      0.032,
      INK_HEX
    );
    treeHalo.add(haloRing);

    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 2 + (i / 8) * Math.PI * 2;
      const isCardinal = i % 2 === 0;
      const isTop = i === 0;
      const spireH = isTop ? 0.175 : isCardinal ? 0.145 : 0.088;
      const spireG = new THREE.Group();
      spireG.position.set(Math.cos(a) * haloR, Math.sin(a) * haloR, 0);
      spireG.rotation.z = a - Math.PI / 2;

      const spike = addOutline(
        new THREE.Mesh(PRIM.cone(4), makeToonMat(goldBright, 0xd49020, 0.26)),
        0.032,
        INK_HEX
      );
      spike.scale.set(isTop ? 0.068 : isCardinal ? 0.056 : 0.038, spireH, 0.032);
      spike.position.y = spireH * 0.45;
      spireG.add(spike);

      if (isCardinal) {
        const gem = makeFacetedGem(isTop ? 0.054 : 0.044, rubyBright, 0xffe4ec, 0.044, [0.85, 1.48, 0.58]);
        gem.position.set(0, 0.008, 0.026);
        spireG.add(gem);
      }
      treeHalo.add(spireG);
    }

    const innerSpin = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const dot = new THREE.Mesh(PRIM.octa(), new THREE.MeshBasicMaterial({ color: 0xffe899 }));
      dot.position.set(Math.cos(a) * 0.20, Math.sin(a) * 0.20, 0.02);
      dot.scale.set(0.026, 0.040, 0.026);
      dot.userData.noFlash = true;
      innerSpin.add(dot);
    }
    treeHalo.userData.innerSpinRing = innerSpin;
    treeHalo.add(innerSpin);
    bodyGroup.add(treeHalo);
  }

  activeGroup.add(bodyGroup);
  root.add(activeGroup);

  // REST FORM ("Siesta Imperial de Rubí" — Plump Royal Burgundy Velvet Pillow + 4 Gold Tassels + 3 BIG Crowned Snowy Pups!)
  const restGroup = new THREE.Group();
  const restParts = [
    // Plump rounded tufted crimson-burgundy velvet pillow (replaces flat hexagonal puck!)
    { g: PRIM.ico1(), c: burgundy, p: [0, 0.145, 0], s: [0.76, 0.23, 0.62] },
    { g: PRIM.ico1(), c: burgundyLight, p: [0, 0.195, -0.02], s: [0.64, 0.15, 0.50] },
    // Delicate golden cord piping & 4 sculpted corner tassels
    { g: PRIM.torus(20, 0.048), c: goldBright, p: [0, 0.15, 0], r: [Math.PI / 2, 0, 0], s: [0.74, 0.60, 0.58] },
    { g: PRIM.cone(5), c: gold, p: [-0.62, 0.09, 0.36], r: [0.35, 0, 0.62], s: [0.072, 0.15, 0.072] },
    { g: PRIM.cone(5), c: gold, p: [0.62, 0.09, 0.36], r: [0.35, 0, -0.62], s: [0.072, 0.15, 0.072] },
    { g: PRIM.cone(5), c: gold, p: [-0.62, 0.09, -0.36], r: [-0.35, 0, 0.62], s: [0.072, 0.15, 0.072] },
    { g: PRIM.cone(5), c: gold, p: [0.62, 0.09, -0.36], r: [-0.35, 0, -0.62], s: [0.072, 0.15, 0.072] },
    // Curled snowy white puppy body nestled in the pillow
    { g: PRIM.ico1(), c: porcelain, p: [0, 0.28, -0.14], s: [0.60, 0.26, 0.44] },
    // 3 BIG snowy-white sleeping puppy heads with floppy ears, snouts, noses & cozy closed eyes!
    // Center sleepy head
    { g: PRIM.ico1(), c: porcelain, p: [0, 0.34, 0.17], s: [0.34, 0.27, 0.32] },
    { g: PRIM.ico1(), c: porcelain, p: [0, 0.285, 0.315], s: [0.19, 0.11, 0.145] },
    { g: PRIM.ico1(), c: nose, p: [0, 0.305, 0.39], s: [0.064, 0.046, 0.046] },
    { g: PRIM.box(), c: nose, p: [-0.076, 0.34, 0.325], r: [0, -0.25, 0.15], s: [0.068, 0.020, 0.022] },
    { g: PRIM.box(), c: nose, p: [0.076, 0.34, 0.325], r: [0, 0.25, -0.15], s: [0.068, 0.020, 0.022] },
    { g: PRIM.ico1(), c: porcelainShade, p: [-0.155, 0.32, 0.16], r: [0, 0, 0.32], s: [0.082, 0.125, 0.095] },
    { g: PRIM.ico1(), c: porcelainShade, p: [0.155, 0.32, 0.16], r: [0, 0, -0.32], s: [0.082, 0.125, 0.095] },
    // Left sleepy head
    { g: PRIM.ico1(), c: porcelain, p: [-0.32, 0.31, 0.09], r: [0, 0.36, 0.08], s: [0.29, 0.24, 0.27] },
    { g: PRIM.ico1(), c: porcelain, p: [-0.37, 0.265, 0.21], r: [0, 0.36, 0], s: [0.155, 0.095, 0.12] },
    { g: PRIM.ico1(), c: nose, p: [-0.40, 0.28, 0.27], s: [0.052, 0.038, 0.038] },
    { g: PRIM.box(), c: nose, p: [-0.36, 0.318, 0.23], r: [0, 0.36, 0.10], s: [0.080, 0.018, 0.020] },
    { g: PRIM.ico1(), c: porcelainShade, p: [-0.44, 0.29, 0.08], r: [0, 0.36, 0.32], s: [0.072, 0.105, 0.080] },
    // Right sleepy head
    { g: PRIM.ico1(), c: porcelain, p: [0.32, 0.31, 0.09], r: [0, -0.36, -0.08], s: [0.29, 0.24, 0.27] },
    { g: PRIM.ico1(), c: porcelain, p: [0.37, 0.265, 0.21], r: [0, -0.36, 0], s: [0.155, 0.095, 0.12] },
    { g: PRIM.ico1(), c: nose, p: [0.40, 0.28, 0.27], s: [0.052, 0.038, 0.038] },
    { g: PRIM.box(), c: nose, p: [0.36, 0.318, 0.23], r: [0, -0.36, -0.10], s: [0.080, 0.018, 0.020] },
    { g: PRIM.ico1(), c: porcelainShade, p: [0.44, 0.29, 0.08], r: [0, -0.36, -0.32], s: [0.072, 0.105, 0.080] },
    // Cute tucked white paws with golden bracelets
    { g: PRIM.ico1(), c: porcelain, p: [-0.13, 0.22, 0.34], s: [0.12, 0.075, 0.14] },
    { g: PRIM.ico1(), c: porcelain, p: [0.13, 0.22, 0.34], s: [0.12, 0.075, 0.14] },
    { g: PRIM.cyl(8, 0.066, 0.066), c: gold, p: [-0.13, 0.23, 0.27], r: [Math.PI / 2, 0, 0], s: [1, 0.040, 1] },
    { g: PRIM.cyl(8, 0.066, 0.066), c: gold, p: [0.13, 0.23, 0.27], r: [Math.PI / 2, 0, 0], s: [1, 0.040, 1] },
  ];
  restGroup.add(buildMergedParts(restParts, 0.030));

  // Dainty 3-point Royal Golden Mini-Crowns with tiny ruby jewels on ALL 3 sleeping heads (fine filigree pass!)
  const restCrowns = [
    // Center mini crown
    { g: PRIM.cyl(6, 0.076, 0.066), c: gold, p: [0, 0.485, 0.17], s: [1, 0.048, 1] },
    { g: PRIM.cone(4), c: goldBright, p: [0, 0.545, 0.215], s: [0.030, 0.078, 0.030] },
    { g: PRIM.cone(4), c: gold, p: [-0.052, 0.532, 0.165], r: [0, 0, 0.22], s: [0.025, 0.064, 0.025] },
    { g: PRIM.cone(4), c: gold, p: [0.052, 0.532, 0.165], r: [0, 0, -0.22], s: [0.025, 0.064, 0.025] },
    { g: PRIM.octa(), c: rubyBright, p: [0, 0.502, 0.242], s: [0.026, 0.036, 0.020] },
    // Left mini crown
    { g: PRIM.cyl(6, 0.066, 0.058), c: gold, p: [-0.32, 0.435, 0.09], s: [1, 0.042, 1] },
    { g: PRIM.cone(4), c: goldBright, p: [-0.335, 0.488, 0.125], s: [0.026, 0.068, 0.026] },
    { g: PRIM.cone(4), c: gold, p: [-0.37, 0.478, 0.08], r: [0, 0, 0.22], s: [0.022, 0.055, 0.022] },
    { g: PRIM.cone(4), c: gold, p: [-0.28, 0.478, 0.10], r: [0, 0, -0.22], s: [0.022, 0.055, 0.022] },
    { g: PRIM.octa(), c: rubyBright, p: [-0.34, 0.450, 0.148], s: [0.022, 0.030, 0.018] },
    // Right mini crown
    { g: PRIM.cyl(6, 0.066, 0.058), c: gold, p: [0.32, 0.435, 0.09], s: [1, 0.042, 1] },
    { g: PRIM.cone(4), c: goldBright, p: [0.335, 0.488, 0.125], s: [0.026, 0.068, 0.026] },
    { g: PRIM.cone(4), c: gold, p: [0.28, 0.478, 0.10], r: [0, 0, 0.22], s: [0.022, 0.055, 0.022] },
    { g: PRIM.cone(4), c: gold, p: [0.37, 0.478, 0.08], r: [0, 0, -0.22], s: [0.022, 0.055, 0.022] },
    { g: PRIM.octa(), c: rubyBright, p: [0.34, 0.450, 0.148], s: [0.022, 0.030, 0.018] },
  ];
  restGroup.add(buildMergedParts(restCrowns, 0.012, goldDeep, 0.16, 0x3a2414));

  const zzz = makeSleepZzzGroup('#efb842', '#ff4d6d');
  zzz.position.set(0.36, 0.72, 0.12);
  restGroup.add(zzz);
  restGroup.userData.sleepZzz = zzz;

  const restRing = createGroundMandala('cerberito_porcelain_ruby', 1.78, 0.62);
  restGroup.add(restRing);
  restGroup.userData.restRing = restRing;
  restGroup.visible = false;
  root.add(restGroup);

  const { hpBg, hpFill } = createPetHpBar(1.62);
  root.add(hpBg);

  return {
    root,
    activeGroup,
    bodyGroup,
    restGroup,
    wingL: null,
    wingR: null,
    tailPivot,
    antennaL: null,
    antennaR: null,
    legSetA: null,
    legSetB: null,
    crownMesh: null,
    treeHalo,
    shieldAura: null,
    hpBg,
    hpFill,
    shadow,
    skinId: 'pet_cerberito_porcelain_ruby',
    skinExtras: {
      rubyShards,
      sleepZzz: zzz,
    },
  };
}

/**
 * Dispatcher for all Season I+ Pet Skins. Returns null if no custom builder exists for `petSkinId`.
 */
export function createSkinPetModel(petId, petSkinId, level = 1, treeAwakened = false) {
  if (!petSkinId) return null;
  if (petId === 'chelonio' && petSkinId === 'pet_chelonio_eclipse_solar') {
    return buildChelonioEclipseSolarModel(level, treeAwakened);
  }
  if (petId === 'cerberito' && petSkinId === 'pet_cerberito_eclipse_twilight') {
    return buildCerberitoEclipseTwilightModel(level, treeAwakened);
  }
  if (petId === 'cerberito' && petSkinId === 'pet_cerberito_porcelain_ruby') {
    return buildCerberitoPorcelainRubyModel(level, treeAwakened);
  }
  return null;
}

/**
 * Unified procedural animation updater for all custom Pet Skin halos, astrolabe gears,
 * orbiting solar rings, flickering crystal flames, ruby sparkles, and resting form accents!
 * Safe to call in Combat, Lobby Pedestals, Lobby Inspect, and the 3D Turntable Viewer.
 */
export function animatePetSkinExtras(model, dt, time, { excited = false, resting = false } = {}) {
  if (!model) return;
  const ex = model.skinExtras;

  // 1) Custom Tree-Awakened Halo rules (strictly upright `orbitY` or `fixedSpireBackHalo` — never awkward tilting!)
  if (model.treeHalo) {
    const th = model.treeHalo;
    if (th.userData?.orbitY) {
      th.rotation.set(0, 0, 0);
      if (th.userData.orbitRing) {
        th.userData.orbitRing.rotation.y += dt * (excited ? 3.8 : 1.35);
      }
      if (th.userData.sunGroup) {
        const s = 0.14 * (1 + Math.sin(time * 4.2) * 0.06);
        th.userData.sunGroup.scale.setScalar(s);
      }
    } else if (th.userData?.fixedSpireBackHalo) {
      th.rotation.set(0, 0, Math.sin(time * 1.9) * 0.035);
      if (th.userData.innerSpinRing) {
        th.userData.innerSpinRing.rotation.z += dt * (excited ? 2.6 : 0.95);
      }
    } else {
      th.rotation.z = time * 1.9;
    }
  }

  if (!ex) return;

  // 2) Quelonio Q1: Horizontal solar eclipse ring + flush in-plane flank astrolabe wheels + rest energy arcs
  if (ex.solarRingPivot) {
    ex.solarRingPivot.rotation.y += dt * (excited ? 4.4 : 1.6);
    ex.solarRingPivot.position.y = 0.92 + Math.sin(time * 3.4) * 0.025;
  }
  if (ex.astrolabeL && ex.astrolabeR) {
    const spd = dt * (excited ? 2.4 : 0.72);
    ex.astrolabeL.rotation.z += spd;
    ex.astrolabeR.rotation.z -= spd;
  }
  if (ex.restOrbitGroup && resting) {
    ex.restOrbitGroup.rotation.y += dt * 1.85;
  }

  // 3) Cerberito C1: Blazing crystal-flame tail pulse + twinkling detached flame embers
  if (ex.flamePlumes) {
    const flick = 1.0 + Math.sin(time * (excited ? 22 : 11.5)) * 0.10;
    ex.flamePlumes.scale.set(flick, 1.0 + Math.cos(time * 14) * 0.12, flick);
  }
  if (Array.isArray(ex.flameEmbers)) {
    for (const em of ex.flameEmbers) {
      const bp = em.userData.basePos;
      const ph = em.userData.phase || 0;
      em.position.set(
        bp.x + Math.sin(time * 4.5 + ph) * 0.03,
        bp.y + Math.sin(time * 5.8 + ph) * 0.045,
        bp.z + Math.cos(time * 4.1 + ph) * 0.025
      );
      em.rotation.y += dt * 3.4;
    }
  }

  // 4) Cerberito C2: Floating ruby sparkle shards around diamond tail
  if (Array.isArray(ex.rubyShards)) {
    for (const sh of ex.rubyShards) {
      const bp = sh.userData.basePos;
      const ph = sh.userData.phase || 0;
      sh.position.set(
        bp.x + Math.cos(time * 3.8 + ph) * 0.028,
        bp.y + Math.sin(time * 4.6 + ph) * 0.038,
        bp.z
      );
      sh.rotation.y += dt * 2.8;
    }
  }

  // 5) Floating sleepy Zzz above Rest Cushion!
  if (ex.sleepZzz && resting) {
    ex.sleepZzz.position.y = 0.72 + Math.sin(time * 2.8) * 0.065;
  }
}
