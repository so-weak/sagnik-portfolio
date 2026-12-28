// Small solid builders. Every shape is built twice (Gothic, then flat) with the same
// vertex count, so the two can be blended with a morph target.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = (t) => Math.min(1, Math.max(0, t));
export const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
export const range = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / (n - 1), i));

// Two-centred pointed arch, from the left springing to the right. R = 2 s k.
export function archPoint(s, spring, k, u, out = 0) {
  const R = 2 * s * k, cx = R - s, top = Math.acos(cx / R);
  const left = u <= 0.5, v = left ? u * 2 : (1 - u) * 2;
  const a = top * v, r = R + out;
  let x = cx - r * Math.cos(a);
  const y = spring + r * Math.sin(a);
  if (left && u === 0.5) x = 0;
  return [left ? Math.min(x, 0) : Math.max(-x, 0), y];
}
export function archY(s, spring, k, x) {
  const R = 2 * s * k, cx = R - s, ax = Math.abs(x);
  return spring + Math.sqrt(Math.max(0, R * R - (ax + cx) ** 2));
}

function toGeo(tris) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  g.computeVertexNormals();
  return g;
}

// Solid between two polylines of equal length (in XY), extruded from z0 to z1.
export function ribbon(A, B, z0, z1, caps = true) {
  const t = [];
  const q = (a, b, c, d) => t.push(...a, ...b, ...c, ...a, ...c, ...d);
  const p = (v, z) => [v[0], v[1], z];
  for (let i = 0; i < A.length - 1; i++) {
    q(p(A[i], z1), p(A[i + 1], z1), p(B[i + 1], z1), p(B[i], z1));
    q(p(A[i + 1], z0), p(A[i], z0), p(B[i], z0), p(B[i + 1], z0));
    q(p(A[i], z0), p(A[i + 1], z0), p(A[i + 1], z1), p(A[i], z1));
    q(p(B[i + 1], z0), p(B[i], z0), p(B[i], z1), p(B[i + 1], z1));
  }
  if (caps) {
    const n = A.length - 1;
    q(p(A[0], z0), p(A[0], z1), p(B[0], z1), p(B[0], z0));
    q(p(A[n], z1), p(A[n], z0), p(B[n], z0), p(B[n], z1));
  }
  const g = toGeo(t);
  // Ribbons may run either way round; make sure faces point outward.
  let vol = 0;
  const v = g.attributes.position.array;
  for (let i = 0; i < v.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = v.subarray(i, i + 9);
    vol += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  g.userData.vol = vol;
  return g;
}
export function flip(g) {
  const v = g.attributes.position.array;
  for (let i = 0; i < v.length; i += 9) for (let j = 0; j < 3; j++) { const k = v[i + 3 + j]; v[i + 3 + j] = v[i + 6 + j]; v[i + 6 + j] = k; }
  g.computeVertexNormals();
  return g;
}

// Tube along a 3D path with a per-ring radius and a radial profile.
export function tube(path, radius, sides = 8) {
  sides = Math.min(sides, 6);
  const t = [], rings = [];
  const up = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    if (!T.lengthSq()) T.set(1, 0, 0);
    N.crossVectors(Math.abs(T.y) > 0.99 ? N.set(1, 0, 0) : up, T).normalize();
    B.crossVectors(T, N);
    const r = typeof radius === 'function' ? radius(i) : radius;
    rings.push(range(sides + 1, (s) => {
      const q = s / sides * Math.PI * 2;
      return [0, 1, 2].map((k) => path[i][k] + r * (Math.cos(q) * N.getComponent(k) + Math.sin(q) * B.getComponent(k)));
    }));
  }
  for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < sides; s++) {
    const a = rings[i][s], b = rings[i][s + 1], c = rings[i + 1][s + 1], d = rings[i + 1][s];
    t.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  return toGeo(t);
}

// Vertical solid from rings [y, scale] and a plan profile fn(angle) -> [x, z].
export function lathe(rings, profile, sides = 48) {
  const t = [];
  const ring = ([y, s]) => range(sides + 1, (i) => { const [x, z] = profile(-i / sides * Math.PI * 2); return [x * s, y, z * s]; });
  const R = rings.map(ring);
  for (let i = 0; i < R.length - 1; i++) for (let s = 0; s < sides; s++) {
    const a = R[i][s], b = R[i][s + 1], c = R[i + 1][s + 1], d = R[i + 1][s];
    t.push(...b, ...a, ...d, ...b, ...d, ...c);
  }
  const [y] = rings[rings.length - 1], top = R[R.length - 1];
  for (let s = 0; s < sides; s++) t.push(0, y, 0, ...top[s + 1], ...top[s]);
  return toGeo(t);
}

