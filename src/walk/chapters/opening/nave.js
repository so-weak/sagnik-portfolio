// Kolkata: the cathedral porch and nave, turning bay by bay into the Bahaus hall and gateway.
// Coordinates are those of the approved walk (metres, -z forward); opening.js places the group.
import * as THREE from 'three';
import { leadedGlass, textTexture, START, STAGGER, DUR } from './tex.js';
import { mergeGeometries as mergeAll0 } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const mergeAll = (l) => mergeAll0(l, false);
import { lerp, smooth, range, clamp01, archPoint, archY, solid, morph, morphPair, tube, lathe, box, mesh, merged, flip, batchMorphs } from './geo.js';

export const FLOOR = 0.75;
export const SUN = new THREE.Vector3(-0.71, 0.52, -0.48).normalize().set(-0.66, 0.52, 0.44).normalize();
const BAY = 4.2, NB = 9, Z0 = -6, HW = 3.8;
const bayT = (p, i) => smooth((p - START - i * STAGGER) / DUR);

export function ground(z) {
  if (z > 1.5) return 0;
  if (z > -0.3) return 0.15 * Math.min(5, 1 + Math.floor((1.5 - z) / 0.36));
  if (z > -52) return FLOOR;
  if (z > -53.8) return Math.max(0, FLOOR - 0.15 * Math.min(5, 1 + Math.floor((-52 - z) / 0.36)));
  return 0;
}

