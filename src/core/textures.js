// Procedural CanvasTexture & Toon Gradient Map generator (zero external assets)

import * as THREE from 'three';

let cachedToonGradient = null;
const textureCache = new Map();

/**
 * 4-band crisp stylized toon gradient map for MeshToonMaterial.
 */
export function getToonGradientMap() {
  if (cachedToonGradient) return cachedToonGradient;
  const colors = new Uint8Array([
    70, 70, 78, 255,
    145, 145, 155, 255,
    218, 218, 224, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

/**
 * Generates a tileable stylized floor texture for a biome.
 */
export function getFloorTexture(biomeId, baseHex, accentHex, groutHex) {
  const key = `floor_${biomeId}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = groutHex;
  ctx.fillRect(0, 0, 256, 256);

  const tiles = 4;
  const step = 256 / tiles;

  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const px = x * step + 3;
      const py = y * step + 3;
      const sz = step - 6;
      const checker = (x + y) % 2 === 0;
      ctx.fillStyle = checker ? baseHex : accentHex;
      ctx.fillRect(px, py, sz, sz);

      // Stylized bevel highlight
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(px, py, sz, 5);
      ctx.fillRect(px, py, 5, sz);

      // Subtle bevel shadow
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(px, py + sz - 5, sz, 5);

      // Mythic rune / crack accent on some tiles
      if ((x * 7 + y * 13) % 5 === 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 12, py + 12, sz - 24, sz - 24);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates stylized masonry / wall texture per biome.
 */
export function getWallTexture(biomeId, topHex, brickHex, trimHex) {
  const key = `wall_${biomeId}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = brickHex;
  ctx.fillRect(0, 0, 128, 128);

  // Stone blocks
  ctx.strokeStyle = 'rgba(0,0,0,0.38)';
  ctx.lineWidth = 4;
  for (let row = 0; row < 4; row++) {
    const y = row * 32;
    const offset = (row % 2) * 32;
    for (let col = -1; col < 3; col++) {
      const x = col * 64 + offset;
      ctx.fillStyle = (row + col) % 2 === 0 ? brickHex : topHex;
      ctx.fillRect(x + 2, y + 2, 60, 28);
      ctx.strokeRect(x, y, 64, 32);
    }
  }

  // Ornamental gold/biome trim band
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 10, 128, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, 10, 128, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates stylized destructible crate / mythic urn wood-bronze texture.
 */
export function getCrateTexture() {
  const key = 'crate_mythic';
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#9c6230';
  ctx.fillRect(0, 0, 128, 128);

  // Planks
  ctx.fillStyle = '#b4743b';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(8, 8 + i * 28, 112, 22);
  }

  // Cross brace & bronze frame
  ctx.strokeStyle = '#4e2c11';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);

  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 108, 108);

  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(114, 114);
  ctx.moveTo(114, 14);
  ctx.lineTo(14, 114);
  ctx.strokeStyle = '#6d3e18';
  ctx.lineWidth = 8;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates water / abyss / magma hazard texture.
 */
export function getHazardTexture(biomeId, colA, colB, highlight) {
  const key = `hazard_${biomeId}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, colA);
  grad.addColorStop(0.5, colB);
  grad.addColorStop(1, colA);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = highlight;
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const y = 16 + i * 32;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(32, y - 10, 96, y + 10, 128, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Creates a circular soft glow sprite / ground rune texture.
 */
export function getRuneRingTexture(colorHex = '#ffd15c') {
  const key = `rune_${colorHex}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const cx = 64;
  const cy = 64;
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.84, colorHex);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}
