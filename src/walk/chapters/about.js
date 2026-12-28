// About: dark chequer steel fills the frame, cracks into heavy plates and parts on a night by still
// water. The head from his sketch "Broken" stands there half built and the plates complete it; the
// cathedral waits behind, lit. At the end the face opens down its middle, like two doors.
import * as THREE from 'three';
import { loadSet, NOISE } from '../materials.js';
import { porch } from './contact.js';
import twin from './twin.js';
import { STAGE } from './bridge-break.js';

const END = 0x3a1206;               // the ember dark the chapter ends in
const WY = -0.3;                    // still water
const S = 0.56;                     // face units -> metres
const FACE = new THREE.Vector3(2.9, 4.15, -23);
const YAW = -0.25;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// ---------------------------------------------------------------- the head: half of it, by hand
// Rows run from the middle line out to the edge of the face. x right, y up, z towards the viewer.
const ROWS = {
  top: [[0, 4.5, 0.3], [1.15, 4.35, 0.05], [2.1, 3.85, -0.6]],
  hair: [[0, 3.6, 1.65], [1.15, 3.55, 1.5], [2.15, 3.2, 0.8], [2.7, 2.8, -0.4]],
  fore: [[0, 2.25, 2.25], [1.05, 2.3, 2.18], [2.1, 2.1, 1.6], [2.85, 1.7, 0.1]],
  brow: [[0, 0.85, 2.3], [0.42, 1.0, 2.5], [1.25, 1.22, 2.46], [2.1, 1.0, 2.1], [2.7, 0.72, 1.15], [2.95, 0.55, -0.1]],
  crease: [[0, 0.4, 2.15], [0.36, 0.38, 1.92], [0.75, 0.55, 1.82], [1.25, 0.68, 1.94], [1.8, 0.52, 1.82], [2.3, 0.2, 1.6], [2.95, 0.05, 0.05]],
  lid: [[0, 0.02, 2.28], [0.38, -0.02, 1.88], [0.72, 0.16, 2.08], [1.25, 0.25, 2.32], [1.8, 0.14, 2.05], [2.28, -0.05, 1.65], [2.92, -0.2, 0.1]],
  lash: [[0, -0.3, 2.42], [0.36, -0.26, 2.0], [0.62, -0.14, 1.86], [1.25, -0.36, 2.14], [1.92, -0.1, 1.8], [2.3, -0.3, 1.66], [2.88, -0.45, 0.15]],
  under: [[0, -0.7, 2.62], [0.32, -0.68, 2.2], [0.68, -0.62, 1.92], [1.3, -0.78, 1.95], [1.9, -0.66, 1.9], [2.35, -0.72, 1.72], [2.83, -0.85, 0.2]],
  cheek: [[0, -1.2, 2.95], [0.26, -1.2, 2.55], [0.66, -1.25, 2.02], [1.45, -1.35, 2.14], [2.25, -1.3, 1.92], [2.7, -1.55, 0.35]],
  tip: [[0, -1.66, 3.4], [0.26, -1.68, 3.0], [0.55, -1.76, 2.42], [0.95, -1.95, 2.08], [1.65, -1.95, 1.95], [2.55, -2.2, 0.45]],
  nostril: [[0, -1.98, 2.66], [0.24, -1.92, 2.62], [0.55, -1.98, 2.18], [0.95, -2.2, 2.08], [1.6, -2.4, 1.85], [2.42, -2.6, 0.5]],
  lipTop: [[0, -2.42, 2.72], [0.24, -2.3, 2.82], [0.62, -2.5, 2.5], [1.08, -2.72, 2.02], [1.6, -2.9, 1.78], [2.22, -3.0, 0.55]],
  lipUp: [[0, -2.6, 2.92], [0.28, -2.56, 2.86], [0.65, -2.64, 2.55], [1.08, -2.72, 2.02]],
  mouth: [[0, -2.77, 2.62], [0.28, -2.73, 2.65], [0.65, -2.77, 2.42], [1.08, -2.72, 2.02]],
  lipLo: [[0, -3.02, 2.9], [0.3, -3.0, 2.82], [0.68, -2.94, 2.48], [1.08, -2.72, 2.02]],
  lipBot: [[0, -3.28, 2.48], [0.34, -3.24, 2.46], [0.68, -3.1, 2.3], [1.08, -2.72, 2.02], [1.6, -3.05, 1.6], [2.12, -3.2, 0.5]],
  dent: [[0, -3.52, 2.22], [0.34, -3.52, 2.2], [0.75, -3.4, 2.08], [1.25, -3.25, 1.85], [1.75, -3.35, 1.3], [2.02, -3.35, 0.45]],
  chin: [[0, -4.0, 2.62], [0.42, -4.0, 2.5], [0.85, -3.92, 2.05], [1.35, -3.8, 1.55], [1.85, -3.65, 0.55]],
  base: [[0, -4.5, 2.05], [0.46, -4.46, 1.9], [0.95, -4.3, 1.4], [1.5, -4.05, 0.6]],
};
const ORDER = ['top', 'hair', 'fore', 'brow', 'crease', 'lid', 'lash', 'under', 'cheek', 'tip', 'nostril', 'lipTop', 'lipUp', 'mouth', 'lipLo', 'lipBot', 'dent', 'chin', 'base'];
// baked shade where the form turns in
const SHADE = { crease: 0.8, lid: 1.04, lash: 0.85, under: 0.9, nostril: 0.62, lipTop: 0.85, mouth: 0.55, lipBot: 0.8, dent: 0.72, base: 0.8 };
// lines the pencil bears down on: [row, from, to, width in px]
const HEAVY = [['brow', 1, 4, 2.0], ['lash', 2, 4, 4.6], ['crease', 1, 4, 1.4], ['lipTop', 0, 3, 2.0], ['mouth', 0, 3, 3.6], ['lipBot', 0, 3, 1.6], ['nostril', 0, 2, 2.2]];
const JAW = () => [...ROWS.base, ROWS.chin.at(-1), ROWS.dent.at(-1), ROWS.lipBot.at(-1), ROWS.lipTop.at(-1), ROWS.nostril.at(-1)];
const NECK = [
  [[0, -4.75, 0.9], [0.8, -4.65, 0.65], [1.45, -4.1, 0.2], [1.85, -3.2, -0.3]],
  [[0, -5.9, 0.95], [0.78, -5.85, 0.65], [1.3, -5.7, -0.05], [1.45, -5.4, -0.9]],
  [[0, -6.9, 1.35], [1.25, -6.6, 0.85], [2.3, -6.8, 0.0], [3.1, -7.2, -0.8]],
  [[0, -8.1, 0.9], [0.5, -7.4, 0.65]],
];

