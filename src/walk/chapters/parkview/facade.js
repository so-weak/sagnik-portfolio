// Parkview: materials and facade modules. Module space: x along the wall, y up from the floor line,
// z outward; the outer wall face is z = 0.
import * as THREE from 'three';

export const FH = 3.0; // floor to floor
export const BAY = 3.4; // nominal module width

const TEX = 'assets/3d/shared/tex/';

/* ---------- geometry ---------- */
export function box(w, h, d, x, y, z, shade = 1) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  g.translate(x, y, z);
  return paint(g, shade);
}
// only the faces that can be seen (order: +x, -x, +y, -y, +z, -z)
function faces(g, keep) {
  const out = new THREE.BufferGeometry();
  for (const k in g.attributes) {
    const a = g.attributes[k], n = a.itemSize * 6, arr = new a.array.constructor(n * keep.length);
    keep.forEach((f, i) => arr.set(a.array.subarray(f * n, f * n + n), i * n));
    out.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize));
  }
  return out;
}
const slabBox = (w, h, d, x, y, z, shade = 1) => faces(box(w, h, d, x, y, z, shade), [0, 1, 2, 3, 4]);
export function plane(w, h, x, y, z, shade = 1) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed();
  g.translate(x, y, z);
  return paint(g, shade);
}
// vertex colour = baked occlusion; shade is a number or (x, y, z) -> number
export function paint(g, shade) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const s = typeof shade === 'function' ? shade(p.getX(i), p.getY(i), p.getZ(i)) : shade;
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = s;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

// wall with one opening (ow x oh, sill at y0), as four slabs of depth d
function wallWithHole(ow, oh, y0, d = 0.32, under = 1) {
  const side = (BAY - ow) / 2, top = FH - y0 - oh, out = [];
  const ao = (x, y) => (y > FH - 0.02 ? under : 1);
  out.push(faces(box(side, FH, d, -(ow + side) / 2, FH / 2, -d / 2, ao), [0, 4]));
  out.push(faces(box(side, FH, d, (ow + side) / 2, FH / 2, -d / 2, ao), [1, 4]));
  if (y0 > 0.01) out.push(faces(box(ow, y0, d, 0, y0 / 2, -d / 2, (x, y, z) => (y > y0 - 0.01 && z < -0.1 ? 0.7 : 0.95)), [2, 4]));
  if (top > 0.01) out.push(faces(box(ow, top, d, 0, FH - top / 2, -d / 2, (x, y) => (y < FH - top + 0.01 ? 0.62 : under)), [3, 4]));
  return out;
}
const DARK = 0.085; // painted steel and aluminium, baked into the trim
const bar = (w, h, x, y, z) => plane(w, h, x, y, z, DARK);
function frame(ow, oh, y0, z, t = 0.07, mullions = 1) {
  const out = [
    bar(ow, t, 0, y0 + t / 2, z), bar(ow, t, 0, y0 + oh - t / 2, z),
    bar(t, oh, -ow / 2 + t / 2, y0 + oh / 2, z), bar(t, oh, ow / 2 - t / 2, y0 + oh / 2, z),
  ];
  for (let i = 1; i <= mullions; i++) out.push(bar(t * 0.7, oh, -ow / 2 + (ow * i) / (mullions + 1), y0 + oh / 2, z + 0.004));
  return out;
}

