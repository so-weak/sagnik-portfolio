// Contact: the St Paul's porch again, in red dusk, with a round vault door standing in its arch.
// Porch proportions follow the opening (src/walk/chapters/opening), at 1.3 times so the door fits.
// It begins in the ember dark that the face opened on; the dark clears from the door.
import * as THREE from 'three';
import { lerp, range, archPoint, archY, solid, tube, box, merged } from '../../preview/geo.js';
import { NOISE } from '../materials.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const K = 1.3;                  // porch scale
const ZP = -26;                 // porch front face
const FL = 0.75;                // porch floor, unscaled
const FLOOR = FL * K;
const CY = 3.32;                // centre of the door
const ZF = ZP + 0.65;           // front face of the door
const R = 2.2;                  // door radius
const PIVOT = 2.52;
const TAU = Math.PI * 2;

// the walk retimed to the short chapter: beat at .4 with the wheel turning, the door open by .95
const TIMES = [[0, 0.3], [0.12, 0.42], [0.4, 0.6], [0.55, 0.73], [0.62, 0.765], [0.95, 0.98], [1, 1]];
function retime(p) {
  let i = 0;
  while (i < TIMES.length - 2 && p > TIMES[i + 1][0]) i++;
  const [a, x] = TIMES[i], [b, y] = TIMES[i + 1];
  return x + (y - x) * Math.min(1, Math.max(0, (p - a) / (b - a)));
}