const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
function zip(A, B, out) {
  let i = 0, j = 0;
  while (i < A.length - 1 || j < B.length - 1) {
    const a = i < A.length - 1 && (j >= B.length - 1 || d2(A[i + 1], B[j]) <= d2(A[i], B[j + 1]));
    const t = a ? [A[i], B[j], A[i + 1]] : [A[i], B[j], B[j + 1]];
    a ? i++ : j++;
    // where two rows share a point there is nothing to draw
    if (d2(t[0], t[1]) > 1e-6 && d2(t[0], t[2]) > 1e-6 && d2(t[1], t[2]) > 1e-6) out.push(t);
  }
}

function headTriangles(r) {
  const half = [], add = (A, B, kind) => { const n = half.length; zip(A, B, half); for (let i = n; i < half.length; i++) half[i].kind = kind; };
  for (let i = 0; i < ORDER.length - 1; i++) {
    const a = ORDER[i], kind = a === 'lipTop' || a === 'lipUp' || a === 'mouth' || a === 'lipLo' ? 'lip' : a === 'lid' ? 'lid' : a === 'brow' ? 'socket' : 'skin';
    add(ROWS[a], ROWS[ORDER[i + 1]], kind);
  }
  for (const t of half) if (t.kind === 'lip' && Math.max(t[0][0], t[1][0], t[2][0]) > 1.09) t.kind = 'skin';
  add(JAW(), NECK[0], 'neck');
  for (let i = 0; i < NECK.length - 1; i++) add(NECK[i], NECK[i + 1], 'neck');
  // sides and back of the head, closing the form for the three-quarter view
  const edge = ORDER.filter((k) => !['lipUp', 'mouth', 'lipLo'].includes(k)).map((k) => ROWS[k].at(-1));
  const back = (s) => [s, [s[0] * 0.82, s[1], Math.min(s[2], 0) - 1.5], [0, s[1], -2.9 + Math.abs(s[1] - 0.8) * 0.22]];
  for (let i = 0; i < edge.length - 1; i++) add(back(edge[i]), back(edge[i + 1]), 'back');
  const c = back(edge[0]);
  add([c[2], c[1], c[0]], [ROWS.top[0], ROWS.top[1], ROWS.top[2]], 'back');

  const shade = new Map();
  for (const k in SHADE) for (const q of ROWS[k]) if (q[0] < 2.2) shade.set(q.join(), SHADE[k]);
  for (const q of NECK[0]) shade.set(q.join(), 0.5);
  const heavy = new Map(), key = (a, b) => [a.join(), b.join()].sort().join('|');
  for (const [row, f, t, w] of HEAVY) for (let i = f; i < t; i++) heavy.set(key(ROWS[row][i], ROWS[row][i + 1]), w);
  const tris = [];
  for (const t of half) {
    const w = [key(t[1], t[2]), key(t[2], t[0]), key(t[0], t[1])].map((k) => heavy.get(k) || 0);
    const ao = t.map((q) => shade.get(q.join()) || 1);
    for (const m of [1, -1]) {
      const v = t.map((q) => [q[0] * m, q[1], q[2]]), ww = w.slice(), aa = ao.slice();
      if (m < 0) for (const l of [v, ww, aa]) [l[1], l[2]] = [l[2], l[1]];
      tris.push({ v, w: ww, ao: aa, kind: t.kind });
    }
  }
  // the fan of loose triangles round the crown and right side, as in the drawing
  for (let i = 0; i < 120; i++) {
    const a = -0.1 + Math.pow(r(), 0.9) * 2.5, d = 0.3 + Math.pow(r(), 1.5) * 4.4, size = (1.3 - d * 0.19) * (0.55 + r() * 0.75);
    const cx = Math.cos(a) * (2.3 + d * 1.1), cy = 1.3 + Math.sin(a) * (2.8 + d * 0.7), cz = -0.8 - r() * 1.6 + (r() - 0.5) * d * 0.5;
    const th = r() * 6.28;
    const v = [0, 1, 2].map((k) => { const q = th + k * 2.094 + (r() - 0.5) * 0.9; return [cx + Math.cos(q) * size, cy + Math.sin(q) * size, cz + (r() - 0.5) * size * 0.5]; });
    tris.push({ v, w: [0, 0, 0], ao: [1, 1, 1], kind: 'fan' });
  }
  return tris;
}