// each module: { wall, trim, metal, glass, rail } lists of geometries
export function makeModules() {
  const M = {};
  // string course / slab edge, on every module
  const slab = (w = BAY) => faces(box(w, 0.2, 0.09, 0, 0.0, 0.035, (x, y) => (y < 0 ? 0.6 : 1)), [2, 3, 4]);

  M.win = {
    wall: wallWithHole(1.7, 1.55, 0.85),
    trim: [slab(), slabBox(1.9, 0.09, 0.16, 0, 0.82, 0.03)],
    metal: frame(1.7, 1.55, 0.85, -0.2),
    glass: [plane(1.7, 1.55, 0, 1.625, -0.24)],
  };
  // the projecting box window of the MIG flats (m14)
  M.bay = {
    wall: [plane(BAY, FH, 0, FH / 2, 0, 1)],
    trim: [
      slab(),
      faces(box(1.95, 0.14, 0.55, 0, 0.78, 0.275, (x, y) => (y < 0.75 ? 0.55 : 1)), [2, 3, 4]),
      faces(box(2.05, 0.12, 0.62, 0, 2.5, 0.31, (x, y) => (y < 2.48 ? 0.5 : 1)), [2, 3, 4]),
      faces(box(0.12, 1.6, 0.52, -0.91, 1.65, 0.26, 0.92), [0, 1, 4]), faces(box(0.12, 1.6, 0.52, 0.91, 1.65, 0.26, 0.92), [0, 1, 4]),
    ],
    metal: frame(1.7, 1.6, 0.85, 0.44, 0.07, 2),
    glass: [plane(1.7, 1.6, 0, 1.65, 0.4)],
  };
  // balcony bay: recessed door, projecting slab, solid upstand and steel rail
  M.balc = {
    wall: wallWithHole(2.5, 2.35, 0.08, 0.42, 0.75),
    trim: [
      slabBox(3.0, 0.16, 1.15, 0, 0.02, 0.5, (x, y) => (y < 0.02 ? 0.42 : 1)),
      slabBox(3.0, 0.38, 0.1, 0, 0.29, 1.03, 0.95),
      slabBox(0.1, 0.38, 1.05, -1.45, 0.29, 0.55, 0.9), slabBox(0.1, 0.38, 1.05, 1.45, 0.29, 0.55, 0.9),
      slab(),
    ],
    metal: [
      slabBox(3.02, 0.06, 0.08, 0, 1.08, 1.03, DARK), slabBox(0.06, 0.06, 1.05, -1.47, 1.08, 0.52, DARK), slabBox(0.06, 0.06, 1.05, 1.47, 1.08, 0.52, DARK),
      ...[-1.47, -0.74, 0, 0.74, 1.47].map((x) => bar(0.04, 0.6, x, 0.77, 1.03)),
      ...frame(2.5, 2.35, 0.08, -0.34, 0.08, 2),
    ],
    glass: [plane(2.5, 2.35, 0, 1.255, -0.38)],
  };
  // HIG: balcony with the black cross-braced railing of m12, full-height glazing
  M.hbalc = {
    wall: wallWithHole(2.9, 2.55, 0.08, 0.5, 0.7),
    trim: [slabBox(BAY, 0.22, 1.2, 0, 0.0, 0.52, (x, y) => (y < 0 ? 0.45 : 1)), slabBox(0.22, FH, 0.5, -1.62, FH / 2, 0.18, 0.95)],
    metal: [slabBox(BAY - 0.2, 0.07, 0.07, 0, 1.12, 1.08, DARK), ...frame(2.9, 2.55, 0.08, -0.42, 0.07, 3)],
    glass: [plane(2.9, 2.55, 0, 1.355, -0.46)],
    rail: [plane(BAY - 0.2, 1.0, 0, 0.62, 1.08), plane(1.05, 1.0, 0, 0, 0)],
  };
  M.hbalc.rail[1].rotateY(Math.PI / 2).translate(1.6, 0.62, 0.56);
  // HIG: tall windows
  M.tall = {
    wall: wallWithHole(2.1, 2.3, 0.45),
    trim: [slab(), slabBox(0.2, FH, 0.14, -1.55, FH / 2, 0.05, 0.96)],
    metal: frame(2.1, 2.3, 0.45, -0.22, 0.07, 2),
    glass: [plane(2.1, 2.3, 0, 1.6, -0.26)],
  };
  // HIG: the black bay that runs the full height, small arched-looking window
  M.dark = {
    dwall: wallWithHole(0.8, 1.5, 0.8),
    trim: [slabBox(BAY, 0.12, 0.08, 0, 0, 0.03, 0.9)],
    metal: frame(0.8, 1.5, 0.8, -0.2, 0.06, 0),
    glass: [plane(0.8, 1.5, 0, 1.55, -0.24)],
  };
  M.panel = { wall: [plane(BAY, FH, 0, FH / 2, 0, 1)], trim: [slab()] };
  for (const m of Object.values(M)) if (m.metal) { m.trim.push(...m.metal); delete m.metal; }
  return M;
}

