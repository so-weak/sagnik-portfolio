// Builders shared by the Hiraeth and visualisation chapters.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// spec: key -> [sharedName | null, tint, material properties]. Always our own copy.
export async function materials(mats, spec) {
  const out = {};
  for (const [key, [name, tint, props]] of Object.entries(spec)) {
    const p = { vertexColors: true, ...props };
    if (p.color !== undefined) p.color = new THREE.Color(p.color);
    if (p.emissive !== undefined) p.emissive = new THREE.Color(p.emissive);
    let m;
    if (name) {
      m = await mats.make(name);
      if (tint !== null) m.userData.uniforms?.uTint.value.set(tint);
      Object.assign(m, p);
    } else m = new THREE.MeshStandardMaterial(p);
    out[key] = m;
  }
  return out;
}

// Collects geometry per (layer, material), bakes soft occlusion into vertex colours, merges.
export class Builder {
  constructor(bake) {
    this.bake = bake;
    this.buckets = new Map();
    this.layer = 'main';
  }

  add(key, geo, layer = this.layer) {
    const g = geo;
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c = [1, 1, 1];
    for (let i = 0; i < p.count; i++) {
      c[0] = c[1] = c[2] = 1;
      this.bake(p.getX(i), p.getY(i), p.getZ(i), c, key, g.attributes.normal, i);
      col.set(c, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const k = layer + '|' + key;
    if (!this.buckets.has(k)) this.buckets.set(k, []);
    this.buckets.get(k).push(g);
    return g;
  }

  // box by its extents; long sides are subdivided so the baked light and the plan fold can act on them
  box(key, x0, x1, y0, y1, z0, z1, layer) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    const n = (v, s, max) => Math.max(1, Math.min(max, Math.ceil(v / s)));
    const g = new THREE.BoxGeometry(w, h, d, n(w, 1.6, 12), n(h, 0.55, 8), n(d, 1.6, 30));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return this.add(key, g, layer);
  }

  // cylinder from a to b
  rod(key, a, b, r, layer, seg = 10) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(r, r, len, seg, Math.max(1, Math.ceil(len / 1.5)), false);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    g.applyQuaternion(q);
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    return this.add(key, g, layer);
  }

  tube(key, pts, r, layer, seg = 6) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    return this.add(key, new THREE.TubeGeometry(curve, pts.length * 6, r, seg), layer);
  }

  build(kit, mats) {
    const layers = {};
    for (const [k, list] of this.buckets) {
      const [layer, key] = k.split('|');
      if (!layers[layer]) { layers[layer] = new THREE.Group(); layers[layer].name = layer; }
      const geo = kit.merge(list);
      list.forEach((g) => g.dispose());
      const m = new THREE.Mesh(geo, mats[key]);
      m.name = k;
      m.castShadow = !mats[key].transparent;
      m.receiveShadow = true;
      layers[layer].add(m);
    }
    return layers;
  }
}