// ---------------------------------------------------------------- the shards
// front, worn bevel, sides and back of one plate: 14 triangles. Returns [points, barycentric per point]
function plate(t, bevel, th) {
  const [a, b, c] = t.map((q) => new THREE.Vector3(...q));
  const n = b.clone().sub(a).cross(c.clone().sub(a));
  const area = n.length() / 2; n.normalize();
  const la = b.distanceTo(c), lb = c.distanceTo(a), lc = a.distanceTo(b), P = la + lb + lc || 1;
  const I = a.clone().multiplyScalar(la / P).addScaledVector(b, lb / P).addScaledVector(c, lc / P);
  const r = 2 * area / P || 1e-3;
  const w = Math.min(bevel, r * 0.3), gap = Math.min(0.004, r * 0.1);
  const V = [a, b, c];
  const inner = V.map((v) => v.clone().sub(I).multiplyScalar(1 - w / r).add(I));
  const outer = V.map((v) => v.clone().sub(I).multiplyScalar(1 - gap / r).add(I).addScaledVector(n, -w * 0.9));
  const rear = V.map((v) => v.clone().sub(I).multiplyScalar(1 - gap / r).add(I).addScaledVector(n, -th));
  const out = [...inner, rear[0], rear[2], rear[1]];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    out.push(inner[i], outer[i], outer[j], inner[i], outer[j], inner[j]);
    out.push(outer[i], rear[i], rear[j], outer[i], rear[j], outer[j]);
  }
  return out;
}

const VERT_PARS = `
  attribute vec3 aDeck, aCF, aCD, aCC;
  attribute vec4 aT;
  attribute float aSide;
  uniform float uP, uTime, uMirror, uOpen;
  uniform vec3 uHL, uHR;
  varying float vUnder;
  vec3 rot(vec3 v, vec3 k, float a){ return v*cos(a) + cross(k,v)*sin(a) + k*dot(k,v)*(1.-cos(a)); }
`;
const VERT_MOVE = `
  float a1 = smoothstep(aT.x, aT.x+.1, uP);
  float a2 = smoothstep(aT.y, aT.y+.18, uP);
  vec3 axis = normalize(vec3(sin(aT.w*7.1), cos(aT.w*3.7), sin(aT.w*5.3)+.3));
  vec3 c = mix(aCD, aCC, a1);
  c = mix(c, aCF, a2);
  c += vec3(cos(aT.w*2.), sin(aT.w*2.), 0.)*sin(a2*3.14159)*.9;
  vec3 sw = vec3(sin(aT.w*9.+uTime*.11), sin(aT.w*5.+uTime*.14), cos(aT.w*4.+uTime*.1));
  c += sw*.14*a1*(1.-a2);
  vec3 l = mix(aDeck - aCD, position - aCF, a2);
  float tumble = a1*(1.-a2)*(sin(aT.w*3.)*1.3 + uTime*.05*(fract(aT.w)-.5));
  // the head breathes
  c.z += sin(uTime*.55 + aCF.y*.8 + aT.w*.7)*.006*a2;
  vec3 transformed = c + rot(l, axis, tumble);
  // two leaves, hinged at the outer edges, swinging away
  if (uOpen > 0.) {
    vec3 h = aSide < 0. ? uHL : uHR;
    transformed = h + rot(transformed - h, vec3(0.,1.,0.), -aSide*uOpen);
    transformed.x += aSide*uOpen*.75; transformed.z += uOpen*aSide*aSide*.0;
  }
  vUnder = transformed.y;
  // until its part breaks, the part itself is there
  if (uP < aT.x) transformed = vec3(0., -50., 0.);
  // the reflection trembles a little
  if (uMirror > .5) transformed.x += sin(transformed.y*6. + uTime*1.1)*.012 + sin(transformed.y*17. - uTime*1.7)*.005;
`;

