// Math, collision, and geometry helpers (allocation-free hot paths)

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function distSq2D(ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  return dx * dx + dz * dz;
}

export function dist2D(ax, az, bx, bz) {
  return Math.hypot(bx - ax, bz - az);
}

export function angleBetween(ax, az, bx, bz) {
  return Math.atan2(bz - az, bx - ax);
}

export function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function angleDiff(a, b) {
  return normalizeAngle(b - a);
}

export function randRange(min, max) {
  return min + Math.random() * (max - min);
}

export function randInt(min, max) {
  return Math.floor(randRange(min, max + 1));
}

export function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Resolves circle vs AABB collision by pushing circle out along minimum penetration axis.
 * Mutates `pos.x` and `pos.z` in place for sliding movement without snagging on corners.
 */
export function resolveCircleAABB(pos, radius, boxMinX, boxMaxX, boxMinZ, boxMaxZ) {
  const closestX = clamp(pos.x, boxMinX, boxMaxX);
  const closestZ = clamp(pos.z, boxMinZ, boxMaxZ);

  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const d2 = dx * dx + dz * dz;

  if (d2 >= radius * radius) return false;

  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    const push = radius - d;
    pos.x += (dx / d) * push;
    pos.z += (dz / d) * push;
  } else {
    // Center is inside box; push out along shortest axis
    const leftPen = Math.abs(pos.x - boxMinX);
    const rightPen = Math.abs(boxMaxX - pos.x);
    const topPen = Math.abs(pos.z - boxMinZ);
    const botPen = Math.abs(boxMaxZ - pos.z);
    const minPen = Math.min(leftPen, rightPen, topPen, botPen);
    if (minPen === leftPen) pos.x = boxMinX - radius;
    else if (minPen === rightPen) pos.x = boxMaxX + radius;
    else if (minPen === topPen) pos.z = boxMinZ - radius;
    else pos.z = boxMaxZ + radius;
  }
  return true;
}

/**
 * Checks if a circle intersects an AABB (for projectiles vs walls/crates).
 */
export function circleIntersectsAABB(cx, cz, radius, minX, maxX, minZ, maxZ) {
  const closestX = clamp(cx, minX, maxX);
  const closestZ = clamp(cz, minZ, maxZ);
  const dx = cx - closestX;
  const dz = cz - closestZ;
  return dx * dx + dz * dz <= radius * radius;
}

/**
 * Distance from point (px, pz) to line segment (ax, az)-(bx, bz).
 */
export function pointToSegmentDistSq(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-8) return distSq2D(px, pz, ax, az);
  const t = clamp(((px - ax) * abx + (pz - az) * abz) / lenSq, 0, 1);
  const projX = ax + abx * t;
  const projZ = az + abz * t;
  return distSq2D(px, pz, projX, projZ);
}

/**
 * Checks whether a target is inside a forward cone/arc.
 */
export function isPointInCone(ox, oz, dirAngle, range, halfArcRad, tx, tz, targetRadius = 0) {
  const dx = tx - ox;
  const dz = tz - oz;
  const d = Math.hypot(dx, dz);
  if (d > range + targetRadius) return false;
  if (d < 0.01) return true;
  const ang = Math.atan2(dz, dx);
  const diff = Math.abs(angleDiff(dirAngle, ang));
  // Expand slightly for target radius
  const angularSlack = Math.atan2(targetRadius, Math.max(0.5, d));
  return diff <= halfArcRad + angularSlack;
}
