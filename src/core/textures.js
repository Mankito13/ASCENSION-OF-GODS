// Procedural CanvasTexture & Toon Gradient Map generator (zero external assets)
// Flat stylized low-poly pastel-vibrant aesthetic with clean diamond-grid tiles,
// minimal water ripples, crisp outlined foot rings, and teal topographic backdrop.

import * as THREE from 'three';

let cachedToonGradient = null;
const textureCache = new Map();

/**
 * Crisp 3-step bright stylized toon gradient map for flat-shaded low-poly models.
 * Keeps shadowed facets warm/readable instead of muddy dark grey.
 */
export function getToonGradientMap() {
  if (cachedToonGradient) return cachedToonGradient;
  const colors = new Uint8Array([
    132, 134, 146, 255,
    206, 206, 212, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

/**
 * Generates the signature muted-teal radial gradient backdrop with faint sweeping
 * topographic contour lines for the Title & Sanctuary diorama screens.
 */
export function getSanctuaryBackdropTexture() {
  const key = 'sanctuary_topo_bg';
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 1280;
  const h = 720;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Rich teal radial gradient (lighter center-right behind the diorama, deeper petrol edges)
  const grad = ctx.createRadialGradient(w * 0.62, h * 0.46, 40, w * 0.55, h * 0.5, w * 0.78);
  grad.addColorStop(0, '#327c77');
  grad.addColorStop(0.45, '#256060');
  grad.addColorStop(0.82, '#1b494d');
  grad.addColorStop(1, '#14383d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Faint flowing topographic contour waves across the entire backdrop
  ctx.save();
  ctx.strokeStyle = 'rgba(215, 245, 238, 0.065)';
  ctx.lineWidth = 2;
  const lineCount = 22;
  for (let i = -3; i < lineCount + 3; i++) {
    const baseY = (i / lineCount) * h;
    ctx.beginPath();
    for (let x = -40; x <= w + 40; x += 28) {
      const nx = x / w;
      const wave1 = Math.sin(nx * Math.PI * 2.1 + i * 0.24) * 34;
      const wave2 = Math.cos(nx * Math.PI * 4.2 - i * 0.14) * 14;
      const slope = -nx * 140 + 70;
      const y = baseY + wave1 + wave2 + slope;
      if (x === -40) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Secondary subtle concentric contour rings in upper-left & lower-left
  ctx.strokeStyle = 'rgba(215, 245, 238, 0.04)';
  ctx.lineWidth = 1.6;
  for (let r = 80; r <= 420; r += 52) {
    ctx.beginPath();
    ctx.ellipse(w * 0.14, h * 0.24, r * 1.35, r * 0.85, -0.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a bright, clean stylized tile floor with thin seam lines,
 * crisp dark-outlined intersection diamonds (◆), and subtle warm grain speckles.
 * Texture covers 2x2 tiles (each tile = 128px on a 256px canvas).
 */
export function getFloorTexture(biomeId, baseHex, accentHex, groutHex, diamondHex = '#9c6b35') {
  const key = `floor_${biomeId}_v3`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 256;
  const tiles = 2;
  const step = size / tiles;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Base fill
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle checkerboard tone variation between adjacent tiles
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? baseHex : accentHex;
      ctx.fillRect(x * step, y * step, step, step);
    }
  }

  if (biomeId === 'olympus') {
    // Delicate classical Carrara marble veining + subtle Olympic gold inner frieze frame
    ctx.strokeStyle = groutHex;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 2.0;
    const veins = [
      [18, 28, 62, 54, 108, 42],
      [148, 86, 186, 56, 236, 74],
      [24, 198, 72, 168, 114, 184],
      [152, 160, 196, 196, 238, 178],
    ];
    for (const [x0, y0, x1, y1, x2, y2] of veins) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x1, y1, x2, y2);
      ctx.stroke();
    }
    ctx.strokeStyle = diamondHex;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1.6;
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        ctx.strokeRect(x * step + 10, y * step + 10, step - 20, step - 20);
      }
    }
    ctx.globalAlpha = 1.0;
  } else {
    // Minimal tiny surface pebbles / grain dashes inside tiles (organic warmth)
    ctx.fillStyle = groutHex;
    ctx.globalAlpha = 0.28;
    const dots = [
      [32, 46, 6, 4], [92, 82, 5, 4], [174, 38, 7, 4],
      [216, 98, 5, 4], [54, 178, 6, 4], [104, 214, 5, 3],
      [164, 166, 6, 4], [224, 218, 5, 4],
    ];
    for (const [dx, dy, dw, dh] of dots) {
      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, dh, 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
  }

  // Clean subtle seam lines along tile boundaries (x = 0, 128; y = 0, 128)
  ctx.strokeStyle = groutHex;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2.5;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  ctx.globalAlpha = 1.0;

  // Signature small dark-accent diamonds (◆) centered on every grid vertex (wraps seamlessly!)
  const drawDiamond = (cx, cy, r) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fillStyle = diamondHex;
    ctx.fill();
    ctx.strokeStyle = '#1b2633';
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.globalAlpha = 1.0;
  };

  for (let gy = 0; gy <= tiles; gy++) {
    for (let gx = 0; gx <= tiles; gx++) {
      drawDiamond(gx * step, gy * step, 9.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a clean flat stylized wall-side shading texture (subtle top highlight + bottom shadow).
 */
export function getWallTexture(biomeId, topHex, sideHex, trimHex) {
  const key = `wall_${biomeId}_v2`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = sideHex;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle horizontal bevel band near top
  ctx.fillStyle = topHex;
  ctx.fillRect(0, 0, 128, 22);
  ctx.fillStyle = trimHex;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(0, 22, 128, 6);
  ctx.globalAlpha = 1;

  // Clean bottom shadow anchor
  ctx.fillStyle = 'rgba(20, 28, 40, 0.22)';
  ctx.fillRect(0, 102, 128, 26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates clean flat stylized crate face texture (backup/UV enhancement).
 */
export function getCrateTexture() {
  const key = 'crate_mythic_v2';
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#9e5c2e';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#b46d39';
  ctx.fillRect(14, 14, 100, 100);

  // Subtle plank seam
  ctx.strokeStyle = 'rgba(30, 18, 10, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(14, 64);
  ctx.lineTo(114, 64);
  ctx.stroke();

  // Warm tan outer trim frame
  ctx.strokeStyle = '#dfb05a';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 114, 114);

  // Single bold diagonal plank brace (matching reference crates)
  ctx.strokeStyle = '#dfb05a';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(16, 112);
  ctx.lineTo(112, 16);
  ctx.stroke();

  // Crisp dark navy outline framing the crate
  ctx.strokeStyle = '#1b2633';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates flat turquoise water / mystic spore pool / molten magma texture
 * with clean minimal horizontal ripple dashes.
 */
export function getHazardTexture(biomeId, colA, colB, highlight) {
  const key = `hazard_${biomeId}_v2`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, colA);
  grad.addColorStop(0.55, colB);
  grad.addColorStop(1, colA);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp flat horizontal ripple dashes (clean cartoon water aesthetic)
  ctx.fillStyle = highlight;
  const ripples = [
    [28, 44, 48, 7], [148, 56, 36, 7],
    [82, 112, 58, 7], [192, 124, 34, 6],
    [22, 178, 42, 7], [126, 192, 54, 7],
    [198, 228, 38, 6], [62, 236, 32, 6],
  ];
  for (const [rx, ry, rw, rh] of ripples) {
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, rh / 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Creates a crisp circular stylized ground rune / glow ring texture.
 */
export function getRuneRingTexture(colorHex = '#ffd15c') {
  const key = `rune_${colorHex}_v2`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const cx = 64;
  const cy = 64;
  const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 60);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.06)');
  grad.addColorStop(0.84, colorHex);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Crisp segmented mythic ring dashes
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, 50, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates the signature flat sticker ground-disc under characters (tinted fill + crisp dark navy border).
 */
export function getFootRingTexture(fillHex = '#f6e7c1', borderHex = '#1b2633') {
  const key = `footring_${fillHex}_${borderHex}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const cx = 64;
  const cy = 64;

  // Translucent inner fill
  ctx.beginPath();
  ctx.arc(cx, cy, 54, 0, Math.PI * 2);
  ctx.fillStyle = fillHex;
  ctx.globalAlpha = 0.42;
  ctx.fill();

  // Solid crisp colored band
  ctx.globalAlpha = 0.92;
  ctx.lineWidth = 10;
  ctx.strokeStyle = fillHex;
  ctx.beginPath();
  ctx.arc(cx, cy, 50, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp dark navy outer & inner comic edge
  ctx.globalAlpha = 1.0;
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = borderHex;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates Aurelius A3 ("Heraldo del Crepúsculo") Twilight Fury ground aura:
 * Deep translucent royal-purple energy disc with 12 razor-sharp interior magenta-violet
 * energy spikes framed by a crisp molten-gold outer border ring (high contrast on all floors!).
 */
export function getTwilightFuryAuraTexture() {
  const key = 'a3_twilight_fury_aura_v1';
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // 1) Deep rich violet-purple inner field (never washes out to flat white/yellow!)
  const radGrad = ctx.createRadialGradient(cx, cy, 16, cx, cy, 114);
  radGrad.addColorStop(0, 'rgba(88, 28, 135, 0.22)');
  radGrad.addColorStop(0.55, 'rgba(126, 34, 206, 0.42)');
  radGrad.addColorStop(0.84, 'rgba(168, 85, 247, 0.56)');
  radGrad.addColorStop(0.95, 'rgba(245, 184, 65, 0.40)');
  radGrad.addColorStop(1, 'rgba(245, 184, 65, 0)');
  ctx.fillStyle = radGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 116, 0, Math.PI * 2);
  ctx.fill();

  // 2) 12 Sharp jagged radiant purple-magenta inner spikes pointing outward to the golden rim!
  const spikes = 12;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const ang = (i / (spikes * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? 102 : 66;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(192, 38, 211, 0.52)';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#e879f9';
  ctx.stroke();
  ctx.restore();

  // 3) Inner secondary star-ring in bright amethyst-violet
  ctx.beginPath();
  ctx.arc(cx, cy, 64, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(232, 121, 249, 0.82)';
  ctx.setLineDash([14, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4) Crisp Molten-Gold outer imperial border ring + dark eclipse trim
  ctx.beginPath();
  ctx.arc(cx, cy, 112, 0, Math.PI * 2);
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#1b1128';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 112, 0, Math.PI * 2);
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = '#f5b841';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 106, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffdf7a';
  ctx.stroke();

  // 8 small golden eclipse diamond ticks on outer rim
  ctx.fillStyle = '#ffdf7a';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(0, 4.5);
    ctx.lineTo(-7, 0);
    ctx.lineTo(0, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates Aurelius P3 ("Emperador del Eclipse Imperial") Imperial Throne Mandala ground seal:
 * Ornate 8-pointed champagne-gold & blazing scarlet-ruby royal compass star inside twin
 * engraved geometric rings with arcane imperial glyphs and ruby diamond vertices!
 */
export function getImperialMandalaTexture(intense = false) {
  const key = `p3_imperial_mandala_${intense ? 'fury' : 'idle'}_v1`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // 1) Translucent scarlet-obsidian royal throne floor tint
  const bg = ctx.createRadialGradient(cx, cy, 14, cx, cy, 118);
  bg.addColorStop(0, intense ? 'rgba(185, 28, 56, 0.34)' : 'rgba(127, 29, 46, 0.22)');
  bg.addColorStop(0.62, intense ? 'rgba(225, 29, 72, 0.42)' : 'rgba(159, 18, 57, 0.28)');
  bg.addColorStop(0.88, intense ? 'rgba(242, 207, 126, 0.42)' : 'rgba(242, 207, 126, 0.24)');
  bg.addColorStop(1, 'rgba(242, 207, 126, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, Math.PI * 2);
  ctx.fill();

  // 2) Twin concentric champagne-gold imperial throne rings
  ctx.strokeStyle = '#1b111c';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = intense ? '#ffe8a3' : '#f2cf7e';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#ff3855';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();

  // 3) 8-pointed Imperial Compass Star (exact match to P3 bottom-right Mandala!)
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const isOuter = i % 2 === 0;
    const r = isOuter ? (i % 4 === 0 ? 120 : 110) : 72;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = intense ? 'rgba(255, 56, 85, 0.34)' : 'rgba(181, 36, 59, 0.24)';
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = '#ffe8a3';
  ctx.stroke();
  ctx.restore();

  // 4) Inner engraved geometric octagon + dashed arcane rune circle
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = cx + Math.cos(a) * 72;
    const y = cy + Math.sin(a) * 72;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#f2cf7e';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.strokeStyle = intense ? '#ff6b81' : '#f2cf7e';
  ctx.stroke();
  ctx.setLineDash([]);

  // 5) 8 Ruby-Gold Cardinal Diamond Gems around outer mandala ring!
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 94, cy + Math.sin(a) * 94);
    ctx.rotate(a);
    ctx.fillStyle = '#ffe8a3';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 0);
    ctx.lineTo(0, -5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff3855';
    ctx.beginPath();
    ctx.moveTo(4.5, 0);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-4.5, 0);
    ctx.lineTo(0, -2.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates Aurelius P1 ("Soberano de Porcelana y Rubí") Crimson Corona Mandala ground seal:
 * Luminous rose-gold & molten ruby ornate royal filigree compass ring with 8 radiant lotus-diamond arcs
 * and crystalline ruby vertices matching the Ascended P1 rear-view VFX seal!
 */
export function getPorcelainRubyMandalaTexture(intense = false) {
  const key = `p1_porcelain_ruby_mandala_${intense ? 'fury' : 'idle'}_v1`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // 1) Radiant translucent crimson-ruby & rose-gold floor glow (crisp on every biome floor!)
  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 120);
  bg.addColorStop(0, intense ? 'rgba(255, 74, 104, 0.36)' : 'rgba(196, 30, 58, 0.24)');
  bg.addColorStop(0.55, intense ? 'rgba(255, 56, 85, 0.44)' : 'rgba(220, 42, 74, 0.30)');
  bg.addColorStop(0.84, intense ? 'rgba(255, 214, 138, 0.48)' : 'rgba(246, 200, 118, 0.28)');
  bg.addColorStop(1, 'rgba(255, 214, 138, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  // 2) Outer rose-gold rim with dark imperial ink contrast outline
  ctx.strokeStyle = '#241118';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = intense ? '#fff0c4' : '#f7cf78';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.stroke();

  // Inner luminous ruby ring
  ctx.strokeStyle = '#ff4d6d';
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.arc(cx, cy, 92, 0, Math.PI * 2);
  ctx.stroke();

  // 3) 8 Ornate Porcelain-Gold & Ruby Filigree Petals + Compass Star
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const isOuter = i % 2 === 0;
    const r = isOuter ? (i % 4 === 0 ? 120 : 108) : 68;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = intense ? 'rgba(255, 82, 112, 0.36)' : 'rgba(205, 36, 68, 0.24)';
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = '#ffdf94';
  ctx.stroke();
  ctx.restore();

  // 4) Inner golden floral filigree ring + porcelain ivory rune circle
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const aNext = ((i + 1) / 8) * Math.PI * 2;
    const midA = (a + aNext) * 0.5;
    const x1 = cx + Math.cos(a) * 62;
    const y1 = cy + Math.sin(a) * 62;
    const cxCtrl = cx + Math.cos(midA) * 86;
    const cyCtrl = cy + Math.sin(midA) * 86;
    const x2 = cx + Math.cos(aNext) * 62;
    const y2 = cy + Math.sin(aNext) * 62;
    if (i === 0) ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cxCtrl, cyCtrl, x2, y2);
  }
  ctx.closePath();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#fff3d6';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.lineWidth = 3.0;
  ctx.setLineDash([10, 7]);
  ctx.strokeStyle = '#ff9cb0';
  ctx.stroke();
  ctx.setLineDash([]);

  // 5) 8 Faceted Ruby-Porcelain Diamond Jewels around the crown ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 100, cy + Math.sin(a) * 100);
    ctx.rotate(a);
    ctx.fillStyle = '#fff0c4';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(0, 5.5);
    ctx.lineTo(-9, 0);
    ctx.lineTo(0, -5.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff3b58';
    ctx.beginPath();
    ctx.moveTo(5.2, 0);
    ctx.lineTo(0, 3.2);
    ctx.lineTo(-5.2, 0);
    ctx.lineTo(0, -3.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates Seleneira S1 ("Sacerdotisa de la Luna Negra") Lunar Phases Floor Mandala:
 * Deep starry violet-obsidian arcane seal bordered by double lunar-gold rings and
 * 8 distinct glowing golden Moon Phases (Full, Gibbous, Quarter, Crescent, New) matching S1 Rear View!
 */
export function getBlackMoonMandalaTexture(intense = false) {
  const key = `s1_black_moon_mandala_${intense ? 'beam' : 'idle'}_v1`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // 1) Radiant starry abyssal-indigo & luminous amethyst ground aura
  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 120);
  grad.addColorStop(0, intense ? 'rgba(233, 213, 255, 0.42)' : 'rgba(192, 132, 252, 0.24)');
  grad.addColorStop(0.50, intense ? 'rgba(147, 51, 234, 0.48)' : 'rgba(88, 28, 135, 0.34)');
  grad.addColorStop(0.84, intense ? 'rgba(245, 196, 81, 0.40)' : 'rgba(192, 132, 252, 0.32)');
  grad.addColorStop(1, 'rgba(245, 196, 81, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  // 2) Inner luminous lavender & lunar-gold concentric ritual rings
  ctx.beginPath();
  ctx.arc(cx, cy, 70, 0, Math.PI * 2);
  ctx.lineWidth = intense ? 4.5 : 3.2;
  ctx.strokeStyle = '#e9d5ff';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.lineWidth = intense ? 3.2 : 2.2;
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.85)';
  ctx.setLineDash([12, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3) Outer gilded lunar-phase track ring with crisp dark ink contrast
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#161026';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = intense ? '#ffe89e' : '#f5c451';
  ctx.stroke();

  // 4) 8 Distinct Golden Moon Phases orbiting the outer ring (exact S1 Rear View!)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const mx = cx + Math.cos(a) * 100;
    const my = cy + Math.sin(a) * 100;
    const r = 10.5;
    ctx.save();
    ctx.translate(mx, my);
    // Dark obsidian medallion backing + crisp gold bezel
    ctx.beginPath();
    ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = '#18102e';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#ffe38f';
    ctx.stroke();

    // Moon phase illumination (0=Full, 1/7=Gibbous, 2/6=Quarter, 3/5=Crescent, 4=Black Moon Eclipse!)
    if (i === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fff0b3';
      ctx.fill();
    } else if (i === 4) {
      // Black Moon Eclipse (dark center with radiant amethyst-gold corona ring)
      ctx.beginPath();
      ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
      ctx.fillStyle = '#140b24';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#c084fc';
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#ffe38f';
      ctx.fillRect(-r, -r, r * 2, r * 2);
      const side = i < 4 ? 1 : -1;
      const shift = i === 1 || i === 7 ? 0.56 : i === 2 || i === 6 ? 0.0 : -0.45;
      ctx.beginPath();
      ctx.arc(side * (r * (0.95 + shift)), 0, r * 0.96, 0, Math.PI * 2);
      ctx.fillStyle = '#1a1130';
      ctx.fill();
    }
    ctx.restore();
  }

  // 5) 4-point lunar stars sparkling around inner seal
  ctx.fillStyle = '#fff5cc';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const sx = cx + Math.cos(a) * 56;
    const sy = cy + Math.sin(a) * 56;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 6);
    ctx.lineTo(sx + 2, sy - 2);
    ctx.lineTo(sx + 6, sy);
    ctx.lineTo(sx + 2, sy + 2);
    ctx.lineTo(sx, sy + 6);
    ctx.lineTo(sx - 2, sy + 2);
    ctx.lineTo(sx - 6, sy);
    ctx.lineTo(sx - 2, sy - 2);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates Nyxario N1 ("Asesino de la Corona Umbría") swirling magenta-gold Umbral Flame Ground Seal:
 * - Deep violet-obsidian vortex aura ringed by interlocking rose-magenta & champagne-gold flame ribbons
 * - 6 curved shadow-crescent rune flares + sparkling rose-white embers around the perimeter
 * Exact match to N1 Ascended Back View (`nyxario_prop_n1_1798472781416.jpg`)!
 */
export function getUmbralCoronaMandalaTexture(intense = false) {
  const key = `umbral_corona_mandala_${intense ? 'cast' : 'idle'}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // 1) Deep violet-magenta radial shadow base glow
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 122);
  grad.addColorStop(0, intense ? 'rgba(236, 72, 153, 0.34)' : 'rgba(26, 12, 42, 0.56)');
  grad.addColorStop(0.55, intense ? 'rgba(244, 114, 182, 0.24)' : 'rgba(130, 32, 115, 0.28)');
  grad.addColorStop(0.84, 'rgba(245, 196, 81, 0.16)');
  grad.addColorStop(1, 'rgba(18, 10, 30, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  // 2) Swirling rose-magenta & golden flame ribbons (3 sweeping arcs matching N1 Back View!)
  for (let i = 0; i < 3; i++) {
    const startA = (i / 3) * Math.PI * 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 98, startA, startA + Math.PI * 0.56);
    ctx.lineWidth = intense ? 11 : 8;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.88)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 102, startA + 0.14, startA + Math.PI * 0.46);
    ctx.lineWidth = intense ? 5.5 : 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffe596';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 80, startA + 0.52, startA + Math.PI * 0.92);
    ctx.lineWidth = intense ? 6.5 : 4.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.72)';
    ctx.stroke();
    ctx.restore();
  }

  // 3) Crisp inner double eclipse ring
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.78)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.lineWidth = 2.0;
  ctx.strokeStyle = 'rgba(236, 72, 153, 0.65)';
  ctx.stroke();

  // 4) 6 Sharp Shadow-Flame Spikes + Sparkling Rose-Gold Diamond Embers!
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -118);
    ctx.lineTo(7, -96);
    ctx.lineTo(0, -86);
    ctx.lineTo(-7, -96);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#ffe596' : '#ff7bc4';
    ctx.fill();
    ctx.restore();

    const sa = a + Math.PI / 6;
    const sx = cx + Math.cos(sa) * 74;
    const sy = cy + Math.sin(sa) * 74;
    ctx.fillStyle = '#fff0fa';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 5.5);
    ctx.lineTo(sx + 2, sy - 2);
    ctx.lineTo(sx + 5.5, sy);
    ctx.lineTo(sx + 2, sy + 2);
    ctx.lineTo(sx, sy + 5.5);
    ctx.lineTo(sx - 2, sy + 2);
    ctx.lineTo(sx - 5.5, sy);
    ctx.lineTo(sx - 2, sy - 2);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates Vulkanox V1 ("Titán de la Corona Solar") swirling Solar-Amber & Eclipse-Violet Ground Seal:
 * - Deep volcanic eclipsed violet-obsidian core ringed with blazing solar-amber fire & champagne-gold arcs
 * - 12 radiating solar-corona flare spikes + double gilded eclipse rings + glowing embers
 * Used both as Vulkanox's Ascended Floor Mandala (`intense = false`) AND Solar Corona Suelo Ardiente craters (`intense = true`)!
 */
export function getSolarCoronaMandalaTexture(intense = false) {
  const key = `solar_corona_mandala_${intense ? 'crater' : 'idle'}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // 1) Volcanic eclipsed black-sun & violet-amber radial aura
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 124);
  grad.addColorStop(0, intense ? 'rgba(255, 146, 36, 0.54)' : 'rgba(22, 11, 36, 0.68)');
  grad.addColorStop(0.42, intense ? 'rgba(255, 110, 28, 0.38)' : 'rgba(168, 85, 247, 0.28)');
  grad.addColorStop(0.76, intense ? 'rgba(168, 85, 247, 0.32)' : 'rgba(255, 152, 42, 0.24)');
  grad.addColorStop(1, 'rgba(18, 10, 30, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  // 2) Swirling Solar-Amber & Eclipse-Violet Corona Flame Ribbons
  for (let i = 0; i < 4; i++) {
    const startA = (i / 4) * Math.PI * 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 98, startA, startA + Math.PI * 0.44);
    ctx.lineWidth = intense ? 12 : 8.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 146, 36, 0.90)' : 'rgba(168, 85, 247, 0.86)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 102, startA + 0.1, startA + Math.PI * 0.36);
    ctx.lineWidth = intense ? 5.5 : 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffe596';
    ctx.stroke();
    ctx.restore();
  }

  // 3) Crisp double gilded eclipse ring + inner black-sun corona band
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.lineWidth = intense ? 5.0 : 3.5;
  ctx.strokeStyle = '#ffcf54';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.lineWidth = intense ? 3.5 : 2.4;
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
  ctx.stroke();

  // 4) 12 Alternating Solar-Corona Spikes & Glowing Embers!
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, isMajor ? -120 : -106);
    ctx.lineTo(isMajor ? 7.5 : 5, -86);
    ctx.lineTo(0, -76);
    ctx.lineTo(isMajor ? -7.5 : -5, -86);
    ctx.closePath();
    ctx.fillStyle = isMajor ? '#ffe596' : '#c084fc';
    ctx.fill();
    ctx.restore();
  }

  if (intense) {
    // Cracked magma fissures radiating across the crater floor!
    ctx.strokeStyle = 'rgba(255, 229, 150, 0.82)';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16);
      ctx.lineTo(cx + Math.cos(a + 0.14) * 44, cy + Math.sin(a + 0.14) * 44);
      ctx.lineTo(cx + Math.cos(a - 0.08) * 68, cy + Math.sin(a - 0.08) * 68);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a luminous 512x512 Solar Eclipse Corona Halo aura & curved plasma-wisp texture
 * for Vulkanox V1 ("Titán de la Corona Solar")!
 * Features an incandescent white-gold inner eclipse rim, flowing solar-amber corona flames,
 * ethereal violet-magenta outer plasma wisps, and delicate orbiting stardust sparks.
 */
export function getSolarEclipseHaloTexture() {
  const key = 'solar_eclipse_halo_plasma_512';
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // 1) Radiant Eclipse Corona Radial Bloom (hollow pitch-transparent center -> white-gold ring -> fiery amber -> violet outer glow)
  const bloom = ctx.createRadialGradient(cx, cy, 98, cx, cy, 246);
  bloom.addColorStop(0.0, 'rgba(10, 4, 20, 0.0)');
  bloom.addColorStop(0.14, 'rgba(255, 248, 214, 0.96)');
  bloom.addColorStop(0.24, 'rgba(255, 198, 76, 0.88)');
  bloom.addColorStop(0.46, 'rgba(255, 126, 30, 0.56)');
  bloom.addColorStop(0.70, 'rgba(180, 62, 232, 0.36)');
  bloom.addColorStop(0.88, 'rgba(139, 52, 224, 0.14)');
  bloom.addColorStop(1.0, 'rgba(24, 10, 42, 0.0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(cx, cy, 246, 0, Math.PI * 2);
  ctx.fill();

  // 2) 16 Sweeping Curved Solar-Flame Corona Wisps (amber -> fuchsia-violet outer licking tips, tallest at 12 o'clock!)
  const wispCount = 16;
  for (let i = 0; i < wispCount; i++) {
    const angle = -Math.PI / 2 + (i / wispCount) * Math.PI * 2;
    const isTop = i === 0;
    const isMajor = i % 2 === 0;
    const len = isTop ? 132 : isMajor ? 104 : 78;
    const baseW = isTop ? 26 : isMajor ? 20 : 14;
    const curl = (i % 2 === 0 ? 1 : -1) * (isTop ? 0 : 12);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Outer violet-magenta plasma wisp halo
    const vGrad = ctx.createLinearGradient(108, 0, 114 + len, 0);
    vGrad.addColorStop(0.0, 'rgba(255, 190, 70, 0.85)');
    vGrad.addColorStop(0.45, 'rgba(244, 104, 52, 0.72)');
    vGrad.addColorStop(0.80, 'rgba(186, 68, 246, 0.52)');
    vGrad.addColorStop(1.0, 'rgba(147, 51, 234, 0.0)');
    ctx.fillStyle = vGrad;
    ctx.beginPath();
    ctx.moveTo(106, -baseW);
    ctx.quadraticCurveTo(116 + len * 0.52, -baseW * 0.58 + curl, 116 + len, curl * 0.65);
    ctx.quadraticCurveTo(116 + len * 0.52, baseW * 0.58 + curl, 106, baseW);
    ctx.closePath();
    ctx.fill();

    // Inner incandescent white-gold solar tongue
    const gGrad = ctx.createLinearGradient(108, 0, 110 + len * 0.68, 0);
    gGrad.addColorStop(0.0, 'rgba(255, 252, 228, 0.96)');
    gGrad.addColorStop(0.55, 'rgba(255, 210, 96, 0.82)');
    gGrad.addColorStop(1.0, 'rgba(255, 146, 36, 0.0)');
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.moveTo(108, -baseW * 0.52);
    ctx.quadraticCurveTo(114 + len * 0.36, -baseW * 0.24 + curl * 0.45, 112 + len * 0.70, curl * 0.35);
    ctx.quadraticCurveTo(114 + len * 0.36, baseW * 0.24 + curl * 0.45, 108, baseW * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 3) Razor-Sharp Incandescent Eclipse Corona Ring Rim (white-gold diamond ring!)
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(255, 248, 216, 0.96)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255, 168, 52, 0.72)';
  ctx.stroke();

  // 4) Delicate Floating Corona Embers & Starlight Sparks orbiting the eclipse
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.13;
    const r = 152 + ((i * 37) % 66);
    const ex = cx + Math.cos(a) * r;
    const ey = cy + Math.sin(a) * r;
    const rad = i % 3 === 0 ? 4.2 : 2.6;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 244, 198, 0.92)' : i % 3 === 1 ? 'rgba(216, 180, 254, 0.86)' : 'rgba(255, 168, 52, 0.85)';
    ctx.beginPath();
    ctx.arc(ex, ey, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates an imposing 512x512 painted Volcanic Basalt & Solar Eclipse Caldera texture
 * exclusively for Vulkanox's Ability Megabomb Crater ("Caldera del Eclipse Solar"):
 * Shattered obsidian-basalt crust split by 12 glowing lava-gold & royal-violet magma fissures,
 * double solar-corona rune rings, and a blazing pitch-black eclipsed sun core in the pit!
 */
export function getSolarCalderaEclipseTexture() {
  const key = 'solar_caldera_eclipse_512';
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // 1) Deep Shattered Volcanic Obsidian & Royal-Violet Abyssal Caldera Base
  const baseGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 246);
  baseGrad.addColorStop(0.0, 'rgba(10, 3, 20, 0.98)');
  baseGrad.addColorStop(0.28, 'rgba(34, 10, 48, 0.94)');
  baseGrad.addColorStop(0.58, 'rgba(66, 18, 56, 0.84)');
  baseGrad.addColorStop(0.80, 'rgba(218, 86, 22, 0.64)');
  baseGrad.addColorStop(0.92, 'rgba(168, 85, 247, 0.42)');
  baseGrad.addColorStop(1.0, 'rgba(20, 6, 36, 0.0)');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 246, 0, Math.PI * 2);
  ctx.fill();

  // 2) 12 Jagged Glowing Molten Magma & Violet-Plasma Fissure Cracks radiating across shattered basalt!
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const len = isMajor ? 228 : 186;
    const perp = a + Math.PI / 2;
    const jag1 = (i % 2 === 0 ? 1 : -1) * 14;
    const jag2 = (i % 2 === 0 ? -1 : 1) * 16;

    const p0x = cx + Math.cos(a) * 52;
    const p0y = cy + Math.sin(a) * 52;
    const p1x = cx + Math.cos(a) * (len * 0.44) + Math.cos(perp) * jag1;
    const p1y = cy + Math.sin(a) * (len * 0.44) + Math.sin(perp) * jag1;
    const p2x = cx + Math.cos(a) * (len * 0.74) + Math.cos(perp) * jag2;
    const p2y = cy + Math.sin(a) * (len * 0.74) + Math.sin(perp) * jag2;
    const p3x = cx + Math.cos(a) * len;
    const p3y = cy + Math.sin(a) * len;

    // Outer molten orange / royal-amethyst glow
    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.lineTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.lineTo(p3x, p3y);
    ctx.lineWidth = isMajor ? 14 : 9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isMajor ? 'rgba(255, 128, 24, 0.78)' : 'rgba(168, 85, 247, 0.72)';
    ctx.stroke();

    // Inner incandescent white-gold magma heart
    ctx.lineWidth = isMajor ? 5.5 : 3.5;
    ctx.strokeStyle = isMajor ? 'rgba(255, 242, 188, 0.95)' : 'rgba(233, 213, 255, 0.90)';
    ctx.stroke();
  }

  // 3) Double Concentric Volcanic Solar-Eclipse Rune Rings & Jagged Flame Teeth
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ff9224';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 212, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffe89c';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 152, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.90)';
  ctx.stroke();

  // 16 Solar Corona Flame Spikes around the outer volcanic ring!
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r0 = 194;
    const r1 = i % 2 === 0 ? 244 : 230;
    const w = i % 2 === 0 ? 0.085 : 0.055;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - w) * r0, cy + Math.sin(a - w) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a + w) * r0, cy + Math.sin(a + w) * r0);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#ffd15c' : '#c084fc';
    ctx.fill();
  }

  // 4) Blazing Central Total Solar Eclipse Caldera Pit (pitch-black sun core + molten white-gold diamond ring!)
  const pitGlow = ctx.createRadialGradient(cx, cy, 42, cx, cy, 128);
  pitGlow.addColorStop(0.0, 'rgba(255, 246, 200, 0.96)');
  pitGlow.addColorStop(0.35, 'rgba(255, 146, 36, 0.85)');
  pitGlow.addColorStop(0.75, 'rgba(168, 85, 247, 0.45)');
  pitGlow.addColorStop(1.0, 'rgba(20, 6, 36, 0.0)');
  ctx.fillStyle = pitGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, 128, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 64, 0, Math.PI * 2);
  ctx.fillStyle = '#090212';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#fff5cc';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#ff9224';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a 256x512 seamless feathered vertical shadow-flame vortex texture for Nyxario's
 * "Ruptura de la Corona Umbría" cast cyclone & shadow-rift spire:
 * Fades cleanly to 0% alpha at the top 24% and bottom 10% (ZERO hard blunt cylinder rim!)
 * while painting swirling obsidian-plum flames, rose-magenta crescent filaments, and gold sparks.
 */
export function getUmbralPillarVeilTexture() {
  const key = 'umbral_pillar_veil_256x512';
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // 1) Soft vertical obsidian-violet flame veil fading to 0% alpha at top and base
  const veilGrad = ctx.createLinearGradient(0, 0, 0, h);
  veilGrad.addColorStop(0.00, 'rgba(18, 4, 34, 0.0)');
  veilGrad.addColorStop(0.24, 'rgba(42, 8, 72, 0.0)');
  veilGrad.addColorStop(0.46, 'rgba(56, 12, 92, 0.48)');
  veilGrad.addColorStop(0.72, 'rgba(30, 6, 54, 0.72)');
  veilGrad.addColorStop(0.90, 'rgba(16, 4, 30, 0.54)');
  veilGrad.addColorStop(1.00, 'rgba(12, 2, 24, 0.0)');
  ctx.fillStyle = veilGrad;
  ctx.fillRect(0, 0, w, h);

  // 2) 10 Jagged Rising Shadow-Flame Tongues (wrapping horizontally across U for seamless cylinder!)
  for (let i = 0; i < 10; i++) {
    const baseX = (i / 10) * w + 12;
    const tipY = 58 + (i % 3) * 44;
    const lean = (i % 2 === 0 ? 1 : -1) * 28;
    const halfW = 14 + (i % 2) * 8;

    for (const shift of [-w, 0, w]) {
      const bx = baseX + shift;
      const g = ctx.createLinearGradient(bx, h * 0.96, bx + lean, tipY);
      g.addColorStop(0.0, 'rgba(20, 4, 38, 0.0)');
      g.addColorStop(0.18, i % 2 === 0 ? 'rgba(190, 24, 130, 0.82)' : 'rgba(116, 28, 168, 0.78)');
      g.addColorStop(0.60, i % 2 === 0 ? 'rgba(236, 72, 153, 0.88)' : 'rgba(255, 198, 112, 0.86)');
      g.addColorStop(0.86, 'rgba(255, 232, 160, 0.76)');
      g.addColorStop(1.0, 'rgba(255, 232, 160, 0.0)');

      ctx.beginPath();
      ctx.moveTo(bx - halfW, h * 0.94);
      ctx.bezierCurveTo(bx - halfW * 0.7, h * 0.62, bx + lean * 0.6 - 8, h * 0.36, bx + lean, tipY);
      ctx.bezierCurveTo(bx + lean * 0.5 + 10, h * 0.38, bx + halfW * 0.9, h * 0.66, bx + halfW, h * 0.94);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    }
  }

  // 3) Swirling Diagonal Champagne-Gold & Rose Energy Filaments
  for (let s = 0; s < 6; s++) {
    const sx = (s / 6) * w;
    for (const shift of [-w, 0, w]) {
      const x0 = sx + shift;
      const lg = ctx.createLinearGradient(x0, h * 0.92, x0 + 64, h * 0.18);
      lg.addColorStop(0.0, 'rgba(255, 224, 130, 0.0)');
      lg.addColorStop(0.25, s % 2 === 0 ? 'rgba(255, 229, 150, 0.90)' : 'rgba(255, 138, 208, 0.85)');
      lg.addColorStop(0.75, 'rgba(255, 240, 190, 0.70)');
      lg.addColorStop(1.0, 'rgba(255, 240, 190, 0.0)');
      ctx.beginPath();
      ctx.moveTo(x0, h * 0.92);
      ctx.bezierCurveTo(x0 + 28, h * 0.68, x0 + 18, h * 0.42, x0 + 64, h * 0.18);
      ctx.lineWidth = s % 2 === 0 ? 4.0 : 2.8;
      ctx.lineCap = 'round';
      ctx.strokeStyle = lg;
      ctx.stroke();
    }
  }

  // 4) Soft top & bottom alpha mask guarantee (0% alpha at y=0..48 and y=492..512)
  ctx.globalCompositeOperation = 'destination-in';
  const maskGrad = ctx.createLinearGradient(0, 0, 0, h);
  maskGrad.addColorStop(0.00, 'rgba(255,255,255,0.0)');
  maskGrad.addColorStop(0.16, 'rgba(255,255,255,0.55)');
  maskGrad.addColorStop(0.28, 'rgba(255,255,255,1.0)');
  maskGrad.addColorStop(0.88, 'rgba(255,255,255,1.0)');
  maskGrad.addColorStop(1.00, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a 512x128 seamless scrolling high-contrast Celestial Railbeam texture for
 * Seleneira S1 ("Sacerdotisa de la Luna Negra" · Haz de la Luna Negra):
 * Deep indigo-obsidian outer border, blazing lunar-gold rail trims, swirling royal amethyst
 * & lavender plasma streams, twinkling 4-point starlight runes, and a pitch-black eclipsed void slit core!
 */
export function getBlackMoonBeamCoreTexture() {
  const key = 'black_moon_beam_core_512x128';
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 512;
  const h = 128;
  const cy = h / 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // 1) Cross-section high-contrast cosmic lunar plasma gradient (top->bottom = across beam width)
  const bandGrad = ctx.createLinearGradient(0, 0, 0, h);
  bandGrad.addColorStop(0.00, 'rgba(20, 6, 40, 0.0)');
  bandGrad.addColorStop(0.10, 'rgba(32, 10, 64, 0.86)');
  bandGrad.addColorStop(0.18, 'rgba(147, 51, 234, 0.96)');
  bandGrad.addColorStop(0.24, 'rgba(255, 227, 143, 0.98)'); // Upper lunar-gold rail!
  bandGrad.addColorStop(0.32, 'rgba(192, 132, 252, 0.96)');
  bandGrad.addColorStop(0.41, 'rgba(248, 236, 255, 0.98)'); // Inner diamond-white corona edge
  bandGrad.addColorStop(0.45, 'rgba(12, 3, 26, 0.99)');     // Pitch-black Black Moon void core slit!
  bandGrad.addColorStop(0.55, 'rgba(12, 3, 26, 0.99)');
  bandGrad.addColorStop(0.59, 'rgba(248, 236, 255, 0.98)');
  bandGrad.addColorStop(0.68, 'rgba(192, 132, 252, 0.96)');
  bandGrad.addColorStop(0.76, 'rgba(255, 227, 143, 0.98)'); // Lower lunar-gold rail!
  bandGrad.addColorStop(0.82, 'rgba(147, 51, 234, 0.96)');
  bandGrad.addColorStop(0.90, 'rgba(32, 10, 64, 0.86)');
  bandGrad.addColorStop(1.00, 'rgba(20, 6, 40, 0.0)');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, 0, w, h);

  // 2) Flowing Seamless Sine-Wave Amethyst & Gold Astral Current Filaments along U!
  for (let s = 0; s < 4; s++) {
    const isGold = s % 2 === 0;
    const amp = 16 + s * 6;
    const freq = (s % 2 === 0 ? 2 : 3) * Math.PI * 2;
    const ph = s * 1.4;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 6) {
      const u = x / w;
      const y = cy + Math.sin(u * freq + ph) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineWidth = isGold ? 4.2 : 5.5;
    ctx.strokeStyle = isGold ? 'rgba(255, 232, 160, 0.92)' : 'rgba(216, 180, 254, 0.78)';
    ctx.stroke();
  }

  // 3) Crisp Lunar Star-Diamonds & Crescent Glints embedded inside the plasma stream!
  for (let i = 0; i < 14; i++) {
    const sx = (i / 14) * w + 18;
    const sy = i % 2 === 0 ? cy - 22 - (i % 3) * 6 : cy + 22 + (i % 3) * 6;
    const sr = i % 3 === 0 ? 8.5 : 5.5;
    ctx.fillStyle = i % 2 === 0 ? '#fff5cc' : '#f3e8ff';
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr);
    ctx.lineTo(sx + sr * 0.35, sy - sr * 0.35);
    ctx.lineTo(sx + sr * 1.4, sy);
    ctx.lineTo(sx + sr * 0.35, sy + sr * 0.35);
    ctx.lineTo(sx, sy + sr);
    ctx.lineTo(sx - sr * 0.35, sy + sr * 0.35);
    ctx.lineTo(sx - sr * 1.4, sy);
    ctx.lineTo(sx - sr * 0.35, sy - sr * 0.35);
    ctx.closePath();
    ctx.fill();
  }

  // Center luminous ivory-gold hairline inside the pitch-black lunar void core
  ctx.fillStyle = 'rgba(255, 245, 204, 0.94)';
  ctx.fillRect(0, cy - 1.5, w, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a 512x128 lingering Astral Moon-Rift Floor Scorch Trail texture burned beneath
 * Seleneira S1's "Haz de la Luna Negra": charred starlit obsidian-indigo floor rift veined
 * with glowing lavender-amethyst moonlight cracks & golden lunar runes!
 */
export function getBlackMoonScorchTrailTexture() {
  const key = 'black_moon_scorch_trail_512x128';
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 512;
  const h = 128;
  const cy = h / 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // 1) Charred obsidian-indigo astral rift gouge across floor
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0.00, 'rgba(18, 6, 36, 0.0)');
  baseGrad.addColorStop(0.18, 'rgba(42, 12, 78, 0.56)');
  baseGrad.addColorStop(0.36, 'rgba(16, 4, 34, 0.88)');
  baseGrad.addColorStop(0.50, 'rgba(8, 2, 18, 0.95)');
  baseGrad.addColorStop(0.64, 'rgba(16, 4, 34, 0.88)');
  baseGrad.addColorStop(0.82, 'rgba(42, 12, 78, 0.56)');
  baseGrad.addColorStop(1.00, 'rgba(18, 6, 36, 0.0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // 2) Glowing Jagged Amethyst-Gold Moonlight Fracture Cracks running down the center!
  ctx.beginPath();
  ctx.moveTo(24, cy);
  for (let x = 44; x <= w - 24; x += 28) {
    const jitter = ((x * 37) % 19) - 9;
    ctx.lineTo(x, cy + jitter);
  }
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(168, 85, 247, 0.78)';
  ctx.stroke();

  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(255, 232, 160, 0.95)';
  ctx.stroke();

  // Branching lunar fissure sparks + scattered golden crescent runes
  for (let i = 1; i < 10; i++) {
    const bx = (i / 10) * w;
    const dir = i % 2 === 0 ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(bx, cy);
    ctx.lineTo(bx + 14, cy + dir * 24);
    ctx.lineTo(bx + 26, cy + dir * 36);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.82)';
    ctx.stroke();

    // Small glowing golden star mote beside each fracture
    const mx = bx + 20;
    const my = cy - dir * 26;
    ctx.fillStyle = 'rgba(255, 227, 143, 0.92)';
    ctx.beginPath();
    ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3) Soft fade-out mask at both horizontal ends (muzzle & impact tip)
  ctx.globalCompositeOperation = 'destination-in';
  const hMask = ctx.createLinearGradient(0, 0, w, 0);
  hMask.addColorStop(0.00, 'rgba(255,255,255,0.0)');
  hMask.addColorStop(0.08, 'rgba(255,255,255,1.0)');
  hMask.addColorStop(0.92, 'rgba(255,255,255,1.0)');
  hMask.addColorStop(1.00, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = hMask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a luminous 512x512 painted Shadow-Flame Wing Plume texture for Nyxario N1
 * ("Asesino de la Corona Umbría") matching `nyxario_prop_n1_1798472781416.jpg` 1-to-1!
 * Root sits on the left edge (u = 0.04, v = 0.56); organic swirling obsidian-violet shadow-fire
 * erupts diagonally upward & outward into blazing rose-magenta flames and warm peach-gold licking tips!
 */
export function getUmbralShadowFlameWingTexture() {
  const key = 'umbral_shadow_flame_wing_512';
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Helper to draw a flowing multi-tongue organic flame wing silhouette
  const drawWingShape = (inset = 0) => {
    const s = (x, y) => [x - inset * 0.45, y + inset * 0.20];
    ctx.beginPath();
    ctx.moveTo(...s(24, 244));
    // Sweeps under golden wing bone up to towering curved primary flame spire (top-right!)
    ctx.bezierCurveTo(...s(155, 198), ...s(310, 108), ...s(472, 34));
    // Curled inward lick into fiery notch 1
    ctx.bezierCurveTo(...s(426, 106), ...s(394, 144), ...s(328, 166));
    // Second sweeping billowing flame tongue flaring outward
    ctx.bezierCurveTo(...s(398, 178), ...s(452, 186), ...s(488, 208));
    // Curled fiery notch 2
    ctx.bezierCurveTo(...s(414, 246), ...s(364, 264), ...s(298, 276));
    // Third licking fire plume
    ctx.bezierCurveTo(...s(364, 294), ...s(408, 314), ...s(438, 344));
    // Fiery notch 3
    ctx.bezierCurveTo(...s(362, 360), ...s(322, 370), ...s(264, 376));
    // Fourth lower trailing flame lick
    ctx.bezierCurveTo(...s(310, 404), ...s(334, 424), ...s(348, 448));
    // Wavy smoky tattered lower shadow-flame hem returning to root
    ctx.bezierCurveTo(...s(268, 434), ...s(226, 412), ...s(192, 390));
    ctx.bezierCurveTo(...s(156, 420), ...s(128, 432), ...s(98, 436));
    ctx.bezierCurveTo(...s(76, 384), ...s(46, 340), ...s(20, 316));
    ctx.closePath();
  };

  // 1) Soft Ethereal Outer Rose-Gold Flame Aura Bloom (gives living glowing fire atmosphere!)
  ctx.save();
  ctx.filter = 'blur(12px)';
  const auraGrad = ctx.createLinearGradient(40, 310, 470, 80);
  auraGrad.addColorStop(0.0, 'rgba(126, 34, 206, 0.55)');
  auraGrad.addColorStop(0.45, 'rgba(236, 72, 153, 0.78)');
  auraGrad.addColorStop(0.82, 'rgba(255, 180, 96, 0.85)');
  auraGrad.addColorStop(1.0, 'rgba(255, 244, 198, 0.75)');
  drawWingShape(-8);
  ctx.fillStyle = auraGrad;
  ctx.fill();
  ctx.restore();

  // 2) Crisp Blazing Outer Flame Rim (Rose-Magenta -> Warm Peach-Gold -> Incandescent Champagne Tips!)
  const outerGrad = ctx.createLinearGradient(30, 320, 480, 60);
  outerGrad.addColorStop(0.0, '#7e22ce');
  outerGrad.addColorStop(0.32, '#db2777');
  outerGrad.addColorStop(0.65, '#ff5cb8');
  outerGrad.addColorStop(0.86, '#ffba6b');
  outerGrad.addColorStop(1.0, '#fff3c4');
  drawWingShape(0);
  ctx.fillStyle = outerGrad;
  ctx.fill();

  // Subtle dark comic ink edge framing ONLY the inner half so flame tips glow fiery & weightless!
  ctx.save();
  drawWingShape(0);
  const inkGrad = ctx.createLinearGradient(24, 300, 380, 120);
  inkGrad.addColorStop(0.0, 'rgba(18, 8, 28, 0.82)');
  inkGrad.addColorStop(0.55, 'rgba(72, 14, 62, 0.45)');
  inkGrad.addColorStop(1.0, 'rgba(255, 190, 100, 0.0)');
  ctx.lineWidth = 5;
  ctx.strokeStyle = inkGrad;
  ctx.stroke();
  ctx.restore();

  // 3) Deep Smoky Abyssal Obsidian-Violet Shadow-Fire Heart (inset smoothly inside the blazing rim!)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(32, 256);
  ctx.bezierCurveTo(148, 214, 274, 142, 396, 86);
  ctx.bezierCurveTo(354, 146, 324, 174, 268, 192);
  ctx.bezierCurveTo(324, 202, 368, 210, 404, 224);
  ctx.bezierCurveTo(340, 254, 302, 268, 246, 282);
  ctx.bezierCurveTo(298, 298, 332, 314, 356, 336);
  ctx.bezierCurveTo(286, 350, 248, 358, 198, 360);
  ctx.bezierCurveTo(222, 384, 238, 396, 246, 408);
  ctx.bezierCurveTo(186, 390, 152, 372, 120, 356);
  ctx.bezierCurveTo(88, 370, 62, 356, 30, 306);
  ctx.closePath();
  const coreGrad = ctx.createLinearGradient(28, 290, 390, 110);
  coreGrad.addColorStop(0.0, '#120620');
  coreGrad.addColorStop(0.50, '#270c45');
  coreGrad.addColorStop(0.82, '#5a166e');
  coreGrad.addColorStop(1.0, 'rgba(219, 39, 119, 0.85)');
  ctx.fillStyle = coreGrad;
  ctx.fill();
  ctx.restore();

  // 4) Swirling Luminous Royal-Violet & Rose-Gold Flame Veins dancing inside the dark shadow-fire body!
  const veins = [
    [60, 272, 168, 212, 266, 156, 366, 102, 14, 'rgba(192, 68, 232, 0.62)'],
    [76, 292, 186, 252, 278, 234, 382, 222, 11, 'rgba(236, 72, 153, 0.58)'],
    [82, 314, 176, 306, 248, 312, 332, 330, 9, 'rgba(255, 168, 92, 0.52)'],
    [90, 274, 188, 220, 294, 164, 424, 72, 5, 'rgba(255, 236, 178, 0.78)'],
    [104, 296, 210, 258, 314, 236, 444, 212, 4.5, 'rgba(255, 230, 166, 0.72)'],
    [118, 316, 206, 310, 286, 318, 394, 338, 4, 'rgba(255, 198, 130, 0.66)'],
  ];
  for (const [x0, y0, cx1, cy1, cx2, cy2, x1, y1, lw, col] of veins) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x1, y1);
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.strokeStyle = col;
    ctx.stroke();
    ctx.restore();
  }

  // 5) Detached Curling Flame Wisps & Floating Rose-Gold Fire Embers licking off the wing edges!
  const wisps = [
    [456, 106, 488, 76, 10, '#ffba6b'],
    [474, 156, 502, 136, 8, '#ff7bc4'],
    [454, 266, 490, 252, 9, '#ffd27d'],
    [396, 384, 434, 394, 8, '#ff6ec4'],
    [298, 454, 334, 474, 7, '#ffba6b'],
  ];
  for (const [x0, y0, x1, y1, r, col] of wisps) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 - r, x1, y1);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, y1 + r * 0.7, x0, y0);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  }

  // 6) Tiny sparkling fire motes scattered around the outer flames
  for (let i = 0; i < 18; i++) {
    const px = 210 + ((i * 73) % 276);
    const py = 46 + ((i * 119) % 412);
    const rad = i % 3 === 0 ? 4.5 : 2.8;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 186, 0.90)' : 'rgba(255, 130, 210, 0.85)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a luminous 512x512 painted Stained-Glass Lunar-Moth Wing texture for Petalia L3
 * ("Hada Estelar del Eclipse") adapted to Season I's Dark Eclipse Purple + Antique Gold palette!
 * Root sits on the left edge (u = 0.04, v = 0.50); sweeping scalloped upper forewing & swallowtail
 * lower hindwing glow with deep twilight-purple -> radiant royal-amethyst -> champagne-gold stained-glass
 * cells, ornate golden filigree veins, golden crescent moon inlays, and scattered eclipse starlight!
 */
export function getPetaliaEclipseMothWingTexture(ascended = true) {
  const key = `petalia_eclipse_moth_wing_512_${ascended ? 'asc' : 'base'}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Helper: draw a crisp 4-point star
  const drawStar4 = (x, y, rOuter, rInner, fill) => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? rOuter : rInner;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  // Helper: draw a golden crescent moon inside a wing cell
  const drawCrescent = (cx, cy, r, rot, fill, stroke) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    // Outer halo glow behind crescent
    const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.6);
    halo.addColorStop(0.0, 'rgba(255, 231, 153, 0.58)');
    halo.addColorStop(0.6, 'rgba(168, 85, 247, 0.26)');
    halo.addColorStop(1.0, 'rgba(168, 85, 247, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2);
    ctx.fill();

    // True crescent using two intersecting arcs
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.34, Math.PI * 2 - 0.34, false);
    ctx.arc(r * 0.42, 0, r * 0.78, Math.PI * 2 - 0.52, 0.52, true);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
    ctx.restore();
  };

  // Upper Forewing silhouette (sweeps diagonally up-right to elegant moth tip, scalloped trailing edge)
  const drawUpperWing = () => {
    ctx.beginPath();
    ctx.moveTo(22, 248);
    ctx.bezierCurveTo(132, 168, 294, 62, 466, 28);
    ctx.bezierCurveTo(494, 24, 496, 62, 474, 114);
    ctx.bezierCurveTo(448, 174, 412, 214, 376, 236);
    ctx.bezierCurveTo(396, 246, 384, 274, 336, 280);
    ctx.bezierCurveTo(256, 290, 144, 284, 24, 270);
    ctx.closePath();
  };

  // Lower Hindwing silhouette (scalloped lunar-moth lower lobe with graceful swallowtail tip!)
  const drawLowerWing = () => {
    ctx.beginPath();
    ctx.moveTo(26, 266);
    ctx.bezierCurveTo(156, 274, 294, 278, 378, 296);
    ctx.bezierCurveTo(426, 308, 424, 356, 378, 382);
    ctx.bezierCurveTo(334, 406, 296, 418, 278, 454);
    ctx.bezierCurveTo(262, 486, 220, 488, 198, 454);
    ctx.bezierCurveTo(176, 422, 134, 404, 88, 372);
    ctx.bezierCurveTo(50, 344, 28, 308, 22, 276);
    ctx.closePath();
  };

  // 1) Soft Outer Iridescent Amethyst-Gold Starlight Glow Bloom
  ctx.save();
  ctx.filter = 'blur(10px)';
  const bloomGrad = ctx.createLinearGradient(24, 260, 480, 60);
  bloomGrad.addColorStop(0.0, 'rgba(88, 28, 135, 0.55)');
  bloomGrad.addColorStop(0.45, 'rgba(168, 85, 247, 0.65)');
  bloomGrad.addColorStop(0.85, 'rgba(245, 196, 81, 0.72)');
  bloomGrad.addColorStop(1.0, 'rgba(255, 244, 196, 0.70)');
  ctx.fillStyle = bloomGrad;
  drawUpperWing();
  ctx.fill();
  drawLowerWing();
  ctx.fill();
  ctx.restore();

  // 2) Fill Upper Forewing with Deep Dark-Purple -> Royal Amethyst -> Champagne-Gold Iridescent Membrane
  ctx.save();
  drawUpperWing();
  ctx.clip();
  const upGrad = ctx.createLinearGradient(28, 262, 476, 48);
  if (ascended) {
    upGrad.addColorStop(0.0, 'rgba(26, 9, 48, 0.96)');
    upGrad.addColorStop(0.28, 'rgba(67, 25, 118, 0.92)');
    upGrad.addColorStop(0.56, 'rgba(128, 48, 212, 0.88)');
    upGrad.addColorStop(0.78, 'rgba(198, 132, 255, 0.86)');
    upGrad.addColorStop(0.92, 'rgba(248, 206, 114, 0.92)');
    upGrad.addColorStop(1.0, 'rgba(255, 245, 206, 0.96)');
  } else {
    upGrad.addColorStop(0.0, 'rgba(30, 12, 54, 0.92)');
    upGrad.addColorStop(0.42, 'rgba(82, 34, 146, 0.84)');
    upGrad.addColorStop(0.76, 'rgba(164, 98, 240, 0.80)');
    upGrad.addColorStop(1.0, 'rgba(245, 206, 122, 0.88)');
  }
  ctx.fillStyle = upGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle luminous lavender-gold stained-glass radial shine near outer tip
  const shineUp = ctx.createRadialGradient(345, 145, 12, 345, 145, 160);
  shineUp.addColorStop(0.0, 'rgba(255, 238, 178, 0.44)');
  shineUp.addColorStop(0.55, 'rgba(216, 180, 254, 0.24)');
  shineUp.addColorStop(1.0, 'rgba(42, 16, 76, 0.0)');
  ctx.fillStyle = shineUp;
  ctx.fillRect(0, 0, size, size);

  // Ornate Stained-Glass Filigree Veins inside Upper Wing
  const upVeins = [
    [32, 252, 160, 198, 300, 118, 456, 46],
    [36, 256, 182, 224, 312, 180, 444, 134],
    [38, 262, 174, 252, 294, 236, 390, 212],
    [224, 174, 268, 122, 318, 86, 372, 56],
    [256, 212, 316, 192, 358, 164, 410, 112],
    [164, 252, 228, 236, 286, 254, 342, 272],
  ];
  for (const [x0, y0, c1x, c1y, c2x, c2y, x1, y1] of upVeins) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x1, y1);
    ctx.lineWidth = 7.5;
    ctx.strokeStyle = 'rgba(22, 8, 40, 0.62)';
    ctx.stroke();
    ctx.lineWidth = 4.0;
    ctx.strokeStyle = '#f5c451';
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#fff3c4';
    ctx.stroke();
  }

  // Iconic Golden Crescent Moon Inlay perched inside the Upper Wing stained-glass cell!
  drawCrescent(292, 152, ascended ? 36 : 30, -0.35, '#ffe38a', '#b87e20');
  drawStar4(312, 144, 10, 3.6, '#fff8dc');
  drawStar4(410, 82, 12, 4.2, '#ffe89e');
  drawStar4(192, 206, 8, 2.8, '#e9d5ff');
  ctx.restore();

  // 3) Fill Lower Hindwing with Rich Midnight-Plum -> Royal-Amethyst -> Golden Scallop Membrane
  ctx.save();
  drawLowerWing();
  ctx.clip();
  const loGrad = ctx.createLinearGradient(30, 276, 360, 456);
  loGrad.addColorStop(0.0, 'rgba(24, 9, 44, 0.96)');
  loGrad.addColorStop(0.36, 'rgba(68, 24, 122, 0.90)');
  loGrad.addColorStop(0.72, 'rgba(138, 56, 224, 0.86)');
  loGrad.addColorStop(0.92, 'rgba(232, 174, 118, 0.90)');
  loGrad.addColorStop(1.0, 'rgba(255, 236, 172, 0.94)');
  ctx.fillStyle = loGrad;
  ctx.fillRect(0, 0, size, size);

  const loVeins = [
    [32, 276, 162, 294, 280, 312, 386, 336],
    [32, 282, 142, 326, 236, 370, 318, 404],
    [32, 288, 116, 344, 184, 402, 234, 464],
    [164, 316, 224, 336, 272, 368, 332, 378],
  ];
  for (const [x0, y0, c1x, c1y, c2x, c2y, x1, y1] of loVeins) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x1, y1);
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = 'rgba(22, 8, 40, 0.58)';
    ctx.stroke();
    ctx.lineWidth = 3.6;
    ctx.strokeStyle = '#f5c451';
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#fff3c4';
    ctx.stroke();
  }

  // Lower Hindwing Golden Crescent + Eclipse Star Medallion!
  drawCrescent(236, 358, ascended ? 24 : 20, 0.45, '#ffe38a', '#b87e20');
  drawStar4(248, 354, 7.5, 2.6, '#fff8dc');
  drawStar4(340, 342, 9.5, 3.4, '#ffe89e');
  drawStar4(236, 434, 10.5, 3.6, '#fff6cc');
  ctx.restore();

  // 4) Crisp Double-Rim Antique-Gold + Comic-Ink Wing Frame Border (reads razor-sharp in Day & Night lighting!)
  for (const drawFn of [drawUpperWing, drawLowerWing]) {
    ctx.save();
    drawFn();
    ctx.lineWidth = 13;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#18092c';
    ctx.stroke();
    ctx.lineWidth = 8.5;
    ctx.strokeStyle = '#f5c451';
    ctx.stroke();
    ctx.lineWidth = 3.0;
    ctx.strokeStyle = '#fff4c8';
    ctx.stroke();
    ctx.restore();
  }

  // 5) Scattered Stardust Motes across both wing lobes
  const stars = [
    [136, 224, 5.5], [220, 146, 6.5], [362, 118, 6.0], [442, 62, 7.5],
    [354, 212, 5.2], [272, 248, 4.8], [156, 344, 5.8], [296, 386, 5.5],
    [186, 412, 5.0], [110, 320, 4.2], [412, 170, 5.4], [248, 96, 5.0],
  ];
  for (let i = 0; i < stars.length; i++) {
    const [sx, sy, sr] = stars[i];
    drawStar4(sx, sy, sr, sr * 0.34, i % 2 === 0 ? '#fff6cc' : '#e9d5ff');
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a rich 256x256 Starry Midnight-Purple Velvet fabric texture for Petalia L3's
 * hooded cloak, starry petal skirt panels, and flowing night-sky cape!
 */
export function getPetaliaStarryVelvetTexture() {
  const key = 'petalia_starry_velvet_256';
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Deep midnight-plum to royal twilight-violet velvet gradient
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, '#1e0c38');
  bg.addColorStop(0.45, '#2d1552');
  bg.addColorStop(0.82, '#45227a');
  bg.addColorStop(1.0, '#6231a3');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle violet cosmic nebula shimmer streaks
  for (let i = 0; i < 4; i++) {
    const gx = 48 + i * 54;
    const gy = 86 + (i % 2) * 76;
    const neb = ctx.createRadialGradient(gx, gy, 4, gx, gy, 58);
    neb.addColorStop(0.0, 'rgba(168, 85, 247, 0.24)');
    neb.addColorStop(1.0, 'rgba(42, 16, 72, 0.0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, size, size);
  }

  // Crisp embroidered 4-point golden stars & tiny golden crescents
  const drawStar4 = (x, y, r, fill) => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.30;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const starPts = [
    [128, 128, 16, '#ffe799'],
    [64, 62, 11, '#f5c451'],
    [194, 72, 10, '#ffe799'],
    [54, 184, 12, '#ffe799'],
    [202, 188, 11, '#f5c451'],
    [128, 44, 8, '#e9d5ff'],
    [128, 212, 9, '#ffe799'],
    [32, 124, 7, '#e9d5ff'],
    [224, 126, 8, '#e9d5ff'],
  ];
  for (const [x, y, r, col] of starPts) {
    drawStar4(x, y, r, col);
  }

  // Scattered fine starlight sparkles
  for (let i = 0; i < 36; i++) {
    const px = ((i * 67 + 19) % 236) + 10;
    const py = ((i * 97 + 29) % 236) + 10;
    const rad = i % 4 === 0 ? 2.6 : 1.5;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 240, 184, 0.90)' : 'rgba(233, 213, 255, 0.78)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a luminous 512x512 Celestial Lunar Eclipse & Starlight Astrolabe Mandala for Petalia L3
 * ("Hada Estelar del Eclipse") — used BOTH for her Ascended ground mandala (`footFlameCrown`) AND
 * for her "Prado del Eclipse Estelar" ability zone in combat!
 * Features dark-purple cosmic aura, concentric antique-gold orbital rings, 8 eclipse/crescent moon
 * phases, 8 golden 4-point stars, nocturnal moon-blossom medallions, and a central Total Lunar Eclipse!
 */
export function getPetaliaEclipseMandalaTexture(isZone = false) {
  const key = `petalia_eclipse_mandala_512_${isZone ? 'zone' : 'foot'}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // 1) Deep Midnight-Purple & Radiant Amethyst Twilight Ground Nebula
  const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, 244);
  if (isZone) {
    bg.addColorStop(0.0, 'rgba(38, 12, 72, 0.88)');
    bg.addColorStop(0.32, 'rgba(92, 32, 162, 0.68)');
    bg.addColorStop(0.68, 'rgba(56, 18, 104, 0.48)');
    bg.addColorStop(0.90, 'rgba(245, 196, 81, 0.24)');
    bg.addColorStop(1.0, 'rgba(24, 8, 48, 0.0)');
  } else {
    bg.addColorStop(0.0, 'rgba(255, 232, 156, 0.24)');
    bg.addColorStop(0.38, 'rgba(138, 56, 224, 0.34)');
    bg.addColorStop(0.75, 'rgba(56, 18, 104, 0.22)');
    bg.addColorStop(1.0, 'rgba(24, 8, 48, 0.0)');
  }
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 244, 0, Math.PI * 2);
  ctx.fill();

  // Helper: 4-point star
  const drawStar4 = (x, y, rOut, rIn, fill) => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? rOut : rIn;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  // 2) Concentric Antique-Gold & Radiant Violet Astrolabe Rings
  const rings = [
    [234, 5.5, '#f5c451'],
    [224, 2.2, '#ffe89e'],
    [192, 3.0, 'rgba(216, 180, 254, 0.85)'],
    [146, 3.6, '#f5c451'],
    [104, 2.2, 'rgba(255, 232, 158, 0.78)'],
  ];
  for (const [r, lw, col] of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    ctx.stroke();
  }

  // 3) Sacred 8-Pointed Starlight Constellation Web linking inner & outer orbital rings
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 224, 130, 0.62)';
  ctx.lineWidth = 2.2;
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = (i / 4) * Math.PI * 2 + (pass * Math.PI) / 4;
      const px = cx + Math.cos(a) * 190;
      const py = cy + Math.sin(a) * 190;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 4) 8 Alternating Lunar Eclipse Phases & Golden Crescent Moons around the Outer Band (r = 212)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const mx = cx + Math.cos(a) * 212;
    const my = cy + Math.sin(a) * 212;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(a + Math.PI / 2);
    if (i % 2 === 0) {
      // Cardinal Total Lunar Eclipse Emblem (dark obsidian moon ringed by blazing golden corona!)
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe89e';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 11.2, 0, Math.PI * 2);
      ctx.fillStyle = '#1b0933';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#c084fc';
      ctx.stroke();
    } else {
      // Diagonal Golden Crescent Moon
      ctx.beginPath();
      ctx.arc(0, 0, 13.5, 0.36, Math.PI * 2 - 0.36, false);
      ctx.arc(5.5, 0, 10.6, Math.PI * 2 - 0.56, 0.56, true);
      ctx.closePath();
      ctx.fillStyle = '#ffe38a';
      ctx.fill();
    }
    ctx.restore();

    // Alternating radiant 4-point star tucked between moon medallions
    const sa = a + Math.PI / 8;
    const sx = cx + Math.cos(sa) * 212;
    const sy = cy + Math.sin(sa) * 212;
    drawStar4(sx, sy, 13, 4.2, i % 2 === 0 ? '#fff6cc' : '#e9d5ff');
  }

  // 5) 8 Delicate Nocturnal Eclipse 5-Petal Blossoms inlaid along the mid-ring (r = 146)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const fx = cx + Math.cos(a) * 146;
    const fy = cy + Math.sin(a) * 146;
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2 + a;
      ctx.save();
      ctx.translate(fx + Math.cos(pa) * 9.5, fy + Math.sin(pa) * 9.5);
      ctx.rotate(pa);
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.2, 4.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? '#c084fc' : '#f5c451';
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(fx, fy, 4.8, 0, Math.PI * 2);
    ctx.fillStyle = '#fff8dc';
    ctx.fill();
  }

  // 6) Central Total Eclipse Seal (dark velvet moon encircled by molten golden corona + 12 starlight rays!)
  ctx.save();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rLen = i % 2 === 0 ? 96 : 74;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
    ctx.lineTo(cx + Math.cos(a + 0.08) * (44 + (rLen - 44) * 0.45), cy + Math.sin(a + 0.08) * (44 + (rLen - 44) * 0.45));
    ctx.lineTo(cx + Math.cos(a) * rLen, cy + Math.sin(a) * rLen);
    ctx.lineTo(cx + Math.cos(a - 0.08) * (44 + (rLen - 44) * 0.45), cy + Math.sin(a - 0.08) * (44 + (rLen - 44) * 0.45));
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 232, 156, 0.85)' : 'rgba(192, 132, 252, 0.72)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe89e';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 38, 0, Math.PI * 2);
  ctx.fillStyle = '#150729';
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = '#c084fc';
  ctx.stroke();
  drawStar4(cx, cy, 18, 5.5, '#ffe799');
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a seamless 256x512 vertical-fade Twilight Eclipse Flame Cyclone texture for
 * Aurelius BP Lv.1 ("Heraldo del Crepúsculo" · Concept A3 · Furia del Crepúsculo).
 * Dissolves cleanly to 0% alpha on the top 18% and bottom 10% (ZERO hard blunt cylinder rim!)
 * while painting swirling obsidian-violet shadows, royal purple-magenta flames, and molten solar-gold veins.
 */
export function getTwilightFuryVortexTexture() {
  const key = 'aurelius_a3_twilight_vortex_256x512';
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // 1) Deep obsidian-violet atmospheric veil fading softly to 0% at top & base
  const veilGrad = ctx.createLinearGradient(0, 0, 0, h);
  veilGrad.addColorStop(0.00, 'rgba(24, 10, 44, 0.0)');
  veilGrad.addColorStop(0.22, 'rgba(46, 16, 82, 0.0)');
  veilGrad.addColorStop(0.48, 'rgba(88, 28, 135, 0.50)');
  veilGrad.addColorStop(0.74, 'rgba(54, 16, 92, 0.72)');
  veilGrad.addColorStop(0.92, 'rgba(26, 8, 46, 0.52)');
  veilGrad.addColorStop(1.00, 'rgba(18, 6, 32, 0.0)');
  ctx.fillStyle = veilGrad;
  ctx.fillRect(0, 0, w, h);

  // 2) 10 Jagged Spiraling Twilight Purple-Magenta & Molten-Gold Flame Tongues (seamless horizontal wrap)
  for (let i = 0; i < 10; i++) {
    const baseX = (i / 10) * w + 10;
    const tipY = 54 + (i % 3) * 42;
    const lean = (i % 2 === 0 ? 1 : -1) * 32;
    const halfW = 14 + (i % 2) * 8;
    const isGold = i % 2 === 0;

    for (const shift of [-w, 0, w]) {
      const bx = baseX + shift;
      const g = ctx.createLinearGradient(bx, h * 0.96, bx + lean, tipY);
      g.addColorStop(0.0, 'rgba(30, 12, 54, 0.0)');
      g.addColorStop(0.18, isGold ? 'rgba(217, 70, 239, 0.84)' : 'rgba(126, 34, 206, 0.82)');
      g.addColorStop(0.58, isGold ? 'rgba(245, 184, 65, 0.90)' : 'rgba(217, 70, 239, 0.88)');
      g.addColorStop(0.86, isGold ? 'rgba(255, 229, 138, 0.82)' : 'rgba(245, 198, 255, 0.78)');
      g.addColorStop(1.0, 'rgba(255, 235, 160, 0.0)');

      ctx.beginPath();
      ctx.moveTo(bx - halfW, h * 0.94);
      ctx.bezierCurveTo(bx - halfW * 0.65, h * 0.62, bx + lean * 0.55 - 8, h * 0.34, bx + lean, tipY);
      ctx.bezierCurveTo(bx + lean * 0.55 + 10, h * 0.38, bx + halfW * 0.85, h * 0.66, bx + halfW, h * 0.94);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    }
  }

  // 3) Swirling Diagonal Molten-Gold & Lavender Solar-Eclipse Filaments
  for (let s = 0; s < 7; s++) {
    const sx = (s / 7) * w;
    for (const shift of [-w, 0, w]) {
      const x0 = sx + shift;
      const lg = ctx.createLinearGradient(x0, h * 0.92, x0 + 74, h * 0.16);
      lg.addColorStop(0.0, 'rgba(255, 219, 115, 0.0)');
      lg.addColorStop(0.28, s % 2 === 0 ? 'rgba(255, 219, 115, 0.92)' : 'rgba(232, 121, 249, 0.88)');
      lg.addColorStop(0.76, 'rgba(255, 242, 190, 0.76)');
      lg.addColorStop(1.0, 'rgba(255, 242, 190, 0.0)');
      ctx.beginPath();
      ctx.moveTo(x0, h * 0.92);
      ctx.bezierCurveTo(x0 + 30, h * 0.66, x0 + 22, h * 0.40, x0 + 74, h * 0.16);
      ctx.lineWidth = s % 2 === 0 ? 4.2 : 2.8;
      ctx.lineCap = 'round';
      ctx.strokeStyle = lg;
      ctx.stroke();
    }
  }

  // 4) Strict vertical fade-out alpha mask (0% at top & bottom edges)
  ctx.globalCompositeOperation = 'destination-in';
  const maskGrad = ctx.createLinearGradient(0, 0, 0, h);
  maskGrad.addColorStop(0.00, 'rgba(255,255,255,0.0)');
  maskGrad.addColorStop(0.16, 'rgba(255,255,255,0.52)');
  maskGrad.addColorStop(0.28, 'rgba(255,255,255,1.0)');
  maskGrad.addColorStop(0.88, 'rgba(255,255,255,1.0)');
  maskGrad.addColorStop(1.00, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a seamless 256x512 vertical-fade Imperial Crimson, Molten Ruby, Porcelain-Ivory &
 * Champagne-Gold Royal Cyclone texture for Aurelius BP Lv.30 Prestige ("Soberano de Porcelana y Rubí" · Concept P1).
 * Dissolves cleanly to 0% alpha at top & bottom (ZERO blunt tube edge!) with radiant helical gold ribbons
 * and twinkling 4-point Sovereign stars!
 */
export function getPorcelainRubyVortexTexture() {
  const key = 'aurelius_p1_porcelain_ruby_vortex_256x512';
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // 1) Rich Imperial Velvet-Crimson base veil fading softly to 0% at top & bottom
  const veilGrad = ctx.createLinearGradient(0, 0, 0, h);
  veilGrad.addColorStop(0.00, 'rgba(72, 10, 26, 0.0)');
  veilGrad.addColorStop(0.20, 'rgba(110, 16, 40, 0.0)');
  veilGrad.addColorStop(0.46, 'rgba(165, 22, 54, 0.52)');
  veilGrad.addColorStop(0.74, 'rgba(98, 14, 34, 0.74)');
  veilGrad.addColorStop(0.92, 'rgba(60, 8, 22, 0.56)');
  veilGrad.addColorStop(1.00, 'rgba(42, 6, 16, 0.0)');
  ctx.fillStyle = veilGrad;
  ctx.fillRect(0, 0, w, h);

  // 2) 12 Sweeping Royal Molten-Ruby, Porcelain-Rose & Champagne-Gold Flame Plumes (seamless U wrap!)
  for (let i = 0; i < 12; i++) {
    const baseX = (i / 12) * w + 8;
    const tipY = 42 + (i % 3) * 38;
    const lean = (i % 2 === 0 ? 1 : -1) * 34;
    const halfW = 13 + (i % 3) * 5;
    const mode = i % 3;

    for (const shift of [-w, 0, w]) {
      const bx = baseX + shift;
      const g = ctx.createLinearGradient(bx, h * 0.96, bx + lean, tipY);
      g.addColorStop(0.0, 'rgba(70, 10, 26, 0.0)');
      if (mode === 0) {
        g.addColorStop(0.20, 'rgba(190, 20, 56, 0.88)');
        g.addColorStop(0.56, 'rgba(255, 74, 109, 0.92)');
        g.addColorStop(0.86, 'rgba(255, 224, 148, 0.86)');
        g.addColorStop(1.0, 'rgba(255, 246, 220, 0.0)');
      } else if (mode === 1) {
        g.addColorStop(0.20, 'rgba(220, 42, 74, 0.84)');
        g.addColorStop(0.56, 'rgba(239, 184, 66, 0.92)');
        g.addColorStop(0.86, 'rgba(255, 244, 210, 0.88)');
        g.addColorStop(1.0, 'rgba(255, 252, 240, 0.0)');
      } else {
        g.addColorStop(0.20, 'rgba(136, 18, 46, 0.84)');
        g.addColorStop(0.58, 'rgba(255, 166, 186, 0.88)');
        g.addColorStop(0.86, 'rgba(255, 248, 250, 0.90)');
        g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      }

      ctx.beginPath();
      ctx.moveTo(bx - halfW, h * 0.94);
      ctx.bezierCurveTo(bx - halfW * 0.6, h * 0.60, bx + lean * 0.55 - 8, h * 0.32, bx + lean, tipY);
      ctx.bezierCurveTo(bx + lean * 0.55 + 10, h * 0.36, bx + halfW * 0.8, h * 0.64, bx + halfW, h * 0.94);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    }
  }

  // 3) Helical Imperial Champagne-Gold & Porcelain-White Starlight Ribbons
  for (let s = 0; s < 8; s++) {
    const sx = (s / 8) * w;
    for (const shift of [-w, 0, w]) {
      const x0 = sx + shift;
      const lg = ctx.createLinearGradient(x0, h * 0.92, x0 + 86, h * 0.14);
      lg.addColorStop(0.0, 'rgba(255, 230, 150, 0.0)');
      lg.addColorStop(0.26, s % 2 === 0 ? 'rgba(255, 232, 152, 0.96)' : 'rgba(255, 245, 248, 0.90)');
      lg.addColorStop(0.74, s % 2 === 0 ? 'rgba(255, 114, 140, 0.86)' : 'rgba(255, 236, 174, 0.84)');
      lg.addColorStop(1.0, 'rgba(255, 252, 240, 0.0)');
      ctx.beginPath();
      ctx.moveTo(x0, h * 0.92);
      ctx.bezierCurveTo(x0 + 36, h * 0.66, x0 + 26, h * 0.38, x0 + 86, h * 0.14);
      ctx.lineWidth = s % 2 === 0 ? 4.6 : 3.0;
      ctx.lineCap = 'round';
      ctx.strokeStyle = lg;
      ctx.stroke();
    }
  }

  // 4) Twinkling 4-point Imperial Gold & Porcelain Diamond Stars ascending through the vortex
  const drawStar = (x, y, r, fill) => {
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
      const rad = k % 2 === 0 ? r : r * 0.30;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  for (let i = 0; i < 16; i++) {
    const sx = ((i * 53 + 17) % (w - 24)) + 12;
    const sy = 104 + ((i * 71) % 330);
    drawStar(sx, sy, i % 3 === 0 ? 9.5 : 6.2, i % 2 === 0 ? 'rgba(255, 244, 198, 0.95)' : 'rgba(255, 250, 252, 0.92)');
  }

  // 5) Strict vertical fade-out alpha mask (0% at top & bottom edges)
  ctx.globalCompositeOperation = 'destination-in';
  const maskGrad = ctx.createLinearGradient(0, 0, 0, h);
  maskGrad.addColorStop(0.00, 'rgba(255,255,255,0.0)');
  maskGrad.addColorStop(0.15, 'rgba(255,255,255,0.55)');
  maskGrad.addColorStop(0.27, 'rgba(255,255,255,1.0)');
  maskGrad.addColorStop(0.88, 'rgba(255,255,255,1.0)');
  maskGrad.addColorStop(1.00, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a high-resolution 512x512 Prestige Sovereign Crown Seal texture for Aurelius BP Lv.30 Prestige
 * ("Soberano de Porcelana y Rubí" · Concept P1 · Furia de la Corona Carmesí).
 * Features a deep imperial velvet-crimson shadow field (high contrast on bright marble/sand floors!),
 * triple concentric champagne-gold & porcelain-white filigree rings, 12 radiant sunburst sword-rays,
 * 4 cardinal Imperial Crown crests, 8 faceted ruby diamond inlays, and a central Porcelain-Ruby Sovereign Eclipse!
 */
export function getPorcelainRubyCrownSealTexture() {
  const key = 'aurelius_p1_sovereign_crown_seal_512';
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // 1) Deep Velvet-Crimson to Radiant Ruby Ground Field (pops crisply even on sunlit Olympus marble!)
  const bg = ctx.createRadialGradient(cx, cy, 16, cx, cy, 246);
  bg.addColorStop(0.00, 'rgba(54, 8, 22, 0.88)');
  bg.addColorStop(0.36, 'rgba(138, 18, 46, 0.72)');
  bg.addColorStop(0.68, 'rgba(84, 12, 32, 0.56)');
  bg.addColorStop(0.88, 'rgba(239, 184, 66, 0.34)');
  bg.addColorStop(1.00, 'rgba(42, 6, 16, 0.0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 246, 0, Math.PI * 2);
  ctx.fill();

  // 2) Crisp Concentric Imperial Rings (dark velvet ink outline + champagne-gold + porcelain-white + ruby!)
  const drawRing = (r, lw, col) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    ctx.stroke();
  };
  drawRing(234, 12.0, '#22060e');
  drawRing(234, 6.5, '#efb842');
  drawRing(234, 2.2, '#fff5d6');
  drawRing(218, 3.6, '#ff4d6d');
  drawRing(186, 6.5, '#22060e');
  drawRing(186, 3.6, '#fafbfd');
  drawRing(142, 4.4, '#efb842');
  drawRing(96, 3.0, 'rgba(255, 198, 210, 0.90)');

  // 3) 12 Radiant Imperial Sunburst Sword-Rays fanning from center out to the Sovereign Rim!
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const isMajor = i % 3 === 0;
    const rTip = isMajor ? 242 : 210;
    const halfSpread = isMajor ? 0.095 : 0.062;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56);
    ctx.lineTo(cx + Math.cos(a + halfSpread) * 126, cy + Math.sin(a + halfSpread) * 126);
    ctx.lineTo(cx + Math.cos(a) * rTip, cy + Math.sin(a) * rTip);
    ctx.lineTo(cx + Math.cos(a - halfSpread) * 126, cy + Math.sin(a - halfSpread) * 126);
    ctx.closePath();
    ctx.fillStyle = isMajor ? 'rgba(255, 224, 134, 0.88)' : 'rgba(255, 77, 109, 0.62)';
    ctx.fill();
    ctx.lineWidth = isMajor ? 2.6 : 1.6;
    ctx.strokeStyle = isMajor ? '#fff7e0' : '#ffcf86';
    ctx.stroke();
  }

  // 4) Ornate Porcelain-White 8-Petal Royal Rose Filigree Arch linking the mid-ring!
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2;
    const a2 = ((i + 1) / 8) * Math.PI * 2;
    const mid = (a1 + a2) * 0.5;
    const x1 = cx + Math.cos(a1) * 136;
    const y1 = cy + Math.sin(a1) * 136;
    const cpx = cx + Math.cos(mid) * 194;
    const cpy = cy + Math.sin(mid) * 194;
    const x2 = cx + Math.cos(a2) * 136;
    const y2 = cy + Math.sin(a2) * 136;
    if (i === 0) ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cpx, cpy, x2, y2);
  }
  ctx.closePath();
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = '#fafbfd';
  ctx.stroke();

  // 5) 4 Cardinal Imperial Crown Emblems + 8 Cut Faceted Ruby Diamonds around the Sovereign Ring (r = 204)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const mx = cx + Math.cos(a) * 204;
    const my = cy + Math.sin(a) * 204;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(a + Math.PI / 2);

    if (i % 2 === 0) {
      // Cardinal Golden-Porcelain 3-Spire Sovereign Crown Crest!
      ctx.beginPath();
      ctx.moveTo(-20, 10);
      ctx.lineTo(-24, -8);
      ctx.lineTo(-9, 1);
      ctx.lineTo(0, -18);
      ctx.lineTo(9, 1);
      ctx.lineTo(24, -8);
      ctx.lineTo(20, 10);
      ctx.closePath();
      ctx.fillStyle = '#ffe28a';
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#22060e';
      ctx.stroke();
      // Center Ruby Gem inside Crown
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(6.5, 0);
      ctx.lineTo(0, 7.5);
      ctx.lineTo(-6.5, 0);
      ctx.closePath();
      ctx.fillStyle = '#ff2a55';
      ctx.fill();
    } else {
      // Diagonal Faceted Ruby-Porcelain Diamond Medallion!
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(13, 0);
      ctx.lineTo(0, 18);
      ctx.lineTo(-13, 0);
      ctx.closePath();
      ctx.fillStyle = '#fafbfd';
      ctx.fill();
      ctx.lineWidth = 3.0;
      ctx.strokeStyle = '#22060e';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(8.5, 0);
      ctx.lineTo(0, 12);
      ctx.lineTo(-8.5, 0);
      ctx.closePath();
      ctx.fillStyle = '#ff385c';
      ctx.fill();
    }
    ctx.restore();
  }

  // 6) Central Sovereign Porcelain & Ruby Eclipse Crest!
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe696';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#290510';
  ctx.fill();
  ctx.lineWidth = 4.0;
  ctx.strokeStyle = '#ff4d6d';
  ctx.stroke();

  // Inner Porcelain-White + Blazing Ruby 4-Point Royal Star
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
    const rad = k % 2 === 0 ? 44 : 15;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#fafbfd';
  ctx.fill();
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
    const rad = k % 2 === 0 ? 28 : 9.5;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#ff385c';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates a crisp flat-sticker icon medallion texture for a single random Divine Blessing
 * displayed directly on a Merchant pedestal!
 */
export function getBlessingIconTexture(blessingId, icon = '✦', accentHex = '#63e6be') {
  const key = `blessing_icon_${blessingId}_${accentHex}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Rounded badge with dark navy outline & vibrant accent fill
  const pad = 12;
  const r = 24;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(size - pad - r, pad);
  ctx.quadraticCurveTo(size - pad, pad, size - pad, pad + r);
  ctx.lineTo(size - pad, size - pad - r);
  ctx.quadraticCurveTo(size - pad, size - pad, size - pad - r, size - pad);
  ctx.lineTo(pad + r, size - pad);
  ctx.quadraticCurveTo(pad, size - pad, pad, size - pad - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();

  ctx.fillStyle = accentHex;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1b2633';
  ctx.stroke();

  // Inner bright highlight rim
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 250, 232, 0.72)';
  ctx.stroke();

  // Centered crisp blessing icon
  ctx.font = 'bold 58px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1b2633';
  ctx.fillText(icon, size / 2, size / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Bespoke high-resolution 512x512 Season I Pet Skin Floor Mandala & Ability Burst Textures:
 * - 'chelonio_eclipse_solar'    (Q1: Astrolabe Eclipse Aegis — violet, obsidian & molten gold spikes)
 * - 'cerberito_eclipse_twilight'(C1: Twilight Howl Mandala — violet-indigo flame petals & gold runes)
 * - 'cerberito_porcelain_ruby'  (C2: Imperial Ruby Howl — golden sunburst & crimson faceted diamonds)
 */
export function getPetEclipseFloorMandalaTexture(style = 'cerberito_eclipse_twilight') {
  const key = `pet_eclipse_mandala_${style}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (style === 'chelonio_eclipse_solar') {
    // Radial amethyst-gold eclipse glow
    const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 246);
    grad.addColorStop(0.0, 'rgba(34, 20, 62, 0.15)');
    grad.addColorStop(0.42, 'rgba(168, 85, 247, 0.44)');
    grad.addColorStop(0.74, 'rgba(245, 196, 81, 0.56)');
    grad.addColorStop(0.92, 'rgba(192, 132, 252, 0.28)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Double golden astrolabe rings
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 192, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#d8b4fe';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.arc(cx, cy, 152, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 12 outward eclipse crystal spikes
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -242);
      ctx.lineTo(18, -184);
      ctx.lineTo(0, -162);
      ctx.lineTo(-18, -184);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? '#f5c451' : '#c084fc';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fff3c4';
      ctx.stroke();
      ctx.restore();
    }

    // Inner hexagonal geometric barrier pattern
    ctx.strokeStyle = 'rgba(255, 224, 120, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const px = cx + Math.cos(a) * 116;
      const py = cy + Math.sin(a) * 116;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  } else if (style === 'cerberito_porcelain_ruby') {
    // Imperial crimson-ruby & golden sunburst glow
    const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 246);
    grad.addColorStop(0.0, 'rgba(255, 248, 232, 0.35)');
    grad.addColorStop(0.45, 'rgba(255, 77, 109, 0.42)');
    grad.addColorStop(0.76, 'rgba(239, 184, 66, 0.52)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#ffe28a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, cy, 188, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ff4d6d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 146, 0, Math.PI * 2);
    ctx.stroke();

    // 8 imperial gold crown rays with crimson faceted ruby diamonds
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -242);
      ctx.lineTo(22, -172);
      ctx.lineTo(0, -138);
      ctx.lineTo(-22, -172);
      ctx.closePath();
      ctx.fillStyle = '#f5c451';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -220);
      ctx.lineTo(11, -178);
      ctx.lineTo(0, -154);
      ctx.lineTo(-11, -178);
      ctx.closePath();
      ctx.fillStyle = '#ff2b55';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#fff5f7';
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // 'cerberito_eclipse_twilight' — Purple-gold Twilight Howl Mandala (matching C1 sheet!)
    const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 246);
    grad.addColorStop(0.0, 'rgba(139, 92, 246, 0.30)');
    grad.addColorStop(0.48, 'rgba(168, 85, 247, 0.56)');
    grad.addColorStop(0.76, 'rgba(245, 196, 81, 0.54)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Outer molten-gold ring + inner luminous lavender ring
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 184, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 134, 0, Math.PI * 2);
    ctx.stroke();

    // 8 curved twilight flame-petals & 4-point eclipse stars
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -242);
      ctx.quadraticCurveTo(28, -200, 16, -172);
      ctx.lineTo(0, -184);
      ctx.lineTo(-16, -172);
      ctx.quadraticCurveTo(-28, -200, 0, -242);
      ctx.closePath();
      ctx.fillStyle = '#f5c451';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#f5d0fe';
      ctx.stroke();

      // Inner star glyph
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(0, -158, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Stylized blazing amethyst-amber crystal flame plume texture for Cerberito C1's tail.
 */
export function getCerberitoFlameTailTexture() {
  const key = 'cerberito_c1_flame_tail_v1';
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Soft outer plasma bloom
  ctx.save();
  ctx.filter = 'blur(8px)';
  ctx.beginPath();
  ctx.moveTo(128, 240);
  ctx.bezierCurveTo(42, 200, 34, 118, 92, 62);
  ctx.bezierCurveTo(106, 44, 122, 16, 134, 10);
  ctx.bezierCurveTo(156, 52, 212, 86, 208, 162);
  ctx.bezierCurveTo(204, 214, 168, 238, 128, 240);
  ctx.closePath();
  ctx.fillStyle = 'rgba(217, 70, 239, 0.72)';
  ctx.fill();
  ctx.restore();

  // Outer violet-magenta flame crest
  const outerG = ctx.createLinearGradient(128, 236, 128, 16);
  outerG.addColorStop(0.0, '#7e22ce');
  outerG.addColorStop(0.45, '#d946ef');
  outerG.addColorStop(0.82, '#fb923c');
  outerG.addColorStop(1.0, '#fef08a');
  ctx.beginPath();
  ctx.moveTo(128, 236);
  ctx.bezierCurveTo(54, 198, 48, 126, 98, 72);
  ctx.bezierCurveTo(112, 54, 124, 24, 134, 16);
  ctx.bezierCurveTo(150, 56, 198, 92, 196, 158);
  ctx.bezierCurveTo(194, 206, 162, 232, 128, 236);
  ctx.closePath();
  ctx.fillStyle = outerG;
  ctx.fill();

  // Hot golden-white inner flame tongue
  const innerG = ctx.createLinearGradient(128, 226, 128, 66);
  innerG.addColorStop(0.0, '#ff9f1c');
  innerG.addColorStop(0.55, '#fde047');
  innerG.addColorStop(1.0, '#ffffff');
  ctx.beginPath();
  ctx.moveTo(128, 226);
  ctx.bezierCurveTo(84, 196, 82, 146, 114, 102);
  ctx.bezierCurveTo(124, 86, 128, 66, 134, 58);
  ctx.bezierCurveTo(146, 96, 172, 134, 166, 180);
  ctx.bezierCurveTo(162, 210, 146, 224, 128, 226);
  ctx.closePath();
  ctx.fillStyle = innerG;
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