function shardMaterials(u, maps) {
  const make = (mirror) => {
    const uu = { ...u, uMirror: { value: mirror } };
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: 0.9 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uu, maps);
      s.vertexShader = VERT_PARS + `
        attribute vec3 aBary, aEdge; attribute vec4 aCol, aInk; attribute vec2 aSurf, aWall;
        varying vec2 vWall;
        varying vec3 vBary, vEdge, vRest, vNow; varying vec4 vCol, vInk; varying vec2 vPh; varying vec2 vSurf;
      ` + s.vertexShader.replace('#include <begin_vertex>', VERT_MOVE + `
        vBary = aBary; vEdge = aEdge; vRest = position; vNow = transformed; vCol = aCol; vInk = aInk; vPh = vec2(a1, a2); vSurf = aSurf; vWall = aWall;
      `);
      s.fragmentShader = `
        uniform float uP, uMirror; varying float vUnder; uniform sampler2D tStone, tStoneR, tBrick, tNoise, tChq;
        varying vec2 vWall;
        varying vec3 vBary, vEdge, vRest, vNow; varying vec4 vCol, vInk; varying vec2 vPh; varying vec2 vSurf;
        float gGrain, gRough, gWear, gChq;
      ` + s.fragmentShader
        .replace('#include <color_fragment>', `
          // nothing under the water, and so nothing from under it in the reflection
          if (vUnder < -0.33) discard;
          // each plane carries its own scanned surface, at its own offset
          vec3 q = mix(vNow, vRest, smoothstep(0.,1.,vPh.y));
          vec3 fn = abs(normalize(cross(dFdx(q), dFdy(q))));
          vec2 uv = fn.y > .6 ? q.xz : (fn.x > fn.z ? q.zy : q.xy);
          uv += vec2(vCol.a*13.1, vCol.a*7.7);
          vec3 stoneT = texture2D(tStone, uv*.55).rgb;
          gRough = texture2D(tStoneR, uv*.55).g;
          vec4 nz = texture2D(tNoise, uv*.35), nf = texture2D(tNoise, uv*1.9);
          gGrain = dot(stoneT, vec3(.333));
          gWear = 1. - smoothstep(.0, .09 + nf.g*.12, min(vBary.x, min(vBary.y, vBary.z)));
          gChq = texture2D(tChq, vWall*2.4).r * (1. - smoothstep(.3,.9,vPh.y));
          vec3 steel = vec3(.055,.062,.07) * (.7 + nz.r*.7) * (1. + gChq*1.5);
          vec3 mat = vCol.rgb * (vSurf.x > 1.5 && vSurf.x < 2.5 ? texture2D(tBrick, uv*.8).rgb*3.2 : vec3(.75+gGrain*.55));
          vec3 stone = vInk.rgb * (.55 + gGrain*.75);
          stone *= 1. - smoothstep(.52,.8,nz.g)*.42;                 // grey-black bloom
          stone = mix(stone, stone*vec3(1.12,.86,.78), smoothstep(.55,.75,nz.b)*.5);
          vec3 col = mix(steel, mat, smoothstep(.1,.7,vPh.x));
          col = mix(col, stone, smoothstep(.35,.95,vPh.y));
                    col += gWear*.07*(.3+nf.r);                                   // rubbed edges
          col *= mix(1., vSurf.y, vPh.y);
          // pencil: heavy lines of the features, and hatching on some planes
          float flight = smoothstep(.55,1.,vPh.y);
          vec3 fw = fwidth(vBary);
          vec3 e = (vec3(1.) - smoothstep(vec3(0.), fw*vEdge*1.4, vBary)) * step(.1, vEdge);
          float ink = max(e.x, max(e.y, e.z));
          if (vInk.w > 0.) {
            float ang = vInk.w*31.4;
            float h = dot(vRest.xy, vec2(cos(ang), sin(ang)))*30. + vRest.z*3. + nf.r*.25;
            float fh = fwidth(h);
            float ln = 1. - smoothstep(.12, .12+fh, abs(fract(h)-.5));
            ink = max(ink, ln*clamp(1.3-fh*1.4, 0., 1.)*.75*(.6+nf.b*.6));
          }
          col = mix(col, vec3(.02,.017,.018), clamp(ink*flight,0.,1.)*.86);
          diffuseColor.rgb = col;
        `)
        .replace('#include <roughnessmap_fragment>', `
          float metalness0 = floor(vCol.a)*.9;
          float roughnessFactor = mix(mix(.34 + gGrain*.3, fract(vCol.a)*.7 + gGrain*.3, vPh.x), .5 + gRough*.4, vPh.y);
                    roughnessFactor = clamp(roughnessFactor - gWear*.12 - gChq*.12, .08, 1.);
        `)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(mix(.75, metalness0, vPh.x), vSurf.x > 2.5 && vSurf.x < 3.5 ? .85 : 0., vPh.y);')
        .replace('#include <normal_fragment_begin>', `
          float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
          vec3 normal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
          // grain of the surface, from the slope of the scanned texture
          normal = normalize(normal + vec3(dFdx(gGrain), dFdy(gGrain), 0.)*-1.6 + vec3(dFdx(gChq), dFdy(gChq), 0.)*-.9);
          if (uMirror > .5) { vec3 wn = inverseTransformDirection(normal, viewMatrix); wn.y = -wn.y; normal = normalize((viewMatrix*vec4(wn,0.)).xyz); }
          vec3 nonPerturbedNormal = normal;
        `);
    };
    m.customProgramCacheKey = () => 'about-shards';
    return m;
  };
  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uMirror: { value: 0 } });
    s.vertexShader = VERT_PARS + s.vertexShader.replace('#include <begin_vertex>', VERT_MOVE);
  };
  depth.customProgramCacheKey = () => 'about-shards-depth';
  return { front: make(0), mirror: make(1), depth };
}