export function buildNave(scene, M, heavy) {
  const morphs = []; // [mesh, t(p)]
  const anim = [];   // fn(p)
  const addMorph = (list, mat, parent, t, far = false) => { const m = mesh(list, mat, parent); morphs.push([m, t, far]); return m; };
  // a moving part that collapses as the front passes: the second state is the first, mapped
  const vanish = (g, f) => { const b = g.clone(), a = b.attributes.position; for (let v = 0; v < a.count; v++) { const q = f(a.getX(v), a.getY(v), a.getZ(v)); a.setXYZ(v, q[0], q[1], q[2]); } return morphPair(g, b); };

  // ---------------------------------------------------------------- Kolkata: forecourt and porch
  const old = new THREE.Group(); scene.add(old);
  const O = [], T = [], D = [], K = []; // stone, trim, dark stone, voids
  const XY = (pts) => pts.map((q) => q.slice());

  // arched wall: rectangle outline with a pointed opening, coursed face
  function archedWall(list, { half, top, s, spring, k, base, z0, z1, topFn }) {
    const n = 40, inner = [], outer = [];
    const ytop = topFn || (() => top);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      inner.push(archPoint(s, spring, k, u));
      let q;
      if (u <= 0.25) q = [-half, lerp(spring, ytop(-half), u * 4)];
      else if (u >= 0.75) q = [half, lerp(ytop(half), spring, (u - 0.75) * 4)];
      else { const x = lerp(-half, half, (u - 0.25) * 2); q = [x, ytop(x)]; }
      outer.push(q);
    }
    list.push(solid(inner, outer, z0, z1));
    for (const e of [-1, 1]) list.push(box(half - s, spring - base, z1 - z0, e * (s + half) / 2, (spring + base) / 2, (z0 + z1) / 2));
  }
  // voussoired arch order with a roll moulding under it
  function archOrder(list, s, spring, k, t, z0, z1, n, base) {
    for (let i = 0; i < n; i++) {
      const g = 0.008 / (s * 2.4), a = i / n + g, b = (i + 1) / n - g;
      const A = range(5, (j) => archPoint(s, spring, k, lerp(a, b, j / 4)));
      const B = range(5, (j) => archPoint(s, spring, k, lerp(a, b, j / 4), t));
      list.push(solid(A, B, z0, z1 + (i % 2) * 0.012));
    }
    list.push(tube(range(41, (i) => [...archPoint(s, spring, k, i / 40), z1 - 0.04]), 0.075, 8));
    for (const e of [-1, 1]) {
      list.push(tube([[e * s, base, z1 - 0.04], [e * s, spring, z1 - 0.04]], 0.09, 10));
      list.push(box(t + 0.1, 0.16, z1 - z0 + 0.14, e * (s + t / 2), spring - 0.08, (z0 + z1) / 2));
      list.push(box(t + 0.1, 0.34, z1 - z0 + 0.14, e * (s + t / 2), base + 0.17, (z0 + z1) / 2));
      list.push(box(t, spring - base, z1 - z0, e * (s + t / 2), (spring + base) / 2, (z0 + z1) / 2));
    }
  }
  // stepped buttress: side elevation with weathered set-offs, projecting toward +z
  function buttress(x, z, w, stages, rot = 0) {
    const out = [];
    let y = 0;
    for (const [h, d, next] of stages) {
      const A = [[0, y], [0, y + h], [0, y + h + (d - next) * 1.25]];
      const B = [[d, y], [d, y + h], [next, y + h + (d - next) * 1.25]];
      const g = solid(A, B, -w / 2, w / 2);
      g.rotateY(-Math.PI / 2); out.push(g);
      // drip mould at each set-off
      out.push(box(w + 0.1, 0.09, d + 0.06, 0, y + h, (d + 0.06) / 2));
      y += h + (d - next) * 1.25;
    }
    out.push(box(w + 0.14, 0.45, stages[0][1] + 0.08, 0, 0.22, (stages[0][1] + 0.08) / 2));
    for (const g of out) { g.rotateY(rot); g.translate(x, 0, z); O.push(g); }
  }
  function pinnacle(x, y, z, s) {
    T.push(box(s, s * 2.6, s, x, y + s * 1.3, z), box(s * 1.35, s * 0.2, s * 1.35, x, y + s * 2.65, z));
    const c = new THREE.ConeGeometry(s * 0.72, s * 4.2, 4).toNonIndexed(); c.rotateY(Math.PI / 4); c.translate(x, y + s * 4.8, z); T.push(c);
    for (let i = 1; i < 5; i++) for (const e of [-1, 1]) {
      const r = s * 0.5 * (1 - i / 5.4), yy = y + s * 2.7 + i * s * 0.75;
      T.push(box(s * 0.17, s * 0.17, s * 0.17, x + e * r, yy, z), box(s * 0.17, s * 0.17, s * 0.17, x, yy, z + e * r));
    }
    T.push(box(s * 0.22, s * 0.4, s * 0.22, x, y + s * 7, z));
    // gablets on the shaft
    T.push(solid([[x - s * 0.55, y + s * 1.9], [x, y + s * 2.9]], [[x + s * 0.55, y + s * 1.9], [x + s * 0.01, y + s * 2.9]], z + s * 0.45, z + s * 0.62));
  }
  function parapet(x0, x1, y, z, along = 'x') {
    const L = x1 - x0, n = Math.round(L / 0.72);
    const put = (w, h, d, u, yy) => T.push(along === 'x' ? box(w, h, d, u, yy, z) : box(d, h, w, z, yy, u));
    put(L, 0.16, 0.5, (x0 + x1) / 2, y + 0.08);
    put(L, 0.45, 0.24, (x0 + x1) / 2, y + 0.38);
    for (let i = 0; i < n; i++) {
      const u = x0 + (i + 0.5) * L / n;
      put(L / n * 0.55, 0.36, 0.26, u, y + 0.78);
      put(L / n * 0.55 + 0.07, 0.07, 0.34, u, y + 0.99);
    }
  }

  // porch: front face z=0, 2.2 m deep, open toward the steps
  const porch = { s: 1.85, spring: 3.25, k: 0.78 };
  const porchApex = archY(porch.s + 0.7, porch.spring, porch.k, 0);
  archedWall(O, { half: 3.45, s: porch.s + 0.64, spring: porch.spring, k: porch.k, base: 0, z0: -0.75, z1: 0, topFn: (x) => Math.max(6.35, 8.9 - Math.abs(x) * 1.28) });
  archOrder(T, porch.s + 0.42, porch.spring, porch.k, 0.24, -0.3, 0.02, 17, FLOOR);
  archOrder(T, porch.s + 0.2, porch.spring, porch.k, 0.24, -0.52, -0.22, 17, FLOOR);
  archOrder(T, porch.s, porch.spring, porch.k, 0.22, -0.74, -0.46, 17, FLOOR);
  // hood mould and gable coping
  T.push(tube(range(41, (i) => [...archPoint(porch.s + 0.68, porch.spring, porch.k, i / 40), 0.07]), 0.09));
  for (const e of [-1, 1]) {
    T.push(solid([[e * 2.02, 6.32], [0, 8.9]], [[e * 2.02, 6.6], [0, 9.22]], -0.6, 0.16));
    for (let i = 1; i < 8; i++) T.push(box(0.13, 0.22, 0.13, e * 2.02 * (1 - i / 8), lerp(6.66, 9.2, i / 8), 0.02));
    parapet(e < 0 ? -3.5 : 2.05, e < 0 ? -2.05 : 3.5, 6.35, -0.2);
    O.push(box(0.75, 6.35, 1.6, e * 3.08, 3.17, -1.5));
    buttress(e * 3.2, -0.15, 0.62, [[2.0, 1.25, 0.9], [2.0, 0.9, 0.55], [1.5, 0.55, 0.2]]);
    buttress(e * 3.4, -1.2, 0.6, [[2.2, 1.0, 0.65], [2.2, 0.65, 0.3]], e * Math.PI / 2);
    pinnacle(e * 3.25, 6.4, -0.1, 0.36);
    parapet(-2.2, 0, 6.35, e * 3.2, 'z');
  }
  T.push(box(0.14, 0.95, 0.14, 0, 9.6, -0.2), box(0.6, 0.14, 0.14, 0, 9.75, -0.2));
  // cross panel in the gable
  T.push(box(0.16, 0.8, 0.08, 0, porchApex + 0.95, 0.04), box(0.5, 0.16, 0.08, 0, porchApex + 1.05, 0.04));
  O.push(box(6.9, 0.3, 2.2, 0, 6.5 + 1.4, -1.9));
  // string courses
  for (const e of [-1, 1]) T.push(box(1.0, 0.16, 0.22, e * 2.95, 5.55, 0.08));

  // west front behind the porch: the nave's entrance wall with lancets
  const west = { s: 1.85, spring: 3.25, k: 0.78 };
  archedWall(O, { half: 4.7, s: west.s + 0.3, spring: west.spring, k: west.k, base: 0, z0: -6.45, z1: -5.75, topFn: (x) => 12.6 - Math.abs(x) * 0.42 });
  archOrder(T, west.s + 0.06, west.spring, west.k, 0.26, -5.95, -5.6, 17, FLOOR);
  for (const e of [-1, 1]) {
    O.push(box(0.6, 7.4, 3.8, e * 3.15, 3.7, -3.9)); // porch passage walls
    T.push(solid([[0, 12.6], [e * 4.7, 10.62]], [[0, 12.95], [e * 4.7, 10.97]], -6.5, -5.6));
    buttress(e * 4.7, -5.85, 0.75, [[3.4, 1.4, 0.95], [3.4, 0.95, 0.5], [2.4, 0.5, 0.15]]);
    pinnacle(e * 4.75, 10.5, -5.9, 0.45);
  }
  pinnacle(0, 12.6, -6.0, 0.34);
  O.push(box(6, 0.3, 3.5, 0, 7.3, -4.0));

  // a lancet window applied to a wall face, with voids, mullion, sub-arches and louvres
  function lancet(x, y, z, w, h, { louvre = false, hood = true } = {}) {
    const s = w / 2, k = 0.9, spring = y + h - archY(s, 0, k, 0);
    const A = range(21, (i) => archPoint(s, spring, k, i / 20));
    K.push(solid(A.map((q) => [q[0] + x, q[1]]), A.map((q) => [q[0] + x, spring]), z - 0.05, z + 0.02));
    K.push(box(w, spring - y, 0.07, x, (spring + y) / 2, z - 0.015));
    const roll = (pts, r) => T.push(tube(pts, r, 8));
    roll(A.map((q) => [q[0] + x, q[1], z + 0.1]), 0.09);
    for (const e of [-1, 1]) roll([[x + e * s, y, z + 0.1], [x + e * s, spring, z + 0.1]], 0.09);
    if (hood) roll(range(25, (i) => { const q = archPoint(s + 0.17, spring, k, i / 24); return [q[0] + x, q[1], z + 0.14]; }), 0.07);
    T.push(box(w + 0.4, 0.16, 0.3, x, y - 0.06, z + 0.1));
    roll([[x, y, z + 0.07], [x, spring + 0.1, z + 0.07]], 0.055);
    for (const e of [-1, 1]) roll(range(13, (i) => { const q = archPoint(s / 2, spring, 0.85, i / 12); return [q[0] + x + e * s / 2, q[1], z + 0.07]; }), 0.05);
    roll(range(21, (i) => { const a = i / 20 * Math.PI * 2; return [x + Math.cos(a) * s * 0.33, spring + archY(s, 0, k, 0) * 0.64 + Math.sin(a) * s * 0.33, z + 0.07]; }), 0.045);
    if (louvre) for (let yy = y + 0.15; yy < spring; yy += 0.26) { const g = box(w - 0.1, 0.05, 0.2); g.rotateX(0.6); g.translate(x, yy, z + 0.05); D.push(g); }
    else for (let yy = y + 0.5; yy < spring; yy += 0.55) T.push(box(w, 0.035, 0.05, x, yy, z + 0.04));
  }
  for (const e of [-1, 1]) lancet(e * 3.55, 6.6, -5.73, 0.95, 3.1);
  lancet(0, 9.75, -5.73, 1.35, 2.5);

  // long flank either side with lancets, buttresses, parapet
  for (const e of [-1, 1]) {
    const x0 = 5.0, x1 = 19;
    O.push(box(x1 - x0, 9.2, 0.7, e * (x0 + x1) / 2, 4.6, -8.6));
    T.push(box(x1 - x0, 0.2, 0.9, e * (x0 + x1) / 2, 2.2, -8.55), box(x1 - x0, 0.14, 0.86, e * (x0 + x1) / 2, 5.0, -8.55));
    parapet(e < 0 ? -x1 : x0, e < 0 ? -x0 : x1, 9.2, -8.4);
    for (let i = 0; i < 4; i++) {
      const x = e * (6.9 + i * 3.4);
      lancet(x, 2.7, -8.23, 1.5, 5.6);
      buttress(x + e * 1.7, -8.3, 0.6, [[3.0, 1.2, 0.8], [3.0, 0.8, 0.45], [2.0, 0.45, 0.1]]);
      pinnacle(x + e * 1.7, 9.3, -8.35, 0.3);
    }
    // low annexe wall, as in the photograph
    O.push(box(8, 3.0, 0.5, e * 7.1, 1.5, -2.6));
    parapet(e < 0 ? -11.1 : 4.1, e < 0 ? -4.1 : 11.1, 3.0, -2.55);
  }

  // tower
  const tx = 11.5, tz = -17, tw = 6.4, th = 24;
  O.push(box(tw, th, tw, tx, th / 2, tz));
  for (const yy of [10, 13.2, 22.6]) T.push(box(tw + 0.4, 0.25, tw + 0.4, tx, yy, tz));
  for (const e of [-1, 1]) {
    lancet(tx + e * 1.3, 14.0, tz + tw / 2 + 0.02, 1.5, 7.6, { louvre: true });
    for (const f of [-1, 1]) {
      O.push(box(0.75, th + 1.2, 0.75, tx + e * tw / 2, (th + 1.2) / 2, tz + f * tw / 2));
      pinnacle(tx + e * tw / 2, th + 1.2, tz + f * tw / 2, 0.6);
    }
    parapet(tx - 2.8, tx + 2.8, th, tz + e * tw / 2);
    parapet(tz - 2.8, tz + 2.8, th, tx + e * tw / 2, 'z');
    pinnacle(tx, th + 0.6, tz + e * tw / 2, 0.3);
  }

  // gate piers at the edge of the forecourt: they sweep past the lens
  for (const e of [-1, 1]) {
    const x = e * 5.4 + 0.9, z = 12.6;
    O.push(box(0.72, 2.5, 0.72, x, 1.25, z));
    T.push(box(0.95, 0.4, 0.95, x, 0.2, z), box(0.9, 0.16, 0.9, x, 2.55, z), box(0.82, 0.1, 0.82, x, 1.9, z));
    pinnacle(x, 2.6, z, 0.26);
    O.push(box(9, 0.55, 0.45, x + e * 4.8, 0.27, z));
    T.push(box(9, 0.12, 0.6, x + e * 4.8, 0.6, z));
    for (let i = 0; i < 64; i++) { const bx = x + e * (0.45 + i * 0.14); K.push(box(0.022, 0.86, 0.022, bx, 1.07, z)); if (i % 16 === 0) K.push(box(0.07, 1.02, 0.07, bx, 1.15, z), box(0.11, 0.07, 0.11, bx, 1.69, z)); }
    K.push(box(9, 0.035, 0.05, x + e * 4.8, 1.38, z), box(9, 0.035, 0.05, x + e * 4.8, 0.76, z));
  }

  // porch passage: string course, stone benches and blind lancets
  for (const e of [-1, 1]) {
    T.push(box(0.16, 0.14, 4.4, e * 2.8, FLOOR + 2.45, -3.6), box(0.5, 0.12, 4.0, e * 2.62, FLOOR + 0.5, -3.7), box(0.34, 0.45, 3.8, e * 2.7, FLOOR + 0.22, -3.7));
    for (const z of [-2.2, -3.6, -5.0]) {
      const x = e * 2.83, sp = FLOOR + 1.75;
      T.push(tube(range(21, (i) => { const q = archPoint(0.52, sp, 0.85, i / 20); return [x, q[1], z + q[0]]; }), 0.065, 8));
      for (const f of [-1, 1]) T.push(tube([[x, FLOOR + 0.55, z + f * 0.52], [x, sp, z + f * 0.52]], 0.065, 8));
    }
  }
  mesh(O, M.old, old); mesh(T, M.old, old); mesh(D, M.oldDark, old); mesh(K, M.iron, old);

  // steps up into the porch (kept for both places)
  const steps = [];
  for (let i = 0; i < 5; i++) {
    const z = 1.5 - i * 0.36, h = 0.15 * (i + 1);
    steps.push(box(5.6, h, 0.36, 0, h / 2, z - 0.18), box(5.66, 0.045, 0.4, 0, h - 0.02, z - 0.165));
  }
  for (const e of [-1, 1]) steps.push(box(0.5, 0.92, 2.1, e * 2.98, 0.46, 0.55), box(0.62, 0.12, 2.22, e * 2.98, 0.96, 0.55));
  mesh(steps, M.court, scene);

  // ---------------------------------------------------------------- the nave, one group per bay
  const glassTex = leadedGlass();
  const panes = [];
  const WIN = { s: 1.04, sill: FLOOR + 1.15, spring: FLOOR + 3.9, k: 0.86 };
  const FWIN = { s: 1.8, sill: FLOOR + 1.0, top: FLOOR + 4.85 };
  const COLS = [0x1c46c8, 0xc92316, 0xf0b21c, 0xf1ead8];
  const aRise = archY(HW, 0, 0.75, 0);

  for (let i = 0; i < NB; i++) {
    const zc = Z0 - BAY * (i + 0.5);
    const t = (p) => bayT(p, i);
    const walls = [], trac = [];
    for (const side of [-1, 1]) {
      const place = (g) => { g.rotateY(-side * Math.PI / 2); g.translate(side * 3.95, 0, zc); return g; };
      const both = (build) => {
        const a = build(0), b = build(1);
        if (a.userData.vol < 0) { flip(a); flip(b); }
        return morphPair(place(a), place(b));
      };
      // wall with window: pointed lancet -> wide square opening
      walls.push(both((f) => {
        const w = lerp(WIN.s, FWIN.s, f), sill = lerp(WIN.sill, FWIN.sill, f), top = lerp(11.2, FLOOR + 5.75, f), half = BAY / 2;
        const inner = [], outer = [];
        const N = 8, mid = FLOOR + 3;
        for (let j = 0; j <= N; j++) { const u = j / N; inner.push([lerp(-w, w, u), sill]); outer.push([lerp(-half, half, u), FLOOR]); }
        for (let j = 1; j <= N; j++) { const u = j / N; inner.push([w, lerp(sill, f ? FWIN.top : WIN.spring, u)]); outer.push([half, lerp(FLOOR, mid, u)]); }
        for (let j = 1; j <= 32; j++) {
          const u = j / 32;
          const q = archPoint(WIN.s, WIN.spring, WIN.k, 1 - u);
          inner.push([lerp(q[0], lerp(w, -w, u), f), lerp(q[1], FWIN.top, f)]);
          outer.push(u <= 0.25 ? [half, lerp(mid, top, u * 4)] : u >= 0.75 ? [-half, lerp(top, mid, (u - 0.75) * 4)] : [lerp(half, -half, (u - 0.25) * 2), top]);
        }
        for (let j = 1; j <= N; j++) { const u = j / N; inner.push([-w, lerp(f ? FWIN.top : WIN.spring, sill, u)]); outer.push([-half, lerp(mid, FLOOR, u)]); }
        return solid(inner, outer, -0.55, 0);
      }));
      // splayed order and hood mould around the window, shrinking to a thin black frame
      const framePath = (f, out, z) => {
        const w = lerp(WIN.s, FWIN.s, f) + out * (1 - f), sill = lerp(WIN.sill, FWIN.sill, f);
        const sp = f ? FWIN.top : WIN.spring;
        const pts = range(6, (j, u) => [-w, lerp(sill, sp, u), z]);
        for (let j = 0; j <= 30; j++) {
          const q = archPoint(WIN.s + out, WIN.spring, WIN.k, j / 30);
          pts.push([lerp(q[0], lerp(-w, w, j / 30), f), lerp(q[1], FWIN.top, f), z]);
        }
        pts.push(...range(6, (j, u) => [w, lerp(sp, sill, u), z]));
        return pts;
      };
      trac.push(both((f) => tube(framePath(f, 0, -0.04), lerp(0.085, 0.035, f), 8)));
      walls.push(both((f) => tube(framePath(f, 0.2, lerp(0.04, -0.1, f)), lerp(0.07, 0.01, f), 8)));
      walls.push(both((f) => { const w = lerp(WIN.s, FWIN.s, f) + 0.2, y = lerp(WIN.sill, FWIN.sill, f); return solid([[-w, y - 0.14], [w, y - 0.14]], [[-w, y], [w, y]], -0.2, lerp(0.16, 0.05, f)); }));
      // string course below the windows
      walls.push(both((f) => solid([[-2.1, FLOOR + 0.82], [2.1, FLOOR + 0.82]], [[-2.1, FLOOR + lerp(0.96, 0.86, f)], [2.1, FLOOR + lerp(0.96, 0.86, f)]], -0.05, lerp(0.12, 0.01, f))));
      // tracery: mullion, two sub-arches and a foiled circle, all drawn up into the lintel
      trac.push(both((f) => tube([[0, lerp(WIN.sill, FWIN.top, f), -0.2], [0, lerp(WIN.spring + 0.35, FWIN.top, f), -0.2]], lerp(0.06, 0.001, f), 8)));
      for (const e of [-1, 1]) trac.push(both((f) => tube(range(17, (j) => {
        const q = archPoint(WIN.s / 2, WIN.spring, 0.86, j / 16);
        return [q[0] + e * WIN.s / 2 * lerp(1, 1.7, f), lerp(q[1], FWIN.top, f), -0.2];
      }), lerp(0.05, 0.001, f), 8)));
      trac.push(both((f) => tube(range(33, (j) => {
        const a = j / 32 * Math.PI * 2, r = 0.36 + 0.035 * Math.abs(Math.sin(a * 2));
        return [Math.cos(a) * r, lerp(WIN.spring + 1.14 + Math.sin(a) * r, FWIN.top, f), -0.2];
      }), lerp(0.045, 0.001, f), 8)));

      // glass: four lights that leave the window and become fins
      for (let c = 0; c < 4; c++) {
        const col = new THREE.Color(COLS[[0, 1, 0, 2, 1, 0, 2, 3][(c + i * 3 + (side > 0 ? 2 : 0)) % 8]]);
        panes.push({ col, i, side, c, cx: -WIN.s + (c + 0.5) * WIN.s / 2, zc });
      }
    }
    addMorph(walls, M.stone, scene, t, i > 2);
    addMorph(trac, M.steel, scene, t, i > 2);

    // groin vault web -> flat ceiling
    const web = (f) => {
      const nx = 26, nz = 16, pos = [];
      const P = (a, b) => {
        const x = lerp(-3.95, 3.95, a / nx), dz = lerp(-BAY / 2, BAY / 2, b / nz);
        const va = archY(HW, 0, 0.75, Math.min(Math.abs(x), HW)), vb = archY(BAY / 2, 0, 0.9, dz) * aRise / archY(BAY / 2, 0, 0.9, 0);
        return [x, lerp(FLOOR + 4.6 + 0.12 + Math.max(va, vb), FLOOR + 5.72, f), zc + dz];
      };
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) pos.push(...P(a, b), ...P(a + 1, b), ...P(a + 1, b + 1), ...P(a, b), ...P(a + 1, b + 1), ...P(a, b + 1));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    };
    addMorph([morph(web)], M.vault, scene, t, i > 2);
    // diagonal ribs, which withdraw into the capitals
    const ribs = [];
    for (const e of [-1, 1]) for (const half of [0, 1]) ribs.push(morph((f) => tube(range(25, (j) => {
      const u = j / 24 * 0.5 * (1 - 0.94 * f);
      const w = half ? 1 - u : u;
      const x = e * lerp(-HW, HW, w), dz = lerp(BAY / 2, -BAY / 2, w);
      return [x, FLOOR + 4.6 + archY(HW, 0, 0.75, x) - 0.0 + lerp(0, 0.1, f), zc + dz];
    }), lerp(0.11, 0.02, f), 8)));
    addMorph(ribs, M.trim, scene, t, i > 2);
    // boss at the crown
    const boss = lathe([[-0.16, 0.3], [-0.05, 1], [0.1, 0.8]], (a) => [0.22 * Math.cos(a), 0.22 * Math.sin(a)], 16);
    boss.translate(0, FLOOR + 4.6 + aRise, zc);
    addMorph([vanish(boss, () => [0, FLOOR + 4.6 + aRise, zc])], M.trim, scene, t, i > 2);
  }

  // the vault's thrust: a stepped buttress outside every bay line; they become thin brise-soleil fins
  for (let j = 1; j < NB; j++) {
    const z = Z0 - BAY * j, t = (p) => bayT(p, j - 0.5);
    const list = [];
    for (const side of [-1, 1]) for (const [y0, y1, d, d1] of [[0, 3.6, 2.1, 0.55], [3.6, 7.2, 1.45, 0.55], [7.2, 10.2, 0.85, 0.55]]) {
      list.push(morph((f) => {
        const dd = lerp(d, d1, f), h = lerp(0.36, 0.06, f), top = y1 + lerp(0.45, 0, f), x0 = side * 4.35, x1 = side * (4.35 + dd);
        const g = solid([[x0, y0], [x0, top + lerp(0.35, 0, f)]], [[x1, y0], [x1, top - lerp(0.35, 0, f)]], z - h, z + h);
        return g;
      }));
    }
    addMorph(list, M.stone, scene, t, j > 3);
    const caps = [];
    for (const side of [-1, 1]) {
      const c = new THREE.ConeGeometry(0.3, 1.5, 4).toNonIndexed(); c.rotateY(Math.PI / 4); c.translate(side * 4.75, 11.4, z); caps.push(c, box(0.42, 1.0, 0.42, side * 4.75, 10.2, z));
    }
    addMorph([vanish(merged(caps), (x, y) => [x > 0 ? 4.75 : -4.75, 7.4, z])], M.stone, scene, t, j > 3);
  }

  // transverse arches and piers on the bay lines
  const cluster = (a) => {
    // central drum with four attached shafts
    const dx = Math.cos(a), dz = Math.sin(a);
    let r = 0.2;
    for (let k = 0; k < 8; k++) {
      const q = k * Math.PI / 4, c = k % 2 ? 0.23 : 0.29, rr = k % 2 ? 0.065 : 0.1;
      const along = c * (dx * Math.cos(q) + dz * Math.sin(q)), perp = c * (dz * Math.cos(q) - dx * Math.sin(q));
      if (along > 0 && Math.abs(perp) < rr) r = Math.max(r, along + Math.sqrt(rr * rr - perp * perp));
    }
    return [dx * r, dz * r];
  };
  const square = (a) => { const dx = Math.cos(a), dz = Math.sin(a), r = 0.17 / Math.max(Math.abs(dx), Math.abs(dz)); return [dx * r, dz * r]; };
  for (let j = 0; j <= NB; j++) {
    const z = Z0 - BAY * j;
    const t = (p) => bayT(p, Math.max(0, j - 0.5));
    const piers = [], arch = [];
    for (const side of [-1, 1]) {
      if (j === NB) break;
      piers.push(morph((f) => {
        const s = FLOOR + 4.6, top = lerp(s, FLOOR + 5.25, f), k = 1 - f;
        const rings = [[FLOOR, 1 + 0.6 * k], [FLOOR + 0.3, 1 + 0.6 * k], [FLOOR + 0.34, 1 + 0.42 * k], [FLOOR + 0.55, 1 + 0.35 * k], [FLOOR + 0.66, 1],
          [top - 0.5, 1], [top - 0.46, 1 + 0.16 * k], [top - 0.4, 1], [top - 0.3, 1 + 0.12 * k], [top - 0.08, 1 + 0.5 * k], [top - 0.04, 1 + 0.62 * k], [top + 0.06 * k, 1 + 0.62 * k]];
        const g = lathe(rings, (a) => { const c = cluster(a), q = square(a); return [lerp(c[0], q[0], f), lerp(c[1], q[1], f)]; }, 48);
        g.translate(side * 3.72, 0, z);
        return g;
      }));
    }
    // arch across the nave: voussoirs -> one flat beam
    if (j < NB) {
      const n = 23;
      for (let v = 0; v < n; v++) arch.push(morph((f) => {
        const g = lerp(0.0016, 0, f), a = v / n + g, b = (v + 1) / n - g;
        const P = (u, out) => { const q = archPoint(HW, FLOOR + 4.6, 0.75, u, out); return [lerp(q[0], lerp(-3.95, 3.95, u), f), lerp(q[1], FLOOR + 5.25 + out, f)]; };
        return solid(range(5, (k) => P(lerp(a, b, k / 4), 0)), range(5, (k) => P(lerp(a, b, k / 4), 0.5)), z - 0.24, z + 0.24);
      }));
      for (const [off, zz, r] of [[0.02, 0.22, 0.085], [0.02, -0.22, 0.085], [0.34, 0.26, 0.05], [0.34, -0.26, 0.05]]) {
        arch.push(morph((f) => tube(range(49, (k) => {
          const u = k / 48, q = archPoint(HW, FLOOR + 4.6, 0.75, u, off);
          return [lerp(q[0], lerp(-3.9, 3.9, u), f), lerp(q[1], FLOOR + 5.25 + off, f), z + zz * lerp(1, 0.9, f)];
        }), lerp(r, 0.006, f), 8)));
      }
      addMorph(arch, M.trim, scene, t, j > 3);
      addMorph(piers, M.steel, scene, t, j > 3);
    }
  }

  // ---------------------------------------------------------------- the east end becomes the gateway
  const gateT = (p) => smooth((p - 0.5) / 0.13);
  const GY = FLOOR + 5.25; // underside of the long slab
  const GZ = Z0 - BAY * NB; // -43.8
  const Gs = 3.6;
  const gatePt = (f, u, outer) => {
    if (!outer) { const q = archPoint(Gs, FLOOR + 3.6, 0.76, u); return [lerp(q[0], lerp(-9, 16.5, u), f), lerp(q[1], GY, f)]; }
    const x = u <= 0.2 ? -4.1 : u >= 0.8 ? 4.1 : lerp(-4.1, 4.1, (u - 0.2) / 0.6);
    const y = u <= 0.2 ? lerp(FLOOR + 3.6, 11.2, u * 5) : u >= 0.8 ? lerp(11.2, FLOOR + 3.6, (u - 0.8) * 5) : 11.2;
    return [lerp(x, lerp(-9, 16.5, u), f), lerp(y, GY + 2.5, f)];
  };
  const slab = morph((f) => solid(range(41, (i) => gatePt(f, i / 40, false)), range(41, (i) => gatePt(f, i / 40, true)), GZ - lerp(0.6, 6.4, f), GZ));
  addMorph([slab], M.stone, scene, gateT, true);
  const jambs = [];
  for (const e of [-1, 1]) jambs.push(morph((f) => box(lerp(0.5, 0.01, f), lerp(3.6, 0.01, f), lerp(0.6, 0.01, f), e * lerp(3.85, 3.8, f), FLOOR + lerp(1.8, 5.25, f), GZ - 0.3)));
  addMorph(jambs, M.stone, scene, gateT, true);
  const rolls = [];
  for (const off of [0.0, 0.32, 0.64]) rolls.push(morph((f) => tube(range(49, (k) => {
    const u = k / 48, q = archPoint(Gs, FLOOR + 3.6, 0.76, u, off);
    return [lerp(q[0], lerp(-4, 4, u), f), lerp(q[1], GY + 0.02, f), GZ + 0.04 - off * 0.02];
  }), lerp(0.09, 0.004, f), 8)));
  addMorph(rolls, M.trim, scene, gateT, true);
  // the great east window: wheel tracery that folds away into the beam
  const rose = [];
  const wheel = (rad, a0, a1, n) => morph((f) => tube(range(n, (i) => {
    const a = lerp(a0, a1, i / (n - 1));
    return [Math.cos(a) * rad, lerp(FLOOR + 5.3 + Math.sin(a) * rad, GY + 0.3, f), GZ - 0.3];
  }), lerp(0.07, 0.003, f), 8));
  rose.push(wheel(1.7, 0, Math.PI * 2, 49), wheel(0.55, 0, Math.PI * 2, 25));
  for (let i = 0; i < 12; i++) rose.push(morph((f) => tube(range(2, (j) => {
    const a = i / 12 * Math.PI * 2, r = j ? 1.7 : 0.55;
    return [Math.cos(a) * r, lerp(FLOOR + 5.3 + Math.sin(a) * r, GY + 0.3, f), GZ - 0.3];
  }), lerp(0.05, 0.003, f), 8)));
  addMorph(rose, M.trim, scene, gateT, true);

  // glass in the wheel, gone by the time the tracery folds into the beam
  const petals = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.RingGeometry(0.57, 1.68, 5, 1, i / 12 * Math.PI * 2, Math.PI / 6).toNonIndexed(), col = new THREE.Color(COLS[[0, 1, 0, 2][i % 4]]);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [col.r, col.g, col.b]).flat(), 3));
    g.deleteAttribute('uv'); petals.push(g);
  }
  const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.2, side: THREE.DoubleSide });
  wheelMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); };
  wheelMat.customProgramCacheKey = () => 'walk-wheel';
  const wheelGlass = new THREE.Mesh(mergeAll(petals), wheelMat); wheelGlass.position.set(0, FLOOR + 5.3, GZ - 0.34); scene.add(wheelGlass);
  anim.push((p) => {
    const f = gateT(p);
    wheelGlass.visible = f < 0.98;
    wheelGlass.scale.set(1 - f, Math.max(0.001, 1 - f * 1.3), 1);
    wheelGlass.position.y = lerp(FLOOR + 5.3, GY + 0.3, f);
  });

  const gate = new THREE.Group(); scene.add(gate);
  // dark overhanging roof, stretching with the slab
  const roof = mesh([box(1, 0.34, 1)], M.roof, gate);
  anim.push((p) => {
    const f = gateT(p);
    roof.visible = f > 0.05;
    roof.scale.set(lerp(8.2, 27.3, f), lerp(0.1, 1, f), lerp(0.6, 8, f));
    roof.position.set(lerp(0, 3.75, f), lerp(11.3, GY + 2.67, f), GZ - lerp(0.3, 3.2, f));
  });
  // black piers multiply out of the jambs
  const pierGeo = merged([box(0.5, GY, 0.5, 0, GY / 2, 0), box(0.62, 0.1, 0.62, 0, 0.05, 0)]);
  const PX = [-3.9, 3.9, -7.6, 8, 11.6, 15.2], piers = new THREE.InstancedMesh(pierGeo, M.black, 12), pm = new THREE.Object3D();
  piers.castShadow = piers.receiveShadow = true; piers.frustumCulled = false; gate.add(piers);
  anim.push((p) => {
    let k = 0;
    for (const x of PX) for (const z of [GZ - 0.7, GZ - 5.6]) {
      const f = smooth((p - 0.53 - Math.abs(x) * 0.002) / 0.08), w = Math.max(0.001, Math.min(1, f * 5));
      pm.position.set(lerp(Math.sign(x) * 3.9, x, f), 0, z); pm.scale.set(w, f > 0.001 ? 1 : 0.001, w); pm.updateMatrix();
      piers.setMatrixAt(k++, pm.matrix);
    }
    piers.instanceMatrix.needsUpdate = true;
  });
  // sign lettering with circle, triangle and square, spaced as on sheet m16
  const groups = ['B', 'ooo', 'tAt', 'sUs', 'sH', 'tAt', 'sUs', 'ooS'];
  const FONT = '500 148px Jost, "Century Gothic", sans-serif', CAP = 106, PAD = 14, TH = CAP + PAD * 2;
  const mg = document.createElement('canvas').getContext('2d'); mg.font = FONT;
  const widthOf = (c) => (c === 'o' || c === 't' || c === 's' ? CAP * 0.78 : (mg.measureText(c) || {}).width || 100);
  const GAP = 16, SPACE = 62;
  const TW = Math.ceil(groups.reduce((a, g) => a + [...g].reduce((b, c) => b + widthOf(c) + GAP, -GAP) + SPACE, -SPACE) + PAD * 2);
  const sign = textTexture(TW, TH, (g) => {
    g.clearRect(0, 0, TW, TH);
    g.font = FONT; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    let x = PAD;
    const base = PAD + CAP, m = CAP * 0.78;
    for (const gr of groups) {
      for (const c of gr) {
        const w = widthOf(c);
        g.beginPath();
        if (c === 'o') { g.fillStyle = '#1d3d9e'; g.arc(x + w / 2, base - m / 2, m / 2, 0, 7); g.fill(); }
        else if (c === 't') { g.fillStyle = '#dca21a'; g.moveTo(x, base); g.lineTo(x + w / 2, base - m); g.lineTo(x + w, base); g.fill(); }
        else if (c === 's') { g.fillStyle = '#c22a1c'; g.fillRect(x, base - m, m, m); }
        else { g.fillStyle = '#141414'; g.fillText(c, x, base); }
        x += w + GAP;
      }
      x += SPACE - GAP;
    }
  });
  const signMat = new THREE.MeshStandardMaterial({ map: sign, transparent: true, roughness: 0.6, envMapIntensity: 0.3 });
  const castMat = new THREE.MeshBasicMaterial({ map: sign, color: 0x000000, transparent: true, depthWrite: false });
  // Only the campus face can be seen (the nave ceiling hides the other), so the word is there alone,
  // centred on the wall (x -9..16.5, 2.5 m high) with 2.75 m clear at each end
  {
    const w = 20, z = GZ - 6.4, geo = new THREE.PlaneGeometry(w, w * TH / TW);
    const s = new THREE.Mesh(geo, signMat), sh = new THREE.Mesh(geo, castMat);
    s.position.set(3.75, GY + 1.25, z - 0.06); sh.position.set(3.71, GY + 1.18, z - 0.012);
    s.rotation.y = sh.rotation.y = Math.PI; sh.renderOrder = 1; s.renderOrder = 2;
    gate.add(sh, s);
    anim.push((p) => { s.visible = sh.visible = gateT(p) > 0.9 && p > 0.585; const o = smooth((p - 0.585) / 0.04); signMat.opacity = o; castMat.opacity = 0.45 * o; });
  }
  // plinth for the fin screen
  const plinth = mesh([box(11.4, 1.7, 0.8, 10.4, 0.85, GZ - 6.3), box(11.6, 0.14, 0.95, 10.4, 1.75, GZ - 6.3)], M.grey, gate);
  anim.push((p) => { const f = smooth((p - 0.6) / 0.1); plinth.visible = f > 0; plinth.position.y = -1.9 * (1 - f); });
  const rail = mesh([box(11.4, 0.14, 0.16, 10.4, 5.62, GZ - 6.45)], M.black, gate);
  anim.push((p) => { rail.visible = p > 0.72; });

  // ---------------------------------------------------------------- coloured light thrown on the floor
  const lightGroup = new THREE.Group(); scene.add(lightGroup);
  const project = (v) => { const t = (v[1] - FLOOR - 0.012) / SUN.y; return [v[0] - SUN.x * t, FLOOR + 0.012, v[2] - SUN.z * t]; };
  const soft = textTexture(128, 512, (g) => {
    g.filter = 'blur(14px)'; g.fillStyle = '#fff'; g.fillRect(24, 30, 80, 452);
    g.filter = 'none'; g.globalCompositeOperation = 'destination-out'; g.lineWidth = 4;
    for (let y = -128; y < 640; y += 46) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y + 128); g.moveTo(128, y); g.lineTo(0, y + 128); g.globalAlpha = 0.4; g.stroke(); }
  });
  const lit = panes.filter((q) => q.side < 0), poolPos = [], poolUv = [], poolCol = new Float32Array(lit.length * 18);
  lit.forEach((pane, k) => {
    const { c, zc } = pane;
    const x0 = -WIN.s + c * 0.52, x1 = x0 + 0.52;
    const P = (x, y) => [-3.95 - 0.25, y, zc - x];
    const q = [P(x0, WIN.sill), P(x1, WIN.sill), P(x1, archY(WIN.s, WIN.spring, WIN.k, x1 - 0.1)), P(x0, archY(WIN.s, WIN.spring, WIN.k, x0 + 0.1))];
    const f = q.map(project);
    poolPos.push(...[0, 1, 2, 0, 2, 3].flatMap((j) => f[j]));
    poolUv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    pane.pool = k;
  });
  const poolGeo = new THREE.BufferGeometry();
  poolGeo.setAttribute('position', new THREE.Float32BufferAttribute(poolPos, 3));
  poolGeo.setAttribute('uv', new THREE.Float32BufferAttribute(poolUv, 2));
  poolGeo.setAttribute('color', new THREE.BufferAttribute(poolCol, 3));
  const pools = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ map: soft, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -5 }));
  pools.renderOrder = 4; pools.frustumCulled = false; lightGroup.add(pools);
  const lightMesh = (c) => {
    const x0 = -WIN.s + c * WIN.s / 2, x1 = x0 + WIN.s / 2, cx = (x0 + x1) / 2;
    const gy = (x) => Math.max(WIN.spring, archY(WIN.s, WIN.spring, WIN.k, x));
    const build = (f) => {
      const n = 6;
      const A = range(n + 1, (j) => [lerp(lerp(x0, x1, j / n) - cx, (j / n - 0.5) * 0.17, f), lerp(WIN.sill, -1.85, f)]);
      const B = range(n + 1, (j) => [A[j][0], lerp(gy(lerp(x0 + 0.01, x1 - 0.01, j / n)), 1.85, f)]);
      return solid(A, B, -0.015 - 0.04 * f, 0.015 + 0.04 * f);
    };
    const g0 = build(0), g1 = build(1);
    // uv from the Gothic state for the leading
    const pa = g0.attributes.position, uv = [];
    for (let v = 0; v < pa.count; v++) uv.push((pa.getX(v) / 0.17) * 0.32 + 0.5, (pa.getY(v) - WIN.sill) / 4);
    const g = morphPair(g0, g1);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const mine = panes.filter((q) => q.c === c);
    const uF = new THREE.InstancedBufferAttribute(new Float32Array(mine.length), 1);
    g.setAttribute('aF', uF);
    const mat = new THREE.MeshStandardMaterial({ map: glassTex, emissive: 0xffffff, emissiveMap: glassTex, emissiveIntensity: 0.85, roughness: 0.22, metalness: 0 });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = 'attribute float aF; varying float vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aF;');
      s.fragmentShader = 'varying float vF;\n' + s.fragmentShader
        .replace('#include <map_fragment>', 'diffuseColor.rgb*=mix(texture2D(map,vMapUv).rgb,vec3(1.),vF);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor.rgb*mix(texture2D(emissiveMap,vEmissiveMapUv).rgb,vec3(.09),vF);');
    };
    mat.customProgramCacheKey = () => 'walk-pane';
    const im = new THREE.InstancedMesh(g, mat, mine.length), probe = new THREE.Mesh(g);
    mine.forEach((q, k) => { q.im = im; q.k = k; q.uF = uF; im.setColorAt(k, q.col); probe.morphTargetInfluences[0] = 0; im.setMorphAt(k, probe); });
    im.frustumCulled = false; im.userData.probe = probe; scene.add(im);
    return im;
  };
  const lights = [0, 1, 2, 3].map(lightMesh);

  // ---------------------------------------------------------------- glass: window -> fin -> gateway screen
  const order = panes.map((q, k) => k).sort((a, b) => panes[a].zc - panes[b].zc); // farthest first
  order.forEach((k, rank) => { panes[k].rank = rank; });
  const V = () => new THREE.Vector3();
  for (const q of panes) {
    const { side, c, cx, zc } = q;
    // local x runs toward world +z on the right wall, -z on the left
    q.win = V().set(side * 4.2, 0, zc + side * cx);
    q.winR = -side * Math.PI / 2;
    const slot = side < 0 ? 3 - c : c;
    q.hang = V().set(side * 3.3, FLOOR + 3.0, zc + (slot - 1.5) * 0.86);
    const col = q.rank; // 0..71 across the screen
    q.end = V().set(4.85 + (71 - col) * 0.157, 3.66, GZ - 6.55);
  }
  const tmp = V(), o = new THREE.Object3D();
  anim.push((p) => {
    for (const q of panes) {
      const s = smooth((p - START - q.i * STAGGER - 0.015 - q.c * 0.004) / 0.085); // out of the window
      const g = clamp01((p - 0.555 - q.rank * 0.00095) / 0.1); // travel, strictly in turn
      // the light lifts from the window frame first, then turns edge-on as a fin
      tmp.copy(q.win);
      tmp.x = lerp(tmp.x, q.hang.x, smooth(s * 1.6));
      tmp.y = lerp(0, q.hang.y, s);
      tmp.z = lerp(tmp.z, q.hang.z, smooth(s * 1.6 - 0.6));
      let ry = lerp(q.winR, q.winR + q.side * 1.22, smooth(s * 1.4 - 0.4));
      if (g > 0) {
        const t = smooth(g), u = 1 - t;
        const k1 = 3 * u * u * t, k2 = 3 * u * t * t, k0 = u * u * u, k3 = t * t * t;
        const p1x = q.side * 2.2, p1y = 5.7, p1z = q.hang.z - 9;
        const p2x = q.end.x * 0.55, p2y = 5.6, p2z = GZ - 2.6;
        tmp.set(k0 * q.hang.x + k1 * p1x + k2 * p2x + k3 * q.end.x, k0 * q.hang.y + k1 * p1y + k2 * p2y + k3 * q.end.y, k0 * q.hang.z + k1 * p1z + k2 * p2z + k3 * q.end.z);
        ry = lerp(ry, q.side > 0 ? 0.62 : 0.62 - Math.PI, smooth(g * 1.2)) + Math.sin(t * Math.PI) * 0.5;
      }
      o.position.copy(tmp); o.rotation.y = ry;
      o.scale.y = 1 - 0.55 * Math.sin(Math.PI * clamp01(g));
      o.updateMatrix(); q.im.setMatrixAt(q.k, o.matrix);
      const probe = q.im.userData.probe; probe.morphTargetInfluences[0] = s; q.im.setMorphAt(q.k, probe);
      q.uF.array[q.k] = s;
      if (q.pool !== undefined) { const a = 0.4 * (1 - s); for (let v = 0; v < 6; v++) poolCol.set([q.col.r * a, q.col.g * a, q.col.b * a], (q.pool * 6 + v) * 3); }
    }
    for (const im of lights) { im.instanceMatrix.needsUpdate = true; im.morphTexture.needsUpdate = true; im.geometry.attributes.aF.needsUpdate = true; im.castShadow = p > 0.66; }
    poolGeo.attributes.color.needsUpdate = true;
  });

  const batch = batchMorphs(morphs, scene);
  return {
    update(p) {
      batch.update(p);
      for (const f of anim) f(p);
      old.visible = p < 0.665;
      // from the forecourt the far bays cannot be seen through the porch
      // and once the walk has turned back to the gate, the porch end of the hall is behind it
      for (const m of batch.meshes) m.visible = m.userData.far ? p >= 0.15 : p < 0.86;
      // the wet forecourt cannot show the nave, so it is not drawn into the mirror from outside
      if (heavy) for (const m of batch.meshes) { const k = heavy.indexOf(m); const out = p < 0.2 || p > 0.86; if (out && k < 0) heavy.push(m); else if (!out && k >= 0) heavy.splice(k, 1); }
    },
  };
}