export function canvasTex(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// soft additive light (shafts, spill, halos) and soft shadow (contact occlusion)
export function glowMat(map, color, opacity, add = true) {
  return new THREE.MeshBasicMaterial({
    map, color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: !add,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

// a quad from four corners (uv 0,0 / 1,0 / 1,1 / 0,1)
export function quad(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

// thin drawing annotation, Jost Light
export function label(text, h = 0.55) {
  const px = 64;
  const probe = document.createElement('canvas').getContext('2d');
  const font = `300 ${px}px Jost, "Century Gothic", Futura, sans-serif`;
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + 16;
  const tex = canvasTex(w, px * 1.5, (g) => {
    g.font = font;
    g.fillStyle = '#000';
    g.textBaseline = 'middle';
        g.fillText(text, 8, px * 0.7);
    g.fillRect(8, px * 1.32, w - 16, 2);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  s.scale.set((h * 1.5 * w) / (px * 1.5), h * 1.5, 1);
  s.center.set(0, 0);
  s.renderOrder = 10;
  return s;
}

// ---------- pictures shown in their own colours, and the framing both chapters agree on ----------
export const TAN = Math.tan((25 * Math.PI) / 180); // half of the 50 degree lens used on pictures
// sheet crops in pixels of the 1600 x 900 sheet: [x0, y0, x1, y1]
export const STILL = [142, 150, 1553, 840];
// camera distance at which a w x h picture covers a screen of the given aspect
export const fit = (w, h, aspect) => Math.min(w / (2 * TAN * aspect), h / (2 * TAN)) * 0.95;
export const STILL_FOCUS = 0.47; // the part of the still life a portrait screen keeps, 0 left .. 1 right
export const screenAspect = () => window.innerWidth / Math.max(1, window.innerHeight);

export const gradeUniforms = () => ({ uExp: { value: 1 }, uMono: { value: new THREE.Vector3(1, 1, 1) }, uMonoAmt: { value: 0 }, uCon: { value: 0 }, uTint: { value: new THREE.Vector3() } });
export const setGrade = (g, s) => {
  g.uExp.value = s.exposure; g.uMonoAmt.value = s.monoAmt; g.uCon.value = s.contrast;
  g.uMono.value.fromArray(s.mono); g.uTint.value.fromArray(s.shadowTint);
};
// undo, ahead of time, what the lens and grade will do to the picture (map must be loaded with srgb: false)
export const trueColour = (map, grade) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, uPop: { value: 1 }, ...grade },
  vertexShader: 'attribute vec3 aFlat; uniform float uPop; varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(mix(aFlat,position,uPop),1.); }',
  fragmentShader: `uniform sampler2D map; uniform float uExp,uMonoAmt,uCon; uniform vec3 uMono,uTint; varying vec2 v;
    void main(){
      vec3 y=pow(min(texture2D(map,v).rgb, vec3(.965)), vec3(2.2));
      vec3 x=y;
      for(int i=0;i<4;i++) x-=(mix(x,x*x*(3.-2.*x),uCon)-y)/(1.-uCon+uCon*6.*x*(1.-x));
      vec3 c=x; float l=dot(c,vec3(.2126,.7152,.0722));
      for(int i=0;i<4;i++){ c=max((x-uMonoAmt*l*uMono-uTint*(1.-l))/(1.-uMonoAmt), vec3(0.)); l=dot(c,vec3(.2126,.7152,.0722)); }
      vec3 A=2.43*c-2.51, B=.59*c-.03, C=.14*c;
      gl_FragColor=vec4((-B-sqrt(max(B*B-4.*A*C,0.)))/(2.*A)/(uExp*.95), 1.);
    }`,
});

// a plane showing one crop of a sheet; depth(u, v) in -1 (near) .. 1 (far) pushes points along the
// sight lines from a viewpoint `eye` in front, so it looks untouched from there and has parallax elsewhere
export function picturePlane(w, h, crop, { depth, eye = 8, seg = 1, u0 = 0, u1 = 1 } = {}) {
  const g = new THREE.PlaneGeometry(w * (u1 - u0), h, depth ? Math.round(seg * (u1 - u0)) : 1, depth ? Math.round(seg * 0.7) : 1);
  g.translate(w * ((u0 + u1) / 2 - 0.5), 0, 0);
  const uv = g.attributes.uv, p = g.attributes.position;
  const [x0, y0, x1, y1] = crop;
  if (depth) g.setAttribute('aFlat', p.clone()); // where it lies before the depth is let in
  for (let i = 0; i < uv.count; i++) {
    const u = u0 + uv.getX(i) * (u1 - u0), v = uv.getY(i);
    uv.setXY(i, (x0 + (x1 - x0) * u) / 1600, 1 - (y0 + (y1 - y0) * (1 - v)) / 900);
    if (depth) {
      const d = depth(u, 1 - v), s = 1 + d * (d > 0 ? 0.18 : 0.11);
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, eye * (1 - s));
    }
  }
  return g;
}
// the state both sides of the cut share
export const pictureState = (P) => ({ ...P.daylight, shaft: 0, bloom: 0.08, bloomTh: 2.8, monoAmt: 0.03, contrast: 0.12, vignette: 0.1, grain: 0.018, mist: 0, fogDensity: 0.002, sunInt: 1.8, hemiInt: 1.2, exposure: 1.0 });

// ---------- the brass jali both chapters meet at: one pattern, one scale, one light ----------
export const JALI = { tile: 1.2, w: 6.4, h: 4.4, y: 2.0, dist: 3.2 };
// the pattern of one tile as bars [x0, y0, x1, y1, width]; the far edges are the neighbour's
const BARS = (() => {
  const out = [];
  const line = (w, ...pts) => { for (let i = 1; i < pts.length; i++) out.push([...pts[i - 1], ...pts[i], w]); };
  line(46, [0, 0], [1, 0]); line(46, [0, 0], [0, 1]);
  line(20, [0, 0], [1, 1]); line(20, [1, 0], [0, 1]);
  line(30, [0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5], [0.5, 0]);
  line(20, [0.5, 0.24], [0.76, 0.5], [0.5, 0.76], [0.24, 0.5], [0.5, 0.24]);
  line(14, [0.25, 0], [0.25, 0.25], [0, 0.25]); line(14, [0.75, 0], [0.75, 0.25], [1, 0.25]);
  line(14, [0.25, 1], [0.25, 0.75], [0, 0.75]); line(14, [0.75, 1], [0.75, 0.75], [1, 0.75]);
  return out.map(([a, b, c, d, w]) => [a, b, c, d, w / 512]);
})();

// what polished metal and glass see: a warm evening sky, the low sun, the screen and the lit rooms
let surroundings = null;
export function courtEnv(renderer) {
  if (surroundings) return surroundings;
  const scene = new THREE.Scene();
  const sky = new THREE.SphereGeometry(40, 48, 32);
  const p = sky.attributes.position, col = [], c = new THREE.Color();
  const stops = [[-1, 0x2a1d12], [-0.15, 0x8a6a45], [0, 0xf0c690], [0.18, 0xd9c6ac], [0.6, 0x6f86ad], [1, 0x3d5580]].map(([y, h]) => [y, new THREE.Color(h)]);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 40;
    let k = 1; while (k < stops.length - 1 && y > stops[k][0]) k++;
    c.copy(stops[k - 1][1]).lerp(stops[k][1], THREE.MathUtils.clamp((y - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]), 0, 1));
    col.push(c.r, c.g, c.b);
  }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  scene.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const card = (hex, k, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m);
  };
  card(0xffb45a, 30, 4, 4, -28, 15, -9); // the sun, low on the left
  for (let z = -30; z <= 30; z += 6) card(0x3b2a12, 1, 2.2, 9, -20, 1, z);
  for (let z = -24; z <= 24; z += 8) card(0xffc474, 2.2, 3, 6, 22, 1, z);
  card(0xfff1d8, 2.5, 30, 3, 4, 6, 30);
  const gen = new THREE.PMREMGenerator(renderer);
  const out = gen.fromScene(scene, 0.015).texture;
  gen.dispose();
  return (surroundings = out);
}

