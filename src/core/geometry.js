// Low-Poly Geometry Toolkit
// - Faceted (flat-normal) merges of many primitives into ONE vertex-colored BufferGeometry
//   so every prop / character part costs a single draw call (+1 for its outline shell).
// - Gap-free "outline normals" (position-welded averaged normals) so inverted-hull outlines
//   keep a constant thickness even on hard-edged low-poly shapes.
// - A shared geometry cache: cached geometries are flagged `userData.shared = true` and must
//   never be disposed by scene cleanup code.

import * as THREE from 'three';

const GEO_CACHE = new Map();
const MERGED_PARTS_CACHE = new Map();
const CACHE_STATS = { mergedHits: 0, mergedMisses: 0 };
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _n3 = new THREE.Matrix3();
const _v = new THREE.Vector3();
const _c = new THREE.Color();

/**
 * Returns a cached geometry, building it once with `builder()`.
 * Cached geometries are shared between many meshes and flagged so they are never disposed.
 */
export function cachedGeometry(key, builder) {
  let geo = GEO_CACHE.get(key);
  if (!geo) {
    geo = builder();
    geo.userData.shared = true;
    GEO_CACHE.set(key, geo);
  }
  return geo;
}

/**
 * True if a geometry or material belongs to a shared cache and must not be disposed.
 */
export function isSharedResource(res) {
  return Boolean(res && res.userData && res.userData.shared);
}

/**
 * Computes a welded, averaged normal per vertex (stored as `outlineNormal`) so that
 * vertex-extruded outline shells never crack open along hard edges.
 */
export function ensureOutlineNormals(geo) {
  if (geo.getAttribute('outlineNormal')) return geo;
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const count = pos.count;
  const sums = new Map();
  const keys = new Array(count);
  const q = 1000;

  for (let i = 0; i < count; i++) {
    const k = `${Math.round(pos.getX(i) * q)}|${Math.round(pos.getY(i) * q)}|${Math.round(pos.getZ(i) * q)}`;
    keys[i] = k;
    let acc = sums.get(k);
    if (!acc) {
      acc = [0, 0, 0];
      sums.set(k, acc);
    }
    acc[0] += nor.getX(i);
    acc[1] += nor.getY(i);
    acc[2] += nor.getZ(i);
  }

  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const acc = sums.get(keys[i]);
    _v.set(acc[0], acc[1], acc[2]);
    if (_v.lengthSq() < 1e-8) _v.set(nor.getX(i), nor.getY(i), nor.getZ(i));
    _v.normalize();
    out[i * 3] = _v.x;
    out[i * 3 + 1] = _v.y;
    out[i * 3 + 2] = _v.z;
  }
  geo.setAttribute('outlineNormal', new THREE.BufferAttribute(out, 3));
  return geo;
}

function toTransform(part) {
  const pos = part.p || [0, 0, 0];
  const rot = part.r || [0, 0, 0];
  let scl = part.s === undefined ? [1, 1, 1] : part.s;
  if (typeof scl === 'number') scl = [scl, scl, scl];
  _p.set(pos[0], pos[1], pos[2]);
  _e.set(rot[0], rot[1], rot[2], 'XYZ');
  _q.setFromEuler(_e);
  _s.set(scl[0], scl[1], scl[2]);
  return _m4.compose(_p, _q, _s);
}

/**
 * Merges primitive parts into one faceted, vertex-colored geometry.
 * part = { g: BufferGeometry, c: 0xRRGGBB, p: [x,y,z], r: [rx,ry,rz], s: number|[sx,sy,sz] }
 * Source geometries are only read (never mutated / disposed), so cached primitives are safe.
 */
