// Keyframed camera paths, shared by the engine and the single-model harness.
import * as THREE from 'three';

export const DEFAULT_FOV = 32;
const smooth = (t) => t * t * (3 - 2 * t);
const v = (a, out = new THREE.Vector3()) => out.set(a[0], a[1], a[2]);

function catmull(p0, p1, p2, p3, t, k) {
  // Hermite with softened tangents: passes through keys, never stalls, little overshoot
  const t2 = t * t, t3 = t2 * t;
  const m1 = (p2 - p0) * 0.5 * k, m2 = (p3 - p1) * 0.5 * k;
  return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2;
}

export function newPose() {
  return { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: DEFAULT_FOV };
}

export function copyPose(to, from) {
  to.pos.copy(from.pos); to.look.copy(from.look); to.fov = from.fov;
  return to;
}

// keys: [{p|t, pos, look, fov?}] sorted; returns out
export function samplePath(keys, x, out, field = 'p') {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && x > keys[i + 1][field]) i++;
  const k1 = keys[i], k2 = keys[Math.min(i + 1, n - 1)];
  const span = k2[field] - k1[field];
  let t = span > 1e-6 ? Math.min(1, Math.max(0, (x - k1[field]) / span)) : 0;
  t = t * 0.45 + smooth(t) * 0.55;
  const k0 = keys[Math.max(i - 1, 0)], k3 = keys[Math.min(i + 2, n - 1)];
  for (const [prop, dst] of [['pos', out.pos], ['look', out.look]]) {
    dst.set(
      catmull(k0[prop][0], k1[prop][0], k2[prop][0], k3[prop][0], t, 0.6),
      catmull(k0[prop][1], k1[prop][1], k2[prop][1], k3[prop][1], t, 0.6),
      catmull(k0[prop][2], k1[prop][2], k2[prop][2], k3[prop][2], t, 0.6),
    );
  }
  const f1 = k1.fov ?? DEFAULT_FOV, f2 = k2.fov ?? DEFAULT_FOV;
  out.fov = f1 + (f2 - f1) * t;
  return out;
}

export { v as toVec3 };