// aged brass; turn = how far the chapter's view is turned from the courtyard's
export function jaliMaterial(renderer, turn = 0) {
  const R = (() => { let a = 7; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
  const blotches = (base, tones, n) => (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < n; i++) {
      const x = R() * s, y = R() * s, r = 3 + R() * R() * 60, t = tones[i % tones.length];
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${t},${0.12 + R() * 0.3})`); gr.addColorStop(1, `rgba(${t},0)`);
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${tones[i % tones.length]},${R() * 0.25})`; g.fillRect(R() * s, R() * s, 1 + R() * 2, 1); }
  };
  const map = canvasTex(512, 512, blotches('#a58a5c', ['92,70,40', '196,172,120', '80,82,60', '120,96,62'], 700), { repeat: true });
  const rough = canvasTex(512, 512, blotches('#bcbcbc', ['255,255,255', '90,90,90'], 600), { srgb: false, repeat: true });
  const m = new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: 0.42, metalness: 0.95, emissive: 0x0d0802, envMap: courtEnv(renderer), envMapIntensity: 1.25, shadowSide: THREE.DoubleSide });
  m.envMapRotation.y = turn;
  m.userData.mask = canvasTex(512, 512, (g, s) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#fff'; g.lineCap = 'square';
    for (const [x0, y0, x1, y1, w] of BARS) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) {
      g.lineWidth = w * s; g.beginPath(); g.moveTo((x0 + dx) * s, (y0 + dy) * s); g.lineTo((x1 + dx) * s, (y1 + dy) * s); g.stroke();
    }
  }, { srgb: false, repeat: true });
  return m;
}