export function morphPair(a, b) {
  a.morphAttributes.position = [b.attributes.position];
  a.morphAttributes.normal = [b.attributes.normal];
  return a;
}
// build(f) returns a geometry for f = 0 (Gothic) or 1 (flat)
export function morph(build) {
  const a = build(0), b = build(1);
  if (a.userData.vol < 0) { flip(a); flip(b); }
  return morphPair(a, b);
}
export function solid(A, B, z0, z1) {
  const g = ribbon(A, B, z0, z1);
  return g.userData.vol < 0 ? flip(g) : g;
}

export function box(w, h, d, x = 0, y = 0, z = 0) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  g.deleteAttribute('uv');
  g.translate(x, y, z);
  return g;
}

export function merged(list) {
  for (const g of list) g.deleteAttribute('uv');
  const g = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  // morphed meshes must never be culled against their Gothic bounds alone
  return g;
}
export function mesh(list, mat, parent, shadow = true) {
  const m = new THREE.Mesh(merged(list), mat);
  // bounds cover the Gothic and the flat state, so meshes can be culled
  if (m.geometry.morphAttributes.position) { m.updateMorphTargets(); m.geometry.computeBoundingSphere(); }
  m.castShadow = m.receiveShadow = shadow;
  parent.add(m);
  return m;
}

// All morphing meshes of one material become one draw: a slot per moving part picks its own blend.
export function batchMorphs(list, scene) {
  const fns = [], uSlot = { value: new Float32Array(48) }, buckets = new Map(), mats = new Map();
  for (const [m, t, far] of list) {
    let k = fns.indexOf(t); if (k < 0) k = fns.push(t) - 1;
    const key = m.material.uuid + (far ? 'f' : 'n');
    if (!buckets.has(key)) buckets.set(key, { mat: m.material, far, parts: [], shadow: m.castShadow });
    buckets.get(key).parts.push([m.geometry, k]);
    m.removeFromParent();
  }
  const inject = (s, normals) => {
    s.uniforms.uSlot = uSlot;
    s.vertexShader = 'attribute vec3 aP2, aN2; attribute float aSlot; uniform float uSlot[48];\n' + s.vertexShader
      .replace('#include <begin_vertex>', 'vec3 transformed = mix(position, aP2, uSlot[int(aSlot)]);');
    if (normals) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(normal, aN2, uSlot[int(aSlot)]) + vec3(0., 1e-5, 0.));');
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => inject(s, false);
  depth.customProgramCacheKey = () => 'walk-batch-depth';
  const out = [];
  for (const { mat, far, parts, shadow } of buckets.values()) {
    if (!mats.has(mat)) {
      const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
      mat.onBeforeCompile = (s, r) => { base.call(mat, s, r); inject(s, true); };
      mat.customProgramCacheKey = () => key + 'batch';
      mats.set(mat, 1);
    }
    const n = parts.reduce((a, [g]) => a + g.attributes.position.count, 0);
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), P2 = new Float32Array(n * 3), N2 = new Float32Array(n * 3), S = new Float32Array(n);
    let o = 0;
    for (const [g, k] of parts) {
      P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
      P2.set(g.morphAttributes.position[0].array, o * 3); N2.set(g.morphAttributes.normal[0].array, o * 3);
      S.fill(k, o, o + g.attributes.position.count); o += g.attributes.position.count;
      g.dispose();
    }
    const g = new THREE.BufferGeometry();
    for (const [name, a, size] of [['position', P, 3], ['normal', N, 3], ['aP2', P2, 3], ['aN2', N2, 3], ['aSlot', S, 1]]) g.setAttribute(name, new THREE.BufferAttribute(a, size));
    const box3 = new THREE.Box3().setFromArray(P).union(new THREE.Box3().setFromArray(P2));
    g.boundingSphere = box3.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = shadow; m.customDepthMaterial = depth; m.userData.far = far;
    scene.add(m); out.push(m);
  }
  return { meshes: out, update(p) { for (let i = 0; i < fns.length; i++) uSlot.value[i] = fns[i](p); } };
}
