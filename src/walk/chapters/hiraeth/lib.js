// Builders shared by the Hiraeth and visualisation chapters.
import * as THREE from 'three';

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
export function jaliMaterial() {
  const map = canvasTex(512, 512, (g, s) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#fff'; g.lineCap = 'square';
    const line = (w, ...pts) => { g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s))); g.stroke(); };
    line(46, [0, 0], [1, 0], [1, 1], [0, 1], [0, 0]);
    line(20, [0, 0], [1, 1]); line(20, [1, 0], [0, 1]);
    line(30, [0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5], [0.5, 0]);
    line(20, [0.5, 0.24], [0.76, 0.5], [0.5, 0.76], [0.24, 0.5], [0.5, 0.24]);
    line(14, [0.25, 0], [0.25, 0.25], [0, 0.25]); line(14, [0.75, 0], [0.75, 0.25], [1, 0.25]);
    line(14, [0.25, 1], [0.25, 0.75], [0, 0.75]); line(14, [0.75, 1], [0.75, 0.75], [1, 0.75]);
  }, { srgb: false, repeat: true });
  return new THREE.MeshStandardMaterial({ color: 0xc79a48, metalness: 0.55, roughness: 0.36, emissive: 0x4a300a, alphaMap: map, alphaTest: 0.5, side: THREE.DoubleSide });
}
// a flat piece of screen, the pattern laid out in metres from (0, 0) so neighbours meet
export function jaliPanel(mat, x0, x1, y0, y1) {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / JALI.tile + 0.5, p.getY(i) / JALI.tile + 0.5);
  const group = new THREE.Group();
  for (const z of [0, -0.07]) {
    const m = new THREE.Mesh(g, mat);
    m.position.z = z;
    m.castShadow = z < 0; m.receiveShadow = true;
    group.add(m);
  }
  return group;
}
// two leaves that slide apart, centred on the group's origin, facing +z, and the warm light behind them
export function jaliScreen(mat) {
  const group = new THREE.Group();
  const hw = JALI.w / 2, hh = JALI.h / 2;
  const edge = new THREE.MeshStandardMaterial({ color: 0x9a7432, metalness: 0.6, roughness: 0.3, emissive: 0x241704 });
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
export const jaliState = (P, az) => ({ ...P.evening, sunAz: az, sunEl: 31, sunColor: [1.0, 0.76, 0.46], sunInt: 4.6, hemiSky: [0.74, 0.76, 0.9], hemiGround: [0.55, 0.4, 0.25], hemiInt: 1.05, envInt: 0.45, fogColor: [0.84, 0.7, 0.52], fogDensity: 0.004, mist: 0.001, floorY: 0, glow: 0.3, shaft: 0.35, bloom: 0.14, bloomTh: 1.4, contrast: 0.32, monoAmt: 0.0, exposure: 1.02, vignette: 0.24, grain: 0.022 });