// ---------------------------------------------------------------- aged metal
// machining rings, fine scratches, patina in the low places, oil, and bright worn bevels
function metal(color, { rough = 0.42, patina = 0.5, turned = 1, env = 2.4, emissive = 0x000000 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.92, envMapIntensity: env, emissive });
  m.onBeforeCompile = (s) => {
    s.uniforms.tN = { value: NOISE };
    s.uniforms.uPat = { value: patina }; s.uniforms.uTurn = { value: turned };
    s.vertexShader = 'varying vec3 vO, vON;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vO = position; vON = normal;
      #ifdef USE_INSTANCING
        vO = (instanceMatrix*vec4(position,1.)).xyz; vON = mat3(instanceMatrix)*normal;
      #endif`);
    s.fragmentShader = `uniform sampler2D tN; uniform float uPat, uTurn; varying vec3 vO, vON;
      float gR, gM;
    ` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 on = abs(normalize(vON));
        vec2 uv = on.z > .6 ? vO.xy : (on.x > on.y ? vO.zy : vO.xz);
        vec4 a = texture2D(tN, uv*.23), b = texture2D(tN, uv*1.1+.37), c = texture2D(tN, uv*5.3);
        float rr = length(vO.xy)*230. + c.r*5.;
        float ring = sin(rr) * clamp(1.-fwidth(rr)*.45, 0., 1.) * uTurn * on.z;
        float pat = smoothstep(.5,.72, a.g*.65 + b.r*.45 - .05) * uPat;
        float oil = smoothstep(.58,.74, a.b*.6 + b.g*.4);
        float scratch = smoothstep(.72,.9, texture2D(tN, vec2(uv.x*9.+uv.y*2., uv.y*.7)).a);
        float wear = smoothstep(.12,.45,on.z)*(1.-smoothstep(.8,.97,on.z));
        diffuseColor.rgb *= .78 + b.b*.44 + ring*.05;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035,.062,.048)*(.7+c.g*.9), pat*.85);
        diffuseColor.rgb *= 1. - oil*.45;
        diffuseColor.rgb += (wear*.09 + scratch*.035) * vec3(1.,.72,.45) * (1.-pat);
        gR = ring*.11 + (b.a-.5)*.3 + pat*.36 - oil*.2 - wear*.12 - scratch*.08;
        gM = 1. - pat*.7;
      `)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + gR, .1, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness*gM;');
  };
  m.customProgramCacheKey = () => 'vault-metal';
  return m;
}

// extruded shape with a bevel; z runs from z0 to z0 + depth including the bevel
function slab(shape, z0, depth, bevel = 0.015, segs = 2, curve = 64) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: segs, curveSegments: curve });
  g.translate(0, 0, z0 + bevel);
  return g;
}
const circle = (r, x = 0, y = 0) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); return p; };
function annulus(ro, ri) {
  const s = new THREE.Shape(); s.absarc(0, 0, ro, 0, TAU, false);
  if (ri) s.holes.push(circle(ri));
  return s;
}
function gearGeo(z, mod, depth) {
  const r = z * mod / 2, s = new THREE.Shape(), w = Math.PI / z * 0.47;
  for (let k = 0; k < z; k++) {
    const a = k * TAU / z;
    const pts = [[r - 1.2 * mod, a - w * 1.45], [r - 0.2 * mod, a - w * 1.08], [r + 0.9 * mod, a - w * 0.55], [r + 0.9 * mod, a + w * 0.55], [r - 0.2 * mod, a + w * 1.08], [r - 1.2 * mod, a + w * 1.45]];
    pts.forEach(([rr, t], i) => (k || i ? s.lineTo(rr * Math.cos(t), rr * Math.sin(t)) : s.moveTo(rr * Math.cos(t), rr * Math.sin(t))));
  }
  const holes = r > 0.4 ? 5 : r > 0.3 ? 4 : 0;
  for (let h = 0; h < holes; h++) {
    const h0 = h * TAU / holes + 0.17, h1 = (h + 1) * TAU / holes - 0.17, ro = r - 2.6 * mod, ri = r * 0.3, p = new THREE.Path();
    p.absarc(0, 0, ro, h0, h1, false); p.absarc(0, 0, ri, h1 - 0.12, h0 + 0.12, true); p.closePath();
    s.holes.push(p);
  }
  return slab(s, 0, depth, 0.008, 1, 10);
}
const cyl = (r, h, x, y, z, seg = 20, r2 = r) => { const g = new THREE.CylinderGeometry(r, r2, h, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z); return g; };
// a rod between two points
function rod(a, b, r0, r1 = r0, seg = 12) {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, l, seg);
  g.translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(A.x, A.y, A.z);
  return g;
}
const join = (list) => merged(list);
const meshOf = (list, mat, parent, shadow = true) => {
  const g = Array.isArray(list) ? join(list) : list;
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m;
};

// ---------------------------------------------------------------- the porch and the front behind it
export function porch(group, M) {
  const O = [], T = [], D = [], V = [];
  function archedWall(list, { half, s, spring, k, base, z0, z1, topFn }) {
    const n = 40, inner = [], outer = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      inner.push(archPoint(s, spring, k, u));
      let q;
      if (u <= 0.25) q = [-half, lerp(spring, topFn(-half), u * 4)];
      else if (u >= 0.75) q = [half, lerp(topFn(half), spring, (u - 0.75) * 4)];
      else { const x = lerp(-half, half, (u - 0.25) * 2); q = [x, topFn(x)]; }
      outer.push(q);
    }
    list.push(solid(inner, outer, z0, z1));
    for (const e of [-1, 1]) list.push(box(half - s, spring - base, z1 - z0, e * (s + half) / 2, (spring + base) / 2, (z0 + z1) / 2));
  }
  function archOrder(list, s, spring, k, t, z0, z1, n, base) {
    for (let i = 0; i < n; i++) {
      const g = 0.01 / (s * 2.4), a = i / n + g, b = (i + 1) / n - g;
      const A = range(5, (j) => archPoint(s, spring, k, lerp(a, b, j / 4)));
      const B = range(5, (j) => archPoint(s, spring, k, lerp(a, b, j / 4), t));
      list.push(solid(A, B, z0, z1 + (i % 2) * 0.012));
    }
    list.push(tube(range(49, (i) => [...archPoint(s, spring, k, i / 48), z1 - 0.04]), 0.075, 10));
    for (const e of [-1, 1]) {
      list.push(tube([[e * s, base, z1 - 0.04], [e * s, spring, z1 - 0.04]], 0.09, 12));
      list.push(box(t + 0.1, 0.16, z1 - z0 + 0.14, e * (s + t / 2), spring - 0.08, (z0 + z1) / 2));
      list.push(box(t + 0.1, 0.34, z1 - z0 + 0.14, e * (s + t / 2), base + 0.17, (z0 + z1) / 2));
      list.push(box(t, spring - base, z1 - z0, e * (s + t / 2), (spring + base) / 2, (z0 + z1) / 2));
    }
  }
  function buttress(x, z, w, stages, rot = 0) {
    const out = [];
    let y = 0;
    for (const [h, d, next] of stages) {
      const g = solid([[0, y], [0, y + h], [0, y + h + (d - next) * 1.25]], [[d, y], [d, y + h], [next, y + h + (d - next) * 1.25]], -w / 2, w / 2);
      g.rotateY(-Math.PI / 2); out.push(g);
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
  function lancet(x, y, z, w, h, { louvre = false } = {}) {
    const s = w / 2, k = 0.9, spring = y + h - archY(s, 0, k, 0);
    const A = range(21, (i) => archPoint(s, spring, k, i / 20));
    V.push(solid(A.map((q) => [q[0] + x, q[1]]), A.map((q) => [q[0] + x, spring]), z - 0.05, z + 0.02));
    V.push(box(w, spring - y, 0.07, x, (spring + y) / 2, z - 0.015));
    const roll = (pts, r) => T.push(tube(pts, r, 8));
    roll(A.map((q) => [q[0] + x, q[1], z + 0.1]), 0.09);
    for (const e of [-1, 1]) roll([[x + e * s, y, z + 0.1], [x + e * s, spring, z + 0.1]], 0.09);
    roll(range(25, (i) => { const q = archPoint(s + 0.17, spring, k, i / 24); return [q[0] + x, q[1], z + 0.14]; }), 0.07);
    T.push(box(w + 0.4, 0.16, 0.3, x, y - 0.06, z + 0.1));
    roll([[x, y, z + 0.07], [x, spring + 0.1, z + 0.07]], 0.055);
    for (const e of [-1, 1]) roll(range(13, (i) => { const q = archPoint(s / 2, spring, 0.85, i / 12); return [q[0] + x + e * s / 2, q[1], z + 0.07]; }), 0.05);
    roll(range(21, (i) => { const a = i / 20 * TAU; return [x + Math.cos(a) * s * 0.33, spring + archY(s, 0, k, 0) * 0.64 + Math.sin(a) * s * 0.33, z + 0.07]; }), 0.045);
    if (louvre) for (let yy = y + 0.15; yy < spring; yy += 0.26) { const g = box(w - 0.1, 0.05, 0.2); g.rotateX(0.6); g.translate(x, yy, z + 0.05); D.push(g); }
    else for (let yy = y + 0.5; yy < spring; yy += 0.55) D.push(box(w, 0.035, 0.05, x, yy, z + 0.04));
  }

  const P = { s: 1.85, spring: 3.25, k: 0.78 };
  const apex = archY(P.s + 0.7, P.spring, P.k, 0);
  archedWall(O, { half: 3.45, s: P.s + 0.64, spring: P.spring, k: P.k, base: 0, z0: -0.75, z1: 0, topFn: (x) => Math.max(6.35, 8.9 - Math.abs(x) * 1.28) });
  archOrder(T, P.s + 0.42, P.spring, P.k, 0.24, -0.3, 0.02, 17, FL);
  archOrder(T, P.s + 0.2, P.spring, P.k, 0.24, -0.52, -0.22, 17, FL);
  archOrder(T, P.s, P.spring, P.k, 0.22, -0.74, -0.46, 17, FL);
  T.push(tube(range(41, (i) => [...archPoint(P.s + 0.68, P.spring, P.k, i / 40), 0.07]), 0.09));
  for (const e of [-1, 1]) {
    T.push(solid([[e * 2.02, 6.32], [0, 8.9]], [[e * 2.02, 6.6], [0, 9.22]], -0.6, 0.16));
    for (let i = 1; i < 8; i++) T.push(box(0.13, 0.22, 0.13, e * 2.02 * (1 - i / 8), lerp(6.66, 9.2, i / 8), 0.02));
    parapet(e < 0 ? -3.5 : 2.05, e < 0 ? -2.05 : 3.5, 6.35, -0.2);
    O.push(box(0.75, 6.35, 1.6, e * 3.08, 3.17, -1.5));
    buttress(e * 3.2, -0.15, 0.62, [[2.0, 1.25, 0.9], [2.0, 0.9, 0.55], [1.5, 0.55, 0.2]]);
    buttress(e * 3.4, -1.2, 0.6, [[2.2, 1.0, 0.65], [2.2, 0.65, 0.3]], e * Math.PI / 2);
    pinnacle(e * 3.25, 6.4, -0.1, 0.36);
    parapet(-2.2, 0, 6.35, e * 3.2, 'z');
    O.push(box(0.6, 7.4, 3.8, e * 3.15, 3.7, -3.9));
    T.push(box(1.0, 0.16, 0.22, e * 2.95, 5.55, 0.08));
  }
  T.push(box(0.14, 0.95, 0.14, 0, 9.6, -0.2), box(0.6, 0.14, 0.14, 0, 9.75, -0.2));
  T.push(box(0.16, 0.8, 0.08, 0, apex + 0.95, 0.04), box(0.5, 0.16, 0.08, 0, apex + 1.05, 0.04));
  O.push(box(6.9, 0.3, 2.2, 0, 7.9, -1.9));

  // the west front behind
  archedWall(O, { half: 4.7, s: P.s + 0.3, spring: P.spring, k: P.k, base: 0, z0: -6.45, z1: -5.75, topFn: (x) => 12.6 - Math.abs(x) * 0.42 });
  for (const e of [-1, 1]) {
    T.push(solid([[0, 12.6], [e * 4.7, 10.62]], [[0, 12.95], [e * 4.7, 10.97]], -6.5, -5.6));
    buttress(e * 4.7, -5.85, 0.75, [[3.4, 1.4, 0.95], [3.4, 0.95, 0.5], [2.4, 0.5, 0.15]]);
    pinnacle(e * 4.75, 10.5, -5.9, 0.45);
  }
  pinnacle(0, 12.6, -6.0, 0.34);
  O.push(box(6, 0.3, 3.5, 0, 7.3, -4.0), box(5, 6.6, 0.4, 0, 3.3, -6.6));
  for (const e of [-1, 1]) lancet(e * 3.55, 6.6, -5.73, 0.95, 3.1);
  lancet(0, 9.75, -5.73, 1.35, 2.5);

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
    O.push(box(7, 3.0, 0.5, e * 7.6, 1.5, -2.6));
    parapet(e < 0 ? -11.1 : 4.1, e < 0 ? -4.1 : 11.1, 3.0, -2.55);
  }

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

  // gate piers and railings at the edge of the forecourt
  const iron = [];
  for (const e of [-1, 1]) {
    const x = e * 5.4, z = 12.6;
    O.push(box(0.72, 2.5, 0.72, x, 1.25, z));
    T.push(box(0.95, 0.4, 0.95, x, 0.2, z), box(0.9, 0.16, 0.9, x, 2.55, z), box(0.82, 0.1, 0.82, x, 1.9, z));
    pinnacle(x, 2.6, z, 0.26);
    O.push(box(9, 0.55, 0.45, x + e * 4.8, 0.27, z));
    T.push(box(9, 0.12, 0.6, x + e * 4.8, 0.6, z));
    for (let i = 0; i < 60; i++) { const bx = x + e * (0.45 + i * 0.15); iron.push(box(0.024, 0.86, 0.024, bx, 1.07, z)); }
    iron.push(box(9, 0.05, 0.05, x + e * 4.8, 1.4, z));
  }

  // the stone that closes the arch round the door
  const shape = new THREE.Shape();
  shape.moveTo(-P.s, FL - 0.1);
  for (let i = 0; i <= 40; i++) shape.lineTo(...archPoint(P.s, P.spring, P.k, i / 40));
  shape.lineTo(P.s, FL - 0.1);
  shape.holes.push(circle(2.3 / K, 0, CY / K));
  const tym = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false, curveSegments: 48 });
  tym.translate(0, 0, -0.52);
  T.push(tym);

  for (const [list, mat, cast] of [[O, M.stone, true], [T, M.trim, true], [D, M.dark, false], [V, M.voids, false], [iron, M.iron, true]]) {
    const g = join(list); g.scale(K, K, K); g.translate(0, 0, ZP);
    meshOf(g, mat, group, cast);
  }
}

// forecourt, steps and the landing before the door
function ground(group, M, kit) {
  const court = new THREE.PlaneGeometry(90, 60); court.rotateX(-Math.PI / 2); court.translate(0, -0.002, -30);
  meshOf(court, M.court, group, false).receiveShadow = true;
  const steps = [], runs = [], risers = [];
  const h = FLOOR / 5, front = ZP + 4.4, run = 0.42;
  for (let i = 0; i < 5; i++) {
    const z0 = front - i * run, top = h * (i + 1), z1 = i === 4 ? ZP - 1.2 : z0 - run;
    const w = 6.2 - i * 0.12;
    steps.push(box(w, top - 0.05, z0 - z1, 0, (top - 0.05) / 2, (z0 + z1) / 2));
    const s = new THREE.Shape();
    const d = z0 - z1 + 0.04;
    s.moveTo(-w / 2 - 0.04, -d / 2); s.lineTo(w / 2 + 0.04, -d / 2); s.lineTo(w / 2 + 0.04, d / 2); s.lineTo(-w / 2 - 0.04, d / 2);
    const tread = slab(s, -0.035, 0.07, 0.022, 2, 1);
    tread.rotateX(-Math.PI / 2); tread.translate(0, top - 0.033, (z0 + z1) / 2 + 0.02);
    steps.push(tread);
    runs.push([[0, top + 0.006, z0 + 0.04], [0, top + 0.006, i === 4 ? ZF - 0.25 : z1 + 0.04]]);
    risers.push(box(0.12, h, 0.008, 0, top - h / 2, z0 + 0.045));
  }
  meshOf(steps, M.paving, group);
  const red = kit.redLine([[0, 0.02, 0], [0, 0.02, front + 0.04]]);
  group.add(red);
  for (const r of runs) { const m = kit.redLine(r, { y: r[0][1] }); m.material = red.material; group.add(m); }
  meshOf(risers, red.material, group, false);
}

// ---------------------------------------------------------------- the door
function vault(group) {
  const bronze = metal(0x6e4a2c, { rough: 0.46, patina: 0.85 });
  const steel = metal(0x6d6f72, { rough: 0.36, patina: 0.25 });
  const darkSteel = metal(0x33302e, { rough: 0.5, patina: 0.45 });
  const brass = metal(0xa87a3a, { rough: 0.34, patina: 0.4 });
  const gearSteel = metal(0x8d877c, { rough: 0.3, patina: 0.2 });

  // frame ring, fixed in the arch
  meshOf([slab(annulus(2.55, 2.05), -0.4 - 0.65 + ZF, 0.65, 0.05, 3, 96)], darkSteel, group).position.y = CY;
  const trimRings = [new THREE.TorusGeometry(2.47, 0.045, 10, 128), new THREE.TorusGeometry(2.1, 0.028, 8, 128)];
  for (const g of trimRings) g.translate(0, CY, ZF - 0.39);
  const keep = [];
  for (let i = 0; i < 12; i++) {
    const a = (15 + 30 * i) * Math.PI / 180;
    if (Math.cos(a) > 0.6) continue;
    const s = new THREE.Shape();
    s.moveTo(2.29, -0.15); s.lineTo(2.56, -0.17); s.lineTo(2.56, 0.17); s.lineTo(2.29, 0.15);
    const g = slab(s, -0.4, 0.37, 0.025, 2, 1); g.rotateZ(a); g.translate(0, CY, ZF); keep.push(g);
  }
  const posts = [];
  for (const y of [-1.15, 1.15]) posts.push(box(0.34, 0.34, 0.6, PIVOT + 0.08, CY + y, ZF - 0.38), rod([PIVOT, CY + y - 0.26, ZF], [PIVOT, CY + y + 0.26, ZF], 0.11), box(0.46, 0.5, 0.1, PIVOT + 0.14, CY + y, ZF - 0.36));
  meshOf([...keep, ...posts], steel, group);
  meshOf(trimRings, brass, group);

  const hinge = new THREE.Group(); hinge.position.set(PIVOT, CY, ZF); group.add(hinge);
  const door = new THREE.Group(); door.position.set(-PIVOT, 0, 0); hinge.add(door);

  meshOf([slab(annulus(R), -0.4, 0.4, 0.045, 3, 96), slab(annulus(1.9, 1.75), -0.66, 0.28, 0.02, 2, 80)], bronze, door);
  const rim = [slab(annulus(2.17, 1.99), -0.02, 0.09, 0.025, 2, 96), slab(annulus(0.2), -0.02, 0.1, 0.02, 2, 32)];
  meshOf(rim, darkSteel, door);
  const rings = [new THREE.TorusGeometry(1.965, 0.022, 8, 128), new THREE.TorusGeometry(2.185, 0.016, 8, 128)];
  meshOf(rings, brass, door);
  // the inner face, seen as the door stands open: ribbed plate, cross girders, the bolt rail
  const behind = [1.55, 1.15, 0.72].map((r) => slab(annulus(r + 0.07, r - 0.07), -0.72, 0.07, 0.022, 2, 80).translate(0, 0, 0));
  for (let i = 0; i < 6; i++) { const g = box(3.1, 0.13, 0.06, 0, 0, -0.69); g.rotateZ(i * Math.PI / 6); if (i % 2 === 0) behind.push(g); }
  behind.push(cyl(0.36, 0.14, 0, 0, -0.72, 48));
  meshOf(behind, steel, door);
  const studs = [];
  for (const [r, n] of [[1.66, 40], [1.35, 24], [0.95, 18], [0.28, 8]]) for (let i = 0; i < n; i++) studs.push(new THREE.SphereGeometry(0.03, 8, 6).translate(Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r, r < 0.3 ? -0.8 : -0.665));
  meshOf(studs, brass, door);
  const throwRing = [new THREE.TorusGeometry(2.05, 0.035, 8, 128).translate(0, 0, -0.41)];
  for (let i = 0; i < 12; i++) { const g = box(0.34, 0.11, 0.05, 1.98, 0, -0.425); g.rotateZ((15 + 30 * i) * Math.PI / 180); throwRing.push(g); }
  meshOf(throwRing, gearSteel, door);
  // hinge straps
  const straps = [];
  for (const y of [-1.15, 1.15]) {
    const x0 = 1.25, s = new THREE.Shape();
    s.moveTo(x0, y - 0.09); s.lineTo(PIVOT - 0.02, y - 0.14); s.lineTo(PIVOT - 0.02, y + 0.14); s.lineTo(x0, y + 0.09); s.absarc(x0, y, 0.09, Math.PI / 2, Math.PI * 1.5, false);
    straps.push(slab(s, 0.165, 0.07, 0.018, 2, 8), rod([PIVOT, y - 0.22, 0], [PIVOT, y + 0.22, 0], 0.135), box(0.12, 0.26, 0.2, PIVOT - 0.06, y, 0.1), cyl(0.055, 0.2, x0 + 0.02, y, 0.14));
  }
  meshOf(straps, steel, door);

  // rivets
  const rivetGeo = new THREE.SphereGeometry(0.028, 10, 6, 0, TAU, 0, Math.PI / 2); rivetGeo.rotateX(Math.PI / 2);
  const rivets = new THREE.InstancedMesh(rivetGeo, brass, 72);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; rivets.setMatrixAt(i, m4.makeTranslation(Math.cos(a) * 2.08, Math.sin(a) * 2.08, 0.07)); }
  door.add(rivets);

  // twelve radial bolts in their guides
  const boltGeo = join([
    rod([-0.24, 0, 0], [0.2, 0, 0], 0.072, 0.072, 18), rod([0.2, 0, 0], [0.26, 0, 0], 0.072, 0.045, 18),
    rod([-0.3, 0, 0], [-0.24, 0, 0], 0.095, 0.095, 18), rod([-0.62, 0, 0], [-0.3, 0, 0], 0.028),
  ]);
  const bolts = new THREE.InstancedMesh(boltGeo, gearSteel, 12);
  bolts.castShadow = true; bolts.frustumCulled = false;
  door.add(bolts);
  const guides = [];
  for (let i = 0; i < 12; i++) {
    const a = (15 + 30 * i) * Math.PI / 180;
    for (const r of [1.99, 2.14]) {
      const g = [box(0.075, 0.24, 0.05, r, 0, 0.19), box(0.075, 0.05, 0.17, r, 0.1, 0.11), box(0.075, 0.05, 0.17, r, -0.1, 0.11)];
      for (const x of g) { x.rotateZ(a); guides.push(x); }
    }
  }
  meshOf(guides, darkSteel, door);

  // the train: every wheel has the same module, so teeth meet and ratios hold
  const MOD = 0.045;
  const specs = [
    { z: 20, x: 0, y: 0 },                        // on the hand wheel's arbor
    { z: 32, from: 0, dir: 225 }, { z: 18, from: 0, dir: 20 }, { z: 24, from: 0, dir: 125 },
    { z: 14, from: 2, dir: -55 }, { z: 22, from: 4, dir: -128 }, { z: 14, from: 3, dir: 60 },
  ];
  const axles = [], bridges = [], caps = [];
  const gears = specs.map((s, i) => {
    if (s.from !== undefined) {
      const par = specs[s.from], d = (par.z + s.z) * MOD / 2, a = s.dir * Math.PI / 180;
      s.x = par.x + Math.cos(a) * d; s.y = par.y + Math.sin(a) * d;
    }
    const m = meshOf(gearGeo(s.z, MOD, 0.09), i % 3 === 0 ? gearSteel : brass, door);
    m.position.set(s.x, s.y, 0.015);
    const r = s.z * MOD / 2;
    meshOf([slab(annulus(Math.max(0.09, r * 0.24), 0.045), 0.085, 0.045, 0.012, 2, 24)], i % 3 === 0 ? brass : gearSteel, m);
    // a shadowed seat under each wheel
    axles.push(cyl(0.05, 0.16, s.x, s.y, 0.08));
    caps.push(cyl(0.036, 0.04, s.x, s.y, 0.17, 6));
    return m;
  });
  for (const s of specs.slice(1)) {
    const g = rod([0, 0, 0], [s.x, s.y, 0], 0.035); g.scale(1, 1, 0.4); g.translate(0, 0, 0.008); bridges.push(g);
  }
  meshOf([...axles, ...bridges], darkSteel, door);
  meshOf(caps, gearSteel, door);
  const phase = (th, i) => {
    const s = specs[i], p = specs[s.from];
    const phi = Math.atan2(s.y - p.y, s.x - p.x);
    return phi + Math.PI + (phi - th[s.from]) * p.z / s.z + Math.PI / s.z;
  };

  // five-spoke hand wheel
  const wheel = new THREE.Group(); wheel.position.z = 0.34; door.add(wheel);
  const spokes = [new THREE.TorusGeometry(0.74, 0.062, 14, 80)];
  const knobs = [new THREE.TorusGeometry(0.74, 0.02, 8, 80).translate(0, 0, 0.058)];
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + i * TAU / 5, c = Math.cos(a), s = Math.sin(a);
    spokes.push(rod([c * 0.1, s * 0.1, 0.03], [c * 0.93, s * 0.93, 0], 0.062, 0.036, 16));
    knobs.push(new THREE.SphereGeometry(0.07, 16, 10).translate(c * 0.97, s * 0.97, 0));
  }
  meshOf(spokes, steel, wheel);
  meshOf([...knobs, cyl(0.2, 0.14, 0, 0, 0.03, 32, 0.22), cyl(0.11, 0.1, 0, 0, 0.14, 32, 0.15), new THREE.SphereGeometry(0.07, 20, 12).translate(0, 0, 0.19)], brass, wheel);
  meshOf([cyl(0.075, 0.34, 0, 0, -0.16)], gearSteel, wheel);

  const v = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), Z = new THREE.Vector3(0, 0, 1);
  const th = new Array(specs.length).fill(0);
  return (p) => {
    const turn = sm(0.4, 0.68, p) * 2.6;
    wheel.rotation.z = -turn;
    th[0] = -turn;
    for (let i = 1; i < specs.length; i++) th[i] = phase(th, i);
    for (let i = 0; i < specs.length; i++) gears[i].rotation.z = th[i];
    const draw = sm(0.5, 0.7, p) * 0.27;
    for (let i = 0; i < 12; i++) {
      const a = (15 + 30 * i) * Math.PI / 180, r = 2.17 - draw;
      v.set(Math.cos(a) * r, Math.sin(a) * r, 0.095);
      bolts.setMatrixAt(i, m4.compose(v, q.setFromAxisAngle(Z, a), one));
    }
    bolts.instanceMatrix.needsUpdate = true;
    hinge.rotation.y = sm(0.74, 0.98, p) * 1.62;
  };
}

// ---------------------------------------------------------------- what is inside
function canvasTex(n, draw) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  draw(c.getContext('2d'), n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const radial = (stops) => canvasTex(256, (g, n) => {
  const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  g.fillStyle = gr; g.fillRect(0, 0, n, n);
});

// Leonardo's solid-edged icosahedron for Pacioli: twenty open triangular frames of square section
function icosahedron(r) {
  const src = new THREE.IcosahedronGeometry(r, 0).toNonIndexed().attributes.position;
  const pos = [];
  const quad = (a, b, c, d) => pos.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...d.toArray());
  for (let f = 0; f < src.count; f += 3) {
    const V = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(src, f + k));
    const G = V[0].clone().add(V[1]).add(V[2]).divideScalar(3);
    const inner = V.map((v) => v.clone().lerp(G, 0.24));
    const V2 = V.map((v) => v.clone().multiplyScalar(0.875)), I2 = inner.map((v) => v.clone().multiplyScalar(0.875));
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      quad(V[i], V[j], inner[j], inner[i]);
      quad(V2[j], V2[i], I2[i], I2[j]);
      quad(inner[i], inner[j], I2[j], I2[i]);
      quad(V[j], V[i], V2[i], V2[j]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function chamber(group) {
  const zb = ZF - 1.05;
  const wall = new THREE.CylinderGeometry(2.07, 2.07, 2.6, 72, 1, true); wall.rotateX(Math.PI / 2); wall.translate(0, CY, zb - 1.3);
  const wm = metal(0x4a3320, { rough: 0.55, patina: 0.5, turned: 0, env: 0.8 }); wm.side = THREE.BackSide;
  meshOf(wall, wm, group, false);
  const ribs = [0.02, 0.9, 1.8].map((d, i) => new THREE.TorusGeometry(2.04 - i * 0.02, 0.07, 10, 96).translate(0, CY, zb - d));
  meshOf(ribs, metal(0x80582e, { rough: 0.4, patina: 0.4 }), group);
  const back = new THREE.CircleGeometry(2.07, 72); back.translate(0, CY, zb - 2.6);
  const backMat = new THREE.MeshBasicMaterial({ map: radial([[0, '#ffd9a0'], [0.28, '#c4702c'], [0.7, '#3a1408'], [1, '#120604']]), color: 0x555555 });
  group.add(new THREE.Mesh(back, backMat));
  // behind the frame ring the hole is closed by the door; this dark sleeve joins ring and chamber
  const gold = new THREE.MeshStandardMaterial({ color: 0xe2ac52, metalness: 1, roughness: 0.27, emissive: 0x5a3208, emissiveIntensity: 0.7, envMapIntensity: 3, side: THREE.DoubleSide, flatShading: true });
  const ico = new THREE.Mesh(icosahedron(0.92), gold);
  ico.castShadow = ico.receiveShadow = true;
  ico.position.set(0, CY, zb - 0.9);
  group.add(ico);
  const cord = meshOf([rod([0, CY + 0.88, zb - 0.9], [0, CY + 2.05, zb - 0.9], 0.006)], gold, group, false);
  cord.name = 'cord';
  return { ico, backMat };
}

// warm light leaking round the door, then spilling out of the opening
function glows(group) {
  const u = { uK: { value: 0 }, uT: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uK, uT; varying vec3 p;
      void main(){
        float r = length(p.xy), a = atan(p.y,p.x);
        float rays = .55 + .25*sin(a*9.+uT*.11) + .2*sin(a*23.-uT*.07);
        float edge = exp(-pow((r-2.21)*11.,2.));
        float spill = exp(-max(r-2.2,0.)*1.7)*step(2.2,r)*rays*.4;
        gl_FragColor = vec4(vec3(1.,.58,.24)*(edge*2.2+spill)*uK, 1.);
      }`,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.1, 4.2, 96, 1), mat);
  ring.position.set(0, CY, ZF - 0.36); ring.renderOrder = 5;
  group.add(ring);
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial([[0, 'rgba(255,200,130,.8)'], [0.35, 'rgba(255,140,60,.25)'], [1, 'rgba(255,100,40,0)']]), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  haze.position.set(0, CY, ZF - 0.2); haze.scale.set(6.4, 6.4, 1); haze.renderOrder = 6;
  group.add(haze);
  return { u, ring, haze };
}