export function mergeParts(parts) {
  let total = 0;
  const prepared = [];
  for (const part of parts) {
    const src = part.g.index ? part.g.toNonIndexed() : part.g;
    prepared.push({ src, temp: src !== part.g, part });
    total += src.getAttribute('position').count;
  }

  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  let offset = 0;

  for (const { src, temp, part } of prepared) {
    const m = toTransform(part);
    _n3.getNormalMatrix(m);
    _c.setHex(part.c === undefined ? 0xffffff : part.c);
    const pos = src.getAttribute('position');
    const cnt = pos.count;

    for (let i = 0; i < cnt; i++) {
      _v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(m);
      positions[(offset + i) * 3] = _v.x;
      positions[(offset + i) * 3 + 1] = _v.y;
      positions[(offset + i) * 3 + 2] = _v.z;
      colors[(offset + i) * 3] = _c.r;
      colors[(offset + i) * 3 + 1] = _c.g;
      colors[(offset + i) * 3 + 2] = _c.b;
    }

    // Flat face normals (true low-poly faceting, correct even with mirrored scales)
    for (let i = 0; i < cnt; i += 3) {
      const a = (offset + i) * 3;
      const b = a + 3;
      const c = a + 6;
      const abx = positions[b] - positions[a];
      const aby = positions[b + 1] - positions[a + 1];
      const abz = positions[b + 2] - positions[a + 2];
      const acx = positions[c] - positions[a];
      const acy = positions[c + 1] - positions[a + 1];
      const acz = positions[c + 2] - positions[a + 2];
      let nx = aby * acz - abz * acy;
      let ny = abz * acx - abx * acz;
      let nz = abx * acy - aby * acx;
      const det = m.determinant();
      if (det < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
        // Fix winding for mirrored parts so faces stay front-facing
        for (let k = 0; k < 3; k++) {
          const t = positions[b + k];
          positions[b + k] = positions[c + k];
          positions[c + k] = t;
        }
      }
      const len = Math.hypot(nx, ny, nz) || 1;
      for (let k = 0; k < 3; k++) {
        normals[a + k * 3] = nx / len;
        normals[a + k * 3 + 1] = ny / len;
        normals[a + k * 3 + 2] = nz / len;
      }
    }

    offset += cnt;
    if (temp) src.dispose();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  ensureOutlineNormals(geo);
  return geo;
}

/**
 * Memoized version of `mergeParts(parts)` for repeated character, enemy, boss, weapon & prop parts.
 * When every part uses a shared cached primitive (`PRIM.*`), builds and uploads the merged geometry
 * ONCE and reuses it across all future spawns (0 ms CPU, 0 extra GPU buffers, 0 GC spikes).
 */
export function cachedMergeParts(parts) {
  let canCache = parts.length > 0;
  let sig = '';
  for (let i = 0; i < parts.length; i++) {
    const pt = parts[i];
    if (!pt || !pt.g || !pt.g.userData || !pt.g.userData.shared) {
      canCache = false;
      break;
    }
    const p = pt.p;
    const r = pt.r;
    const s = pt.s;
    sig += `${pt.g.uuid}:${pt.c ?? 0xffffff}:`;
    sig += p ? `${p[0]},${p[1]},${p[2]}:` : '0:';
    sig += r ? `${r[0]},${r[1]},${r[2]}:` : '0:';
    if (s === undefined) sig += '1|';
    else if (typeof s === 'number') sig += `${s}|`;
    else sig += `${s[0]},${s[1]},${s[2]}|`;
  }

  if (!canCache) return mergeParts(parts);

  let geo = MERGED_PARTS_CACHE.get(sig);
  if (geo) {
    CACHE_STATS.mergedHits++;
    return geo;
  }
  CACHE_STATS.mergedMisses++;
  geo = mergeParts(parts);
  geo.userData.shared = true;
  MERGED_PARTS_CACHE.set(sig, geo);
  return geo;
}

/**
 * Exposes live geometry cache telemetry (useful for QA and mobile performance verification).
 */
export function getGeometryCacheStats() {
  return {
    primitiveGeos: GEO_CACHE.size,
    mergedGeos: MERGED_PARTS_CACHE.size,
    mergedHits: CACHE_STATS.mergedHits,
    mergedMisses: CACHE_STATS.mergedMisses,
  };
}

/**
 * Safely disposes all non-shared geometries and materials under `root`,
 * leaving cached shared resources intact in GPU memory.
 */
export function disposeObjectResources(root) {
  if (!root) return;
  const disposedGeos = new Set();
  const disposedMats = new Set();
  root.traverse((obj) => {
    if (!obj.isMesh && !obj.isLine && !obj.isPoints && !obj.isSprite) return;
    if (obj.geometry && !isSharedResource(obj.geometry) && !disposedGeos.has(obj.geometry)) {
      obj.geometry.dispose();
      disposedGeos.add(obj.geometry);
    }
    if (obj.material && !obj.userData?.isOutline) {
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) {
          if (m && !isSharedResource(m) && !disposedMats.has(m)) {
            m.dispose();
            disposedMats.add(m);
          }
        }
      } else if (!isSharedResource(obj.material) && !disposedMats.has(obj.material)) {
        obj.material.dispose();
        disposedMats.add(obj.material);
      }
    }
  });
}

// ==================== CACHED LOW-POLY PRIMITIVES ====================
// Primitives are shared building blocks (only read by mergeParts / used by simple meshes).

export const PRIM = {
  box: () => cachedGeometry('p_box', () => new THREE.BoxGeometry(1, 1, 1)),
  ico0: () => cachedGeometry('p_ico0', () => new THREE.IcosahedronGeometry(0.5, 0)),
  ico1: () => cachedGeometry('p_ico1', () => new THREE.IcosahedronGeometry(0.5, 1)),
  dodeca: () => cachedGeometry('p_dodeca', () => new THREE.DodecahedronGeometry(0.5, 0)),
  octa: () => cachedGeometry('p_octa', () => new THREE.OctahedronGeometry(0.5, 0)),
  tetra: () => cachedGeometry('p_tetra', () => new THREE.TetrahedronGeometry(0.5, 0)),
  cyl: (seg = 8, top = 0.5, bottom = 0.5) =>
    cachedGeometry(`p_cyl_${seg}_${top}_${bottom}`, () => new THREE.CylinderGeometry(top, bottom, 1, seg, 1)),
  cone: (seg = 6) => cachedGeometry(`p_cone_${seg}`, () => new THREE.ConeGeometry(0.5, 1, seg, 1)),
  sphere: (w = 8, h = 6) => cachedGeometry(`p_sph_${w}_${h}`, () => new THREE.SphereGeometry(0.5, w, h)),
  torus: (seg = 10, tube = 0.18, arc = Math.PI * 2) =>
    cachedGeometry(`p_tor_${seg}_${tube}_${arc.toFixed(3)}`, () => new THREE.TorusGeometry(0.5, tube, 4, seg, arc)),
  // Rounded "chamfered" box: an octagonal prism laid on its side reads as a beveled slab.
  bevelBox: () =>
    cachedGeometry('p_bevelbox', () => {
      const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1);
      g.rotateY(Math.PI / 8);
      return g;
    }),
};