// sources: triangles of the bridge's members at the moment each breaks, in this chapter's frame
function shardGeometry(sources) {
  const r = rand(91);
  const head = headTriangles(r).filter((t) => t.kind !== 'fan' || r() < 0.62);
  const M = new THREE.Matrix4().compose(FACE, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), YAW), new THREE.Vector3(S, S, S));
  const tmp = new THREE.Vector3();
  const world = (q) => tmp.set(q[0], q[1], q[2]).applyMatrix4(M).toArray();

  // the features are built first, so that something can be read early; the crown comes last
  const pieces = head.map((t) => {
    const cx = (t.v[0][0] + t.v[1][0] + t.v[2][0]) / 3, cy = (t.v[0][1] + t.v[1][1] + t.v[2][1]) / 3;
    const feature = t.kind === 'lip' || t.kind === 'lid' || t.kind === 'socket';
    const order = (feature ? 0 : t.kind === 'back' ? 3 : t.kind === 'fan' ? 4 : t.kind === 'neck' ? 2.5 : 1) + Math.hypot(cx, cy) * 0.2 + r() * 0.5;
    return { v: t.v.map(world), w: t.w, ao: t.ao, kind: t.kind, cx, cy, order };
  }).sort((a, b) => a.order - b.order);

  // every face piece needs one piece of bridge: halve the biggest until there are enough
  const size = (s) => {
    const [a, b, c] = s.t;
    return b.clone().sub(a).cross(c.clone().sub(a)).length();
  };
  while (sources.length < pieces.length) {
    let n = 0;
    for (let i = 1; i < sources.length; i++) if (size(sources[i]) > size(sources[n])) n = i;
    const s = sources[n], len = [0, 1, 2].map((i) => s.t[i].distanceTo(s.t[(i + 1) % 3]));
    const i = len.indexOf(Math.max(...len)), j = (i + 1) % 3, k = (i + 2) % 3;
    const mid = s.t[i].clone().add(s.t[j]).multiplyScalar(0.5), um = s.uv[i].map((v, a) => (v + s.uv[j][a]) / 2);
    sources.splice(n, 1, { ...s, t: [s.t[i], mid, s.t[k]], uv: [s.uv[i], um, s.uv[k]] }, { ...s, t: [mid, s.t[j], s.t[k]], uv: [um, s.uv[j], s.uv[k]] });
  }
  // what is left over is the smallest of it: it falls into the water
  const spare = new Set([...sources].sort((a, b) => size(a) - size(b)).slice(0, sources.length - pieces.length));
  sources.sort((a, b) => a.tb - b.tb);

  const names = { position: 3, aDeck: 3, aCF: 3, aCD: 3, aCC: 3, aBary: 3, aEdge: 3, aT: 4, aCol: 4, aInk: 4, aSurf: 2, aWall: 2, aSide: 1 };
  const count = sources.length * 42, A = {}, idx = {};
  for (const k in names) { A[k] = new Float32Array(count * names[k]); idx[k] = 0; }
  const put = (k, ...v) => { for (const x of v) A[k][idx[k]++] = x; };
  const centre = (t) => [0, 1, 2].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3);
  const lin = (hex) => new THREE.Color(hex).toArray();
  // [colour, roughness, metal, kind]: worn brass, concrete, stained glass, brick, steel
  const MATS = [[0xb98a3e, 0.42, 1, 3], [0x8d8a84, 0.85, 0, 1], [0x1f47a8, 0.08, 0, 1], [0xa8261b, 0.08, 0, 1], [0xd29a1c, 0.1, 0, 1], [0x8e3b28, 0.85, 0, 2], [0x6c747c, 0.45, 1, 1]];

  let next = 0;
  for (const src of sources) {
    const dk = src.t.map((v) => v.toArray()), cd = centre(dk);
    const sink = spare.has(src);
    const p = sink ? { v: dk.map((q) => [q[0], q[1] - cd[1] - 1.6, q[2] - 2]), w: [0, 0, 0], ao: [1, 1, 1], kind: 'fan', cx: cd[0], cy: 0 } : pieces[next++];
    const face = p.v, cf = centre(face);
    // where the piece hangs once it is free: up, ahead, and clear of the words on the left
    const cloud = [Math.max(0.6, cd[0] + (r() - 0.35) * 2.6), Math.max(0.8, cd[1] + (r() - 0.25) * 2.2), cd[2] - 0.8 - r() * 2.4];
    const t2 = src.tb + 0.01 + (next / pieces.length) * 0.13 + r() * 0.02;
    const mi = Math.floor(r() * MATS.length);
    const [hex, rough, metal, kind] = MATS[mi];
    const col = [...lin(hex), metal + rough * 0.99];
    let tone = lin(0xc6c0b4).map((c) => c * (0.9 + r() * 0.16)), kindM = 1;
    if (p.kind === 'lip') tone = lin(0x96645a);
    else if (p.kind === 'lid') tone = lin(0xe2dacb);
    else if (p.kind === 'socket') tone = lin(0xbcb2a4);
    else if ((p.kind === 'back' || p.kind === 'fan' || p.kind === 'neck') && r() < (p.kind === 'fan' ? 0.4 : 0.1)) { tone = lin(hex).map((c) => c * 0.85); kindM = kind; }
    else if (p.kind === 'skin' && Math.abs(p.cx) > 1.6 && r() < 0.08) { tone = lin(0xb08440); kindM = 3; }
    let hatch = 0;
    const hr = r();
    if (p.kind === 'fan' ? hr < 0.6 : p.kind === 'neck' ? hr < 0.5 : p.kind === 'back' ? hr < 0.45 : p.kind === 'skin' && (Math.abs(p.cx) > 1.6 || p.cy > 2) && hr < 0.4) hatch = 0.05 + r() * 0.9;

    const F = plate(face, 0.016, p.kind === 'fan' ? 0.09 : 0.12);
    const D = plate(dk, 0.004, src.th);
    // the chequer pattern rides on the deck plates' tops
    const U = plate(src.uv.map((q) => [q[0], q[1], 0]), 0.004, 0);
    const side = p.cx < 0 ? -1 : 1, seed = r() * 6.28;
    for (let i = 0; i < F.length; i++) {
      put('position', ...F[i].toArray()); put('aDeck', ...D[i].toArray());
      put('aCF', ...cf); put('aCD', ...cd); put('aCC', ...cloud);
      const k = i % 3, front = i < 3;
      put('aBary', ...(front ? [+(k === 0), +(k === 1), +(k === 2)] : [1, 1, 1]));
      put('aEdge', ...(front ? p.w : [0, 0, 0]));
      put('aT', src.tb, t2, 0, seed); put('aCol', ...col); put('aInk', ...tone, front ? hatch : 0);
      put('aSurf', kindM, front ? p.ao[k] : 0.85);
      put('aWall', U[i].x, U[i].y); put('aSide', side);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const k in names) g.setAttribute(k, new THREE.BufferAttribute(A[k], names[k]));
  g.computeVertexNormals();
  const hinge = (s) => new THREE.Vector3(s * 3.1, 0, 2.3).applyMatrix4(M);
  return { geo: g, hl: hinge(-1), hr: hinge(1) };
}