// the ember dark of the last chapter, the same veil over the whole frame
function veil() {
  const u = { uK: { value: 0 }, uC: { value: new THREE.Color(0x3a1206) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'uniform float uK; uniform vec3 uC; varying vec2 v; void main(){ float g=exp(-dot(v,v)*2.2); gl_FragColor=vec4(uC*(1.+g*3.), uK); }',
  }));
  m.frustumCulled = false; m.renderOrder = 100;
  return { mesh: m, u };
}

export default {
  key: 'contact',
  async build(ctx) {
    const { kit, look, mats } = ctx;
    const group = new THREE.Group();
    const [stone, trim, paving, court] = await Promise.all([
      mats.get('limestone', { tint: 0xd6d3cc }), mats.get('limestone', { tint: 0xe6e4de }), mats.get('wetpaving', { tint: 0xe0d8cc }), mats.get('cobbles', { tint: 0x87827e }),
    ]);
    const M = {
      stone, trim, paving, court,
      dark: new THREE.MeshStandardMaterial({ color: 0x221a16, roughness: 0.9 }),
      voids: new THREE.MeshStandardMaterial({ color: 0x0a0605, roughness: 0.5, emissive: 0x8a2a0c, emissiveIntensity: 0.14 }),
      iron: new THREE.MeshStandardMaterial({ color: 0x14110f, roughness: 0.45, metalness: 0.7 }),
    };
    porch(group, M);
    ground(group, M, kit);
    const door = vault(group);
    const inside = chamber(group);
    const glow = glows(group);

    const inner = new THREE.PointLight(0xffb060, 0, 11, 1.6); inner.position.set(-0.8, CY + 0.9, ZF - 1.4); group.add(inner);
    const spill = new THREE.PointLight(0xff9a48, 0, 16, 1.7); spill.position.set(-1.0, CY + 0.6, ZF + 2.4); group.add(spill);
    // a low warm bounce from the wet forecourt, so the bronze reads before the door opens
    const bounce = new THREE.PointLight(0xffa070, 14, 12, 1.8); bounce.position.set(-3.6, 2.2, ZF + 3.6); group.add(bounce);

    // dust in the light from the vault
    const rand = kit.rand(31);
    const n = 500, dp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { dp[i * 3] = (rand() - 0.5) * 6; dp[i * 3 + 1] = 1 + rand() * 4.6; dp[i * 3 + 2] = ZF - 1.5 + rand() * 6; }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    const dustMat = new THREE.PointsMaterial({ map: radial([[0, '#fff'], [1, 'rgba(255,255,255,0)']]), color: 0xffc27a, size: 0.035, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const dust = new THREE.Points(dg, dustMat);
    group.add(dust);

    const dusk = {
      ...look.presets.ember, zenith: [0.1, 0.045, 0.15], horizon: [0.42, 0.09, 0.1], cloud: [0.75, 0.22, 0.16], cloudShade: [0.15, 0.07, 0.17],
      sunAz: -128, sunEl: 24, sunColor: [0.86, 0.66, 0.72], sunInt: 1.5, hemiSky: [0.36, 0.48, 0.82], hemiGround: [0.2, 0.13, 0.14], hemiInt: 1.5, envInt: 0.4,
      fogColor: [0.24, 0.09, 0.14], sky: 'dusk', photo: 0.9, skyTint: [0.5, 0.18, 0.28], fogDensity: 0.005, mist: 0.012, shaft: 0.25, glow: 0.4, exposure: 1.14, bloom: 0.22,
      shadowTint: [0.004, 0.006, 0.018], mono: [1.0, 0.98, 1.02], monoAmt: 0.04, contrast: 0.32,
    };
    // the wet cobbles give the vault back
    group.add(kit.reflectFloor({ x0: -13, x1: 13, z0: ZP + 4.45, z1: -2 }, { roughness: 0.1, strength: 1.4, y: 0.009 }));
    const end = veil();
    group.add(end.mesh);

    // camera: walks up and stops before the threshold, the door right of centre
    const path = kit.path([[0, 0.1, 2.1, -11.8], [0.4, -0.1, 2.3, -13.4], [0.75, -0.2, 2.4, -14.4], [1, -0.3, 2.45, -15.2]]);
    const size = new THREE.Vector2();
    const aim = (p, out, narrow) => {
      path(p, out.pos);
      out.fov = narrow ? 60 : 46;
      if (narrow) out.pos.z += 2;
      const w = 1;
      const dz = out.pos.z - ZF;
      let yaw = Math.atan2(out.pos.x, dz);
      ctx.renderer.getSize(size);
      const aspect = size.x / Math.max(1, size.y);
      if (!narrow) yaw += Math.atan(0.25 * Math.tan(out.fov * Math.PI / 360) * aspect);
      yaw *= w;
      const ty = lerp(out.pos.y, narrow ? 1.3 : 3.55, w);
      out.look.set(out.pos.x - Math.sin(yaw) * dz, ty, out.pos.z - Math.cos(yaw) * dz);
      return out;
    };

    return {
      group,
      cam: (p, out) => aim(p, out, false),
      camNarrow: (p, out) => aim(p, out, true),
      look: () => dusk,
      update(at, t) {
        const p = retime(at);
        end.u.uK.value = 1 - sm(0.0, 0.14, at);
        end.mesh.visible = at < 0.14;
        door(p);
        const leak = sm(0.55, 0.74, p), open = sm(0.76, 0.98, p);
        glow.u.uK.value = leak * (1 - open * 0.92) * (0.95 + 0.05 * Math.sin(t * 1.7));
        glow.u.uT.value = t;
        glow.ring.visible = glow.u.uK.value > 0.003;
        glow.haze.material.opacity = leak * 0.22 * (1 - open * 0.75);
        glow.haze.visible = leak > 0.003;
        inner.intensity = 6 + open * 16;
        spill.intensity = leak * 3 + open * 20;
        inside.backMat.color.setScalar(0.25 + open * 0.75);
        inside.ico.rotation.set(0.35 + Math.sin(t * 0.09) * 0.08, t * 0.16 + p * 2.2, 0.12);
        dustMat.opacity = 0.15 + leak * 0.55;
        dust.position.set(Math.sin(t * 0.07) * 0.3, Math.sin(t * 0.11) * 0.18, Math.cos(t * 0.05) * 0.25);
      },
      life: [
        { type: 'crows', chance: 0.3, p: [0.05, 0.9], from: [15, 34, -48], to: [-20, 22, -30], count: 7, every: [30, 60] },
      ],
      exit: { pos: [0, -15.2], heading: 0 },
    };
  },
};