// the X pattern of his HIG railings, as an alpha map
export function railTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    const x = i * 85.3;
    g.beginPath(); g.moveTo(x, 4); g.lineTo(x + 85, 92); g.moveTo(x + 85, 4); g.lineTo(x, 92); g.stroke();
    g.fillRect(x, 0, 6, 96);
  }
  g.fillStyle = '#fff'; g.fillRect(250, 0, 6, 96); g.fillRect(0, 0, 256, 7); g.fillRect(0, 88, 256, 8);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

/* ---------- materials ---------- */
const COMMON_V = `
  uniform float uGather;
  varying vec3 vWp; varying vec3 vWn;
`;
const PROJECT = `
  vec4 wp4 = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp4 = instanceMatrix * wp4;
  #endif
  wp4 = modelMatrix * wp4;
  #ifdef USE_INSTANCING
    // pieces on the newest storeys are still coming in from outside to meet the frame
    if (uGather > 0.001) {
      float base = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).y;
      vec3 nrm = normalize((modelMatrix * vec4(normalize(instanceMatrix[2].xyz), 0.)).xyz);
      wp4.xyz += nrm * uGather * (1. - smoothstep(6., 13., base)) * 0.9;
    }
  #endif
  vWp = wp4.xyz;
  vec3 on = objectNormal;
  #ifdef USE_INSTANCING
    on = mat3(instanceMatrix) * on;
  #endif
  vWn = normalize(mat3(modelMatrix) * on);
  vec4 mvPosition = viewMatrix * wp4;
  gl_Position = projectionMatrix * mvPosition;
`;
const COMMON_F = `
  uniform float uClip;
  varying vec3 vWp; varying vec3 vWn;
  float pvH(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
  float pvN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(pvH(vec3(i,1.)),pvH(vec3(i+vec2(1,0),1.)),f.x), mix(pvH(vec3(i+vec2(0,1),1.)),pvH(vec3(i+1.,1.)),f.x), f.y); }
`;