// a flat piece of screen in solid bars, the pattern laid out in metres from (0, 0) so neighbours meet
export function jaliPanel(mat, x0, x1, y0, y1) {
  const T = JALI.tile, parts = [];
  const bar = (ax, ay, bx, by, w) => { // clipped to the panel
    let t0 = 0, t1 = 1;
    for (const [p, q] of [[ax - bx, ax - x0], [bx - ax, x1 - ax], [ay - by, ay - y0], [by - ay, y1 - ay]]) {
      if (Math.abs(p) < 1e-6) { if (q < -1e-6) return; continue; }
      const t = q / p;
      if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    }
    if (t1 - t0 < 1e-3) return;
    const len = Math.hypot(bx - ax, by - ay) * (t1 - t0), tm = (t0 + t1) / 2;
    const g = new THREE.BoxGeometry(len + w * 0.6, w, 0.03 + w * 0.62); // wider bars stand prouder
    g.setIndex([...g.index.array].slice(12, 30)); // the two long sides and the face: the rest is never seen
    g.rotateZ(Math.atan2(by - ay, bx - ax));
    g.translate(ax + (bx - ax) * tm, ay + (by - ay) * tm, -0.04);
    parts.push(g);
  };
  for (let i = Math.floor(x0 / T + 0.5); (i - 0.5) * T <= x1; i++) for (let j = Math.floor(y0 / T + 0.5); (j - 0.5) * T <= y1; j++) {
    const ox = (i - 0.5) * T, oy = (j - 0.5) * T;
    for (const [a, b, c, d, w] of BARS) bar(ox + a * T, oy + (1 - b) * T, ox + c * T, oy + (1 - d) * T, w * T);
  }
  const g = mergeGeometries(parts);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 2.3 + pos.getZ(i), pos.getY(i) / 2.3 + pos.getZ(i));
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  const group = new THREE.Group();
  group.add(m);
  return group;
}
// two leaves that slide apart, centred on the group's origin, facing +z, and the warm light behind them
export function jaliScreen(mat) {
  const group = new THREE.Group();
  const hw = JALI.w / 2, hh = JALI.h / 2;
  const edge = mat;
  const leaves = [-1, 1].map((s) => {
    const leaf = jaliPanel(mat, Math.min(0, s * hw), Math.max(0, s * hw), -hh, hh);
    for (const [w, h, x, y] of [[0.09, JALI.h, s * 0.046, 0], [0.09, JALI.h, s * (hw - 0.046), 0], [hw, 0.09, s * hw / 2, hh - 0.046], [hw, 0.09, s * hw / 2, -hh + 0.046]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), edge);
      bar.position.set(x, y, -0.035);
      leaf.add(bar);
    }
    group.add(leaf);
    return leaf;
  });
  const warm = canvasTex(256, 176, (g, w, h) => {
    const r = g.createRadialGradient(w * 0.3, h * 0.32, 4, w * 0.45, h * 0.5, w * 0.75);
    r.addColorStop(0, '#fff0cd'); r.addColorStop(0.4, '#d79f58'); r.addColorStop(1, '#4b3218');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(JALI.w, JALI.h), new THREE.MeshBasicMaterial({ map: warm, transparent: true, fog: false }));
  glow.position.z = -0.16;
  group.add(glow);
  return { group, leaves, glow };
}
// the light on the screen; az is where the sun stands in the chapter's own directions
export const jaliState = (P, az) => ({ ...P.evening, sunAz: az, sunEl: 27, sunColor: [1.0, 0.72, 0.44], sunInt: 6.6, hemiSky: [0.52, 0.62, 0.9], hemiGround: [0.55, 0.42, 0.28], hemiInt: 0.8, envInt: 0.28, fogColor: [0.86, 0.66, 0.44], fogDensity: 0.0032, mist: 0.001, floorY: 0, glow: 0.3, shaft: 0.3, bloom: 0.16, bloomTh: 1.5, contrast: 0.34, monoAmt: 0.06, mono: [1.06, 0.99, 0.9], shadowTint: [0.004, 0.008, 0.026], exposure: 1.0, vignette: 0.26, grain: 0.022 });