// the triangles of one part's members: a grid on the largest face of each box
function cut(slabs, m, tb) {
  const out = [];
  for (const sl of slabs) {
    const [A, B, C, D] = sl.q.map((v) => v.clone().applyMatrix4(m));
    const W = A.distanceTo(B), H = A.distanceTo(D);
    // thin members are only halved
    const cells = (a, b) => (b < 0.06 ? 1 : Math.max(1, Math.round(a / 0.42)));
    const nu = cells(W, H), nv = cells(H, W);
    const at = (i, j) => {
      const u = i / nu, v = j / nv;
      const t = A.clone().lerp(B, u).lerp(D.clone().lerp(C, u), v);
      t.uvm = sl.name === 'plate' ? [u * W, v * H] : [0.01 * u, 0.01 * v];
      return t;
    };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      for (const t of (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) out.push({ t, uv: t.map((q) => q.uvm), th: sl.th, tb });
    }
  }
  return out;
}

// his chequer plate: five-bar pattern as a height map
function chequer() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let u = (x % 64) - 32, v = (y % 64) - 32, h = 0;
    if ((Math.floor(x / 64) + Math.floor(y / 64)) % 2) [u, v] = [v, -u];
    for (const off of [-11, 11]) h = Math.max(h, 1 - sm(2, 6, Math.hypot(Math.max(Math.abs(u) - 20, 0), v - off)));
    img.data.set([h * 255, h * 255, h * 255, 255], (y * N + x) * 4);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// the ember dark, laid over the whole frame: 0x120604, warmer at the middle
function veil() {
  const u = { uK: { value: 0 }, uC: { value: new THREE.Color(END) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'uniform float uK; uniform vec3 uC; varying vec2 v; void main(){ float g=exp(-dot(v,v)*2.2); gl_FragColor=vec4(uC*(1.+g*3.), uK); }',
  }));
  m.frustumCulled = false; m.renderOrder = 100;
  return { mesh: m, u };
}

// soft round sprite used for dust and mist
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// camera: cubic Hermite through keys, always moving a little
const KEYS = [ // p, x, y, z; the first is where twin.js leaves the eye
  [0, 0, 2.2, 0], [0.13, -0.1, 2.25, -1.1], [0.28, -0.3, 2.45, -3.2], [0.48, -0.5, 2.5, -7.4], [0.58, -1.0, 2.5, -9.6],
  [0.69, -3.9, 2.6, -11.3], [0.81, -5.3, 2.6, -13.2], [0.887, -3.8, 2.8, -13.8], [0.948, 1.0, 3.7, -15.6], [1, 2.1, 4.0, -19.6],
];
function hermite(p, k) {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], h = b[0] - a[0], t = Math.min(1, Math.max(0, (p - a[0]) / h));
  const tan = (j) => {
    if (j === 0) return (KEYS[1][k] - KEYS[0][k]) / (KEYS[1][0] - KEYS[0][0]);
    if (j === KEYS.length - 1) return (KEYS[j][k] - KEYS[j - 1][k]) / (KEYS[j][0] - KEYS[j - 1][0]);
    const q = KEYS[j - 1], n = KEYS[j + 1], d0 = (KEYS[j][k] - q[k]) / (KEYS[j][0] - q[0]), d1 = (n[k] - KEYS[j][k]) / (n[0] - KEYS[j][0]);
    return d0 * d1 <= 0 ? 0 : 2 / (1 / d0 + 1 / d1);
  };
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * tan(i) + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * h * tan(i + 1);
}

// ---------------------------------------------------------------- the cathedral across the water
async function cathedral(mats) {
  const [stone, trim] = await Promise.all([mats.get('limestone', { tint: 0xb9b6b0 }), mats.get('limestone', { tint: 0xd0cdc6 })]);
  const dark = new THREE.MeshStandardMaterial({ color: 0x0e0c0c, roughness: 0.9 });
  const g = new THREE.Group();
  porch(g, { stone, trim, dark, voids: dark, iron: dark });
  for (const m of g.children) m.castShadow = m.receiveShadow = false;
  // a few windows lit from inside, a lamp in the porch
  const glow = [];
  const win = (x, y, z, w, h) => {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h * 0.68);
    s.quadraticCurveTo(w / 2, h * 0.9, 0, h); s.quadraticCurveTo(-w / 2, h * 0.9, -w / 2, h * 0.68);
    glow.push(new THREE.ShapeGeometry(s, 8).translate(x, y, z));
  };
  // local porch units, scaled as the porch is
  const K = 1.3, Z = (z) => z * K - 26;
  for (const [e, i] of [[-1, 0], [-1, 1], [-1, 3], [1, 0], [1, 2]]) {
    const x = e * (6.9 + i * 3.4) * K;
    for (const d of [-0.42, 0.06]) win(x + (d + 0.18) * K, 2.8 * K, Z(-8.17), 0.36 * K, 4.2 * K);
  }
  win(0, FL_Y, Z(-5.7), 2.6, 5.2);
  win(11.5 * K - 1.3 * K, 14.3 * K, Z(-13.72), 0.5, 3.4);
  for (const q of glow) g.add(new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.72, 0.28), fog: true })));
  return g;
}
const FL_Y = 0.98;

// the camera in this chapter's frame, and p as it was before the walk was lengthened by 60vh
const late = (p) => (60 + 420 * p) / 480;