export function createMaterials(ctx) {
  const { kit } = ctx;
  const gather = { value: 0 }, still = { value: 0 };
  const waits = [];
  const tex = (name, srgb = true) => {
    const u = { value: null };
    waits.push(kit.texture(TEX + name + '.webp', { srgb }).then((t) => { u.value = t; }).catch(() => {}));
    return u;
  };

  // Scanned surface in world space (works for instances), with weathering over the whole facade.
  function surface({ map, tint, size = 2, rough = 0.9, clip = -100, mean = 0.35, vary = 0.1, contrast = 1, double = false, gathers = false }) {
    const mat = new THREE.MeshStandardMaterial({ color: tint, roughness: rough, metalness: 0, vertexColors: true, side: double ? THREE.DoubleSide : THREE.FrontSide });
    const u = { uMap: tex(map), uClip: { value: clip }, uGather: gathers ? gather : still };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = COMMON_V + s.vertexShader.replace('#include <project_vertex>', PROJECT);
      s.fragmentShader = 'uniform sampler2D uMap;\n' + COMMON_F + s.fragmentShader
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vWp.y < uClip) discard;')
        .replace('#include <map_fragment>', `
          vec3 an = abs(vWn);
          vec2 tuv = an.y > .6 ? vWp.xz : vec2(an.x > an.z ? vWp.z : vWp.x, vWp.y);
          vec3 tc = texture2D(uMap, tuv / ${size.toFixed(3)}).rgb;
          tc = max(vec3(0.), 1. + (tc / ${mean.toFixed(3)} - 1.) * ${contrast.toFixed(2)});
          diffuseColor.rgb *= tc;
          // flat to flat drift, broad stains, rain streaks, damp foot
          vec3 cell = floor(vec3(vWp.x / 6.3, (vWp.y - .02) / 3.0, vWp.z / 6.3));
          float h = pvH(cell);
          diffuseColor.rgb *= 1. + (h - .5) * ${(vary * 2).toFixed(3)};
          float st = pvN(tuv * .11) * .6 + pvN(tuv * .47) * .4;
          float streak = smoothstep(.45, .9, pvN(vec2(tuv.x * 2.4, tuv.y * .09)));
          diffuseColor.rgb *= mix(.76, 1.1, st) * (1. - .17 * streak * (an.y > .6 ? 0. : 1.));
          diffuseColor.rgb *= mix(.55, 1., smoothstep(0., 2.6, vWp.y + pvN(tuv * 1.3) * .9));
        `);
    };
    mat.customProgramCacheKey = () => `pv-surf-${map}-${size}-${mean}-${vary}-${contrast}`;
    return mat;
  }

  // flat colour (frames, rails, trim) that obeys the same clip and gather
  function flat({ color, rough = 0.6, metal = 0, clip = -100, map = null, double = false }) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, vertexColors: true, side: double ? THREE.DoubleSide : THREE.FrontSide });
    if (map) { mat.alphaMap = map; mat.alphaTest = 0.4; }
    const u = { uClip: { value: clip }, uGather: gather };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = COMMON_V + s.vertexShader.replace('#include <project_vertex>', PROJECT);
      s.fragmentShader = COMMON_F + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vWp.y < uClip) discard;');
    };
    mat.customProgramCacheKey = () => `pv-flat-${map ? 'a' : 'o'}`;
    return mat;
  }

  // Window glass: dark room behind, curtains that differ from flat to flat, a few lamps lit.
  const lamps = { uLamps: { value: 0.35 }, uSwitch: { value: new THREE.Vector2(-1, 0) } };
  function glass({ clip = -100 } = {}) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, envMapIntensity: 2.6 });
    const u = { uClip: { value: clip }, uGather: gather, ...lamps };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = 'varying vec2 vQ; varying float vSeed;\n' + COMMON_V + s.vertexShader.replace('#include <project_vertex>', PROJECT + `
        vQ = uv; vSeed = 0.5;
        #ifdef USE_INSTANCING
          vec3 o = instanceMatrix[3].xyz;
          vSeed = fract(sin(dot(o, vec3(12.9898,78.233,37.719))) * 43758.5453);
        #endif`);
      s.fragmentShader = 'uniform float uLamps; uniform vec2 uSwitch; varying vec2 vQ; varying float vSeed;\n' + COMMON_F + s.fragmentShader
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vWp.y < uClip) discard;')
        .replace('#include <map_fragment>', `
          float r1 = fract(vSeed * 7.13), r2 = fract(vSeed * 31.7), r3 = fract(vSeed * 113.3);
          vec3 room = mix(vec3(.012,.016,.018), vec3(.05,.052,.05), vQ.y * .6 + r2 * .5);
          vec3 cloth = r1 < .34 ? vec3(.34,.30,.23) : r1 < .56 ? vec3(.42,.42,.39) : r1 < .72 ? vec3(.17,.055,.04) : r1 < .86 ? vec3(.07,.13,.13) : vec3(.3,.18,.06);
          float open = r2 * .55;
          float edge = vQ.x < .5 ? vQ.x : 1. - vQ.x;
          float isCloth = step(edge, open * .7) * step(.18, r3);
          if (r3 > .9) isCloth = step(1. - vQ.y, .25 + r2 * .5); // a blind
          float fold = .72 + .28 * sin(vQ.x * 70. + sin(vQ.x * 23.) * 2.);
          diffuseColor.rgb = mix(room, cloth * fold * .75, isCloth);
          diffuseColor.rgb *= mix(.55, 1., smoothstep(1., .8, vQ.y)); // shade under the head of the reveal
        `)
        .replace('#include <emissivemap_fragment>', `
          float lit = step(1. - uLamps * .3, fract(vSeed * 3.77));
          if (abs(vSeed - uSwitch.x) < .004) lit = mix(lit, 1. - lit, uSwitch.y);
          totalEmissiveRadiance += vec3(1.0,.56,.22) * lit * mix(.28, 1.0, isCloth) * (.45 + .7 * fract(vSeed * 17.)) * (.8 + .2 * vQ.y);
        `);
    };
    mat.customProgramCacheKey = () => 'pv-glass';
    return mat;
  }

  return { surface, flat, glass, gather, lamps, ready: () => Promise.all(waits) };
}