export default {
  key: 'about',
  async build(ctx) {
    const { kit, look } = ctx;
    const [stone, brick, far, world] = await Promise.all([loadSet('plaster'), loadSet('brick'), cathedral(ctx.mats), twin.build(ctx)]);
    // twin's whole evening, exactly as it was left; everything of this chapter sits on its deck
    const whole = new THREE.Group(), stage = new THREE.Group();
    whole.add(world.group, stage);
    STAGE.decompose(stage.position, stage.quaternion, stage.scale);
    const toStage = STAGE.clone().invert();
    const bridge = world.bridge;
    const group = stage;
    const eve = structuredClone(world.look(1));
    const size = new THREE.Vector2();

    const aim = (p, out, narrow) => {
      out.pos.set(hermite(p, 1), hermite(p, 2), hermite(p, 3));
      out.fov = narrow ? 62 : 46;
      const open = sm(late(0.86), late(0.94), p), turn = sm(0.02, 0.3, p);
      const dx = FACE.x - out.pos.x, dz = FACE.z - out.pos.z, dist = Math.hypot(dx, dz);
      let yaw = Math.atan2(-dx, -dz);
      ctx.renderer.getSize(size);
      // the head sits right of centre, clear of the text; at the end we go straight into it
      if (!narrow) yaw += Math.atan(0.36 * Math.tan(out.fov * Math.PI / 360) * size.x / Math.max(1, size.y)) * (1 - open);
      yaw *= turn;
      const ty = (out.pos.y - 0.14 * dist) * (1 - turn) + (FACE.y - (narrow ? 3.4 : 1.35) * (1 - open)) * turn;
      out.look.set(out.pos.x - Math.sin(yaw) * dist, ty, out.pos.z - Math.cos(yaw) * dist);
      out.pos.applyMatrix4(STAGE); out.look.applyMatrix4(STAGE);
      return out;
    };

    // ---------- the parts: each lifts off whole, swirls up ahead, and breaks ----------
    const turnQ = new THREE.Quaternion(), axis = new THREE.Vector3(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    const M4 = new THREE.Matrix4(), N4 = new THREE.Matrix4(), rr = rand(5);
    const flight = bridge.parts.map((P) => {
      const c = P.c.clone().applyMatrix4(toStage);
      const dist = Math.min(1, Math.max(0, -c.z / 10.5));
      const tl = dist * 0.13 + { deck: 0, rail: 0.025, tread: 0.06, beam: 0.08 }[P.kind] + rr() * 0.02;
      const a = rr() * 6.28;
      // it goes to the right of the path, above it and further on
      const to = new THREE.Vector3(3.3 + Math.cos(a) * 2.6, 3.0 + Math.sin(a) * 2.1, -11.5 + c.z * 0.25 - rr() * 5.5);
      const spin = new THREE.Vector3(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize();
      return { c, tl, tb: tl + 0.11, to, spin, ang: 1.2 + rr() * 2, gone: false };
    });
    // a part's matrix in twin's frame at p (between lifting and breaking)
    const flyMatrix = (i, p, t, out) => {
      const f = flight[i], k = sm(f.tl, f.tb, p), c = bridge.parts[i].c;
      const swirl = Math.sin(k * Math.PI) * 0.8;
      at.lerpVectors(f.c, f.to, k);
      const x = at.x - 1.2, y = at.y - 2.2;
      at.set(1.2 + x * Math.cos(swirl) - y * Math.sin(swirl), 2.2 + x * Math.sin(swirl) + y * Math.cos(swirl), at.z).applyMatrix4(STAGE);
      const move = at.sub(f.c.clone().applyMatrix4(STAGE));
      turnQ.setFromAxisAngle(axis.copy(f.spin), f.ang * k);
      // turn about its own centre, then carry it
      out.compose(move.add(c), turnQ, one).multiply(N4.makeTranslation(-c.x, -c.y, -c.z));
      return out.multiply(bridge.loose(i, 1, t * (1 - k), M4));
    };
    const sources = [];
    const brokenM = new THREE.Matrix4();
    bridge.parts.forEach((P, i) => {
      flyMatrix(i, flight[i].tb, 0, brokenM).premultiply(toStage);
      sources.push(...cut(P.slabs, brokenM, flight[i].tb));
    });
    const partM = new THREE.Matrix4();
    const firstBreak = Math.min(...flight.map((f) => f.tb));

    const maps = { tStone: { value: stone.map }, tStoneR: { value: stone.rough }, tBrick: { value: brick.map }, tNoise: { value: NOISE }, tChq: { value: chequer() } };
    const { geo, hl, hr } = shardGeometry(sources);
    const u = { uP: { value: 0 }, uTime: { value: 0 }, uOpen: { value: 0 }, uHL: { value: hl }, uHR: { value: hr } };
    const mats = shardMaterials(u, maps);
    const shards = new THREE.Mesh(geo, mats.front);
    shards.frustumCulled = false; shards.castShadow = shards.receiveShadow = true;
    shards.customDepthMaterial = mats.depth;
    group.add(shards);
    const mirror = new THREE.Mesh(geo, mats.mirror);
    mirror.frustumCulled = false; mirror.scale.y = -1; mirror.position.y = 2 * WY;
    group.add(mirror);

    // the cathedral, far enough to be a presence, and its reflection
    far.position.set(-9, WY - 0.05, -44);
    group.add(far);
    const farM = far.clone(); farM.scale.y = -1; farM.position.y = WY + 0.05;
    group.add(farM);

    const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 160), new THREE.MeshStandardMaterial({ color: 0x05080e, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.56, envMapIntensity: 0.7, depthWrite: false }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, WY, -60);
    water.renderOrder = 1; water.receiveShadow = true;
    ctx.life?.ripples?.(water.material);
    group.add(water);

    // moon behind thin cloud, stars
    const dot = dotTexture();
    const sprite = (color, x, y, z, s, opacity) => {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, opacity, depthWrite: false, fog: false }));
      m.position.set(x, y, z); m.scale.set(s, s, 1); group.add(m); return m;
    };
    const moon = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.55, 1.7), fog: false }));
    moon.position.set(-14, 23, -92); group.add(moon);
    sprite(0x8fa4d0, -14, 23, -92.5, 13, 0.34);
    const r = rand(7);
    const sp = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) { sp[i * 3] = (r() - 0.5) * 190; sp[i * 3 + 1] = 6 + Math.pow(r(), 1.3) * 70; sp[i * 3 + 2] = -93 - r() * 3; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    group.add(new THREE.Points(sg, new THREE.PointsMaterial({ map: dot, size: 2.4, sizeAttenuation: false, color: 0xcdd8f0, transparent: true, opacity: 0.75, depthWrite: false, fog: false })));

    // dust in the light, low mist far out on the water
    const dustPos = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i++) { dustPos[i * 3] = (r() - 0.5) * 20; dustPos[i * 3 + 1] = r() * 9; dustPos[i * 3 + 2] = -6 - r() * 24; }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: dot, size: 0.035, color: 0xffd9b0, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    group.add(dust);
    const mist = [];
    for (let i = 0; i < 9; i++) {
      const m = sprite(0x56648a, (r() - 0.5) * 70, WY + 0.6, -36 - r() * 16, 1, 0.14);
      m.scale.set(16 + r() * 12, 1.8, 1); m.userData.x = m.position.x; mist.push(m);
    }

    const line = kit.redLine([[0, 0.02, -3], [0, 0.02, -46]], { y: WY + 0.02 });
    group.add(line);
    // behind the face: ember, seen only as it opens
    const inner = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0x9a3310, transparent: true, opacity: 0, depthWrite: false }));
    inner.position.set(FACE.x + 0.9, FACE.y, FACE.z - 2.6); inner.scale.set(9, 11, 1);
    group.add(inner);
    const nightly = [];
    group.traverse((o) => { if ((o.isSprite && o !== inner) || o.isPoints) { o.userData.opacity = o.material.opacity; nightly.push(o); } });
    const end = veil();
    group.add(end.mesh);

    // a moonlit night, one warm key from high on one side of the head
    const hall = {
      ...look.presets.night, zenith: [0.03, 0.05, 0.11], horizon: [0.15, 0.17, 0.27], cloud: [0.27, 0.3, 0.42], cloudShade: [0.06, 0.07, 0.13], cloudAmt: 0.85, stars: 0.7,
      sunEl: 32, sunColor: [1.0, 0.85, 0.68], sunInt: 3.8, sky: 'night', photo: 0.85, skyTint: [0.2, 0.24, 0.4], hemiSky: [0.42, 0.54, 0.85], hemiGround: [0.2, 0.15, 0.12], hemiInt: 0.75, envInt: 0.18,
      fogColor: [0.085, 0.1, 0.17], fogDensity: 0.0075, mist: 0.008, glow: 0.04, shaft: 0.18, exposure: 1.12, bloom: 0.2, bloomTh: 0.95,
      shadowTint: [0.004, 0.008, 0.02], mono: [1.02, 1.0, 1.0], monoAmt: 0.05, contrast: 0.28, grain: 0.03, vignette: 0.45,
    };
    const light = structuredClone(hall);

    return {
      group: whole,
      cam: (p, out) => aim(p, out, false),
      camNarrow: (p, out) => aim(p, out, true),
      look(p) {
        // the key light walks slowly round the head (-90: this chapter is turned a quarter)
        light.sunAz = -208 - sm(late(0.45), late(0.82), p) * 88;
        const k = sm(0.04, 0.38, p);
        return k <= 0 ? eve : look.mix(eve, light, k);
      },
      update(p, t) {
        u.uP.value = p; u.uTime.value = t;
        shards.visible = p >= firstBreak;
        // the street sinks as the water rises over it
        const sunk = -9 * sm(0.2, 0.52, p);
        world.group.visible = p < 0.52;
        if (world.group.visible) {
          world.update(1, t);
          world.group.position.y = sunk;
          for (let i = 0; i < flight.length; i++) {
            const f = flight[i];
            if (p >= f.tb) bridge.pose(i, null);
            else if (p > f.tl || sunk) {
              if (p > f.tl) flyMatrix(i, p, t, partM); else bridge.loose(i, 1, t, partM);
              partM.elements[13] -= sunk;
              bridge.pose(i, partM);
            }
          }
          bridge.commit();
        }
        const rise = sm(0.05, 0.34, p);
        water.visible = p > 0.05;
        water.position.y = -5.8 + (WY + 5.8) * rise;
        water.material.opacity = 0.86 - 0.3 * sm(0.4, 0.55, p);
        mirror.visible = farM.visible = p > 0.3;
        far.visible = p > 0.1;
        const up = 22 * (1 - sm(0.1, 0.42, p));
        far.position.y = WY - 0.05 - up; farM.position.y = WY + 0.05 + up;
        const night = sm(0.14, 0.4, p);
        for (let i = 0; i < nightly.length; i++) nightly[i].material.opacity = nightly[i].userData.opacity * night;
        moon.visible = night > 0.5;
        line.visible = p > 0.32;
        const open = sm(late(0.87), late(0.985), p);
        u.uOpen.value = open * 1.15;
        inner.material.opacity = sm(late(0.86), late(0.91), p) * 0.9;
        end.u.uK.value = sm(late(0.93), late(0.975), p);
        end.mesh.visible = p > late(0.93);
        dust.position.set(Math.sin(t * 0.05) * 0.6, Math.sin(t * 0.08) * 0.25, 0);
        for (let i = 0; i < mist.length; i++) mist[i].position.x = mist[i].userData.x + Math.sin(t * 0.04 + i) * 1.5;
      },
      life: [
        { type: 'drop', chance: 0.5, p: [0.39, 0.83], to: [2.0, WY, -19], area: [5, 0, 5], every: [14, 30] },
      ],
      exit: { pos: [-31, -18.9], y: 5.4, heading: Math.PI / 2 },
    };
  },
};
