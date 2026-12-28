// The drawing kit every model is built with. See docs/DESIGN.md section 5.
import * as THREE from 'three';
import { THEMES, hexToVec3 } from './engine/themes.js';
import { createPaperTexture } from './engine/paper.js';
import * as S from './engine/shaders.js';

const COLOR_KEYS = ['paper', 'edge', 'ink', 'accent', 'gold', 'shade'];
const UNIFORM_NAME = { paper: 'uPaper', edge: 'uEdge', ink: 'uInk', accent: 'uAccent', gold: 'uGold', shade: 'uShade' };

// Uniforms shared by everything that is drawn. One per page.
export function createGlobals() {
  const u = {
    uPaperTex: { value: createPaperTexture() },
    uRes: { value: new THREE.Vector2(1, 1) },
    uDpr: { value: 1 },
    uTime: { value: 0 },
    uBoil: { value: 0 },
    uLineScale: { value: 1 },
    uFogNear: { value: 90 },
    uFogFar: { value: 220 },
    uNear: { value: 0.3 },
    uHeight: { value: 0 },
    uTones: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) },
  };
  for (const k of COLOR_KEYS) u[UNIFORM_NAME[k]] = { value: new THREE.Vector3() };
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const globals = {
    uniforms: u,
    theme: 'vellum',
    setTheme(from, to = from, t = 0) {
      const A = THEMES[from] || THEMES.vellum, B = THEMES[to] || A;
      const mix = (ha, hb, out) => out.copy(hexToVec3(ha, a)).lerp(hexToVec3(hb, b), t);
      for (const k of COLOR_KEYS) mix(A[k], B[k], u[UNIFORM_NAME[k]].value);
      for (let i = 0; i < 9; i++) mix(A.tones[i], B.tones[i], u.uTones.value[i]);
      u.uHeight.value = A.height + (B.height - A.height) * t;
      globals.theme = t < 0.5 ? from : to;
    },
    setSize(w, h, dpr) {
      u.uRes.value.set(Math.floor(w * dpr), Math.floor(h * dpr));
      u.uDpr.value = dpr;
    },
  };
  globals.setTheme('vellum');
  return globals;
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-9)); return t * t * (3 - 2 * t); };
const ease = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
function rand(seed = 1) {
  let a = (Math.floor(seed * 9973) + 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// the quill: a strip of four spans, expanded in the vertex shader
const STRIP_POS = [], STRIP_IDX = [];
for (let i = 0; i <= 4; i++) STRIP_POS.push(i / 4, -1, 0, i / 4, 1, 0);
for (let i = 0; i < 4; i++) { const k = i * 2; STRIP_IDX.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }

class Part {
  constructor(kit, name, opts) {
    this.name = name;
    this.opts = { width: 1.2, shadow: true, ...opts };
    this.group = new THREE.Group();
    this.group.name = name;
    this.kit = kit;
    this._pos = []; this._nor = []; this._face = []; this._tone = [];
    this._eA = []; this._eB = []; this._eN1 = []; this._eN2 = []; this._eInfo = [];
    this._rand = rand(hashString(name) + kit._serial++);
    this.built = false;
    this._u = {
      uDraw: { value: 1 }, uFill: { value: 1 }, uTint: { value: 0 }, uGhost: { value: 0 },
      uWidth: { value: this.opts.width },
    };
  }

  get draw() { return this._u.uDraw.value; }
  set draw(v) { this._u.uDraw.value = clamp(v); this._sync(); }
  get fill() { return this._u.uFill.value; }
  set fill(v) { this._u.uFill.value = clamp(v); this._sync(); }
  get tint() { return this._u.uTint.value; }
  set tint(v) { this._u.uTint.value = clamp(v); }
  get ghost() { return this._u.uGhost.value; }
  set ghost(v) { this._u.uGhost.value = clamp(v); }

  _sync() {
    const fill = this._u.uFill.value > 0.002;
    if (this.surface) this.surface.visible = fill;
    if (this.wash) this.wash.visible = fill;
    if (this.shadow) this.shadow.visible = fill;
    if (this.edges) this.edges.visible = this._u.uDraw.value > 0.002;
  }

  box(w, h, d, x = 0, y = 0, z = 0, opts = {}) {
    return this._prim(new THREE.BoxGeometry(w, h, d), h, x, y, z, opts, 1, 30);
  }

  cyl(rTop, rBottom, h, segments, x = 0, y = 0, z = 0, opts = {}) {
    const seg = Math.max(3, segments | 0 || 16);
    return this._prim(new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, false), h, x, y, z, opts, seg <= 6 ? 0.7 : 0, 33);
  }

  extrude(poly, h, x = 0, y = 0, z = 0, opts = {}) {
    const pts = poly.map((p) => new THREE.Vector2(p[0], p[1]));
    if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-5) pts.pop();
    if (pts.length < 3) return this;
    // counter-clockwise in (x,z) so the windings below face outward
    if (THREE.ShapeUtils.area(pts) < 0) pts.reverse();
    const tris = THREE.ShapeUtils.triangulateShape(pts, []);
    const P = [];
    for (const [i, j, k] of tris) {
      const a = pts[i], b = pts[j], c = pts[k];
      // cap winding: CCW in (x,z) faces -y, so flip the top
      P.push(a.x, h, a.y, c.x, h, c.y, b.x, h, b.y);
      P.push(a.x, 0, a.y, b.x, 0, b.y, c.x, 0, c.y);
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      P.push(a.x, 0, a.y, b.x, h, b.y, b.x, 0, b.y);
      P.push(a.x, 0, a.y, a.x, h, a.y, b.x, h, b.y);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    return this._add(g, compose(x, y, z, opts), opts, 1, 30);
  }

  beam(from, to, w, h, opts = {}) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-5) return this;
    dir.divideScalar(len);
    const side = new THREE.Vector3(0, 1, 0).cross(dir);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0); else side.normalize();
    const up = dir.clone().cross(side);
    const m = new THREE.Matrix4().makeBasis(side, up, dir).setPosition(a.add(b).multiplyScalar(0.5));
    return this._add(new THREE.BoxGeometry(w, h ?? w, len), m, opts, 1, 30);
  }

  tube(points, radius = 0.1, opts = {}) {
    if (!points || points.length < 2) return this;
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), !!opts.closed, 'centripetal');
    const n = points.length === 2 ? 1 : Math.min(72, (points.length - 1) * 8);
    const g = new THREE.TubeGeometry(curve, n, radius, radius > 0.3 ? 10 : 7, !!opts.closed);
    return this._add(g, compose(0, 0, 0, opts), opts, 0, 40);
  }

  geo(geometry, matrix = null, opts = {}) {
    return this._add(geometry.clone(), matrix, opts, 0, opts.angle ?? 30);
  }

  line(points, opts = {}) {
    if (!points || points.length < 2) return this;
    const n = opts.closed ? points.length : points.length - 1;
    const over = points.length <= 5 ? 1 : 0;
    for (let i = 0; i < n; i++) this._edge(points[i], points[(i + 1) % points.length], null, null, over, 0);
    return this;
  }

  circle(r, x = 0, y = 0, z = 0, opts = {}) {
    const axis = opts.axis || 'y';
    const arc = opts.arc ?? Math.PI * 2;
    const [a0, a1] = Array.isArray(arc) ? arc : [0, arc];
    const n = Math.max(8, Math.ceil(clamp(r * 14, 28, 96) * Math.abs(a1 - a0) / (Math.PI * 2)));
    const at = (a) => {
      const c = Math.cos(a) * r, s = Math.sin(a) * r;
      return axis === 'x' ? [x, y + s, z + c] : axis === 'z' ? [x + c, y + s, z] : [x + c, y, z + s];
    };
    for (let i = 0; i < n; i++) this._edge(at(a0 + ((a1 - a0) * i) / n), at(a0 + ((a1 - a0) * (i + 1)) / n), null, null, 0, 0);
    return this;
  }

  _prim(g, h, x, y, z, opts, overshoot, angle) {
    const m = compose(x, y, z, opts).multiply(new THREE.Matrix4().makeTranslation(0, h / 2, 0));
    return this._add(g, m, opts, overshoot, angle);
  }

  _add(input, matrix, opts, overshoot, angle) {
    const tone = clamp(opts.tone ?? 0, 0, 8);
    const g = input.index ? input.toNonIndexed() : input;
    if (matrix) g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position.array, nr = g.attributes.normal.array;
    const flip = matrix ? matrix.determinant() < 0 : false;
    const soft = Math.cos(THREE.MathUtils.degToRad(angle));
    const edges = opts.edges !== false;
    const map = new Map();
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(), T = new THREE.Vector3();
    const ids = new Map();
    const id = (v) => {
      const key = `${Math.round(v.x * 2000)},${Math.round(v.y * 2000)},${Math.round(v.z * 2000)}`;
      let i = ids.get(key);
      if (i === undefined) ids.set(key, (i = ids.size));
      return i;
    };
    for (let i = 0; i + 8 < p.length; i += 9) {
      const order = flip ? [0, 6, 3] : [0, 3, 6];
      A.fromArray(p, i + order[0]); B.fromArray(p, i + order[1]); C.fromArray(p, i + order[2]);
      N.subVectors(B, A).cross(T.subVectors(C, A));
      if (N.lengthSq() < 1e-12) continue;
      N.normalize();
      for (const o of order) {
        this._pos.push(p[i + o], p[i + o + 1], p[i + o + 2]);
        this._nor.push(nr[i + o], nr[i + o + 1], nr[i + o + 2]);
        this._face.push(N.x, N.y, N.z);
        this._tone.push(tone);
      }
      if (!edges) continue;
      const vs = [A.clone(), B.clone(), C.clone()];
      const vi = vs.map(id);
      const n = N.clone();
      for (let e = 0; e < 3; e++) {
        const i0 = vi[e], i1 = vi[(e + 1) % 3];
        if (i0 === i1) continue;
        const key = i0 < i1 ? i0 * 1e7 + i1 : i1 * 1e7 + i0;
        const rec = map.get(key);
        if (rec) { rec.n2 = n; rec.count++; } else map.set(key, { a: vs[e], b: vs[(e + 1) % 3], n1: n, n2: null, count: 1 });
      }
    }
    for (const e of map.values()) {
      if (!e.n2) { this._edge(e.a.toArray(), e.b.toArray(), null, null, overshoot, 0); continue; }
      const d = e.n1.dot(e.n2);
      if (d < soft) this._edge(e.a.toArray(), e.b.toArray(), e.n1, e.n2, overshoot, 0);
      else if (d < 0.9995) this._edge(e.a.toArray(), e.b.toArray(), e.n1, e.n2, 0, 1); // silhouette only
    }
    return this;
  }

  _edge(a, b, n1, n2, overshoot, type) {
    this._eA.push(a[0], a[1], a[2]);
    this._eB.push(b[0], b[1], b[2]);
    this._eN1.push(n1 ? n1.x : 0, n1 ? n1.y : 0, n1 ? n1.z : 0);
    this._eN2.push(n2 ? n2.x : 0, n2 ? n2.y : 0, n2 ? n2.z : 0);
    this._eInfo.push(0, this._rand(), overshoot, type);
  }

  build() {
    if (this.built) return this;
    this.built = true;
    const kit = this.kit, G = kit.globals.uniforms, U = this._u;
    const mat = (vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms: { ...G, ...U, uGround: kit.ground }, ...extra,
    });

    if (this._pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this._pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this._nor, 3));
      g.setAttribute('aFace', new THREE.Float32BufferAttribute(this._face, 3));
      g.setAttribute('aTone', new THREE.Float32BufferAttribute(this._tone, 1));
      g.computeBoundingSphere();
      this.surface = new THREE.Mesh(g, mat(S.SURFACE_VERT, S.SURFACE_FRAG, {
        side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
      }));
      this.group.add(this.surface);
      if (this._tone.some((t) => t >= 3 && t !== 7)) {
        this.wash = new THREE.Mesh(g, mat(S.WASH_VERT, S.WASH_FRAG, { side: THREE.DoubleSide, depthWrite: false }));
        this.wash.renderOrder = -1;
        this.group.add(this.wash);
      }
      if (this.opts.shadow) {
        this.shadow = new THREE.Mesh(g, mat(S.SHADOW_VERT, S.SHADOW_FRAG, {
          side: THREE.DoubleSide, depthWrite: false, alphaToCoverage: true,
          // coverage from alpha, but leave the canvas itself opaque
          blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
          blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
        }));
        this.shadow.renderOrder = 1;
        this.shadow.frustumCulled = false;
        this.group.add(this.shadow);
      }
    }

    const count = this._eInfo.length / 4;
    if (count) {
      // draw order: from the ground up, with some disorder, like a hand working
      let lo = Infinity, hi = -Infinity;
      const mid = (i) => (this._eA[i * 3 + 1] + this._eB[i * 3 + 1]) / 2;
      for (let i = 0; i < count; i++) { lo = Math.min(lo, mid(i)); hi = Math.max(hi, mid(i)); }
      const r = rand(count);
      for (let i = 0; i < count; i++) this._eInfo[i * 4] = 0.68 * ((mid(i) - lo) / (hi - lo || 1)) + 0.32 * r();
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(STRIP_POS, 3));
      g.setIndex(STRIP_IDX);
      const inst = (name, arr, n) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(arr), n));
      inst('aA', this._eA, 3); inst('aB', this._eB, 3); inst('aN1', this._eN1, 3); inst('aN2', this._eN2, 3); inst('aInfo', this._eInfo, 4);
      g.instanceCount = count;
      const box = new THREE.Box3();
      const v = new THREE.Vector3();
      for (let i = 0; i < count; i++) {
        box.expandByPoint(v.fromArray(this._eA, i * 3));
        box.expandByPoint(v.fromArray(this._eB, i * 3));
      }
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      g.boundingSphere.radius += 1;
      this.edges = new THREE.Mesh(g, mat(S.EDGE_VERT, S.EDGE_FRAG, {
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      }));
      this.edges.renderOrder = 2;
      this.group.add(this.edges);
    }
    this.segments = count;
    this.triangles = this._pos.length / 9;
    this._pos = this._nor = this._face = this._tone = null;
    this._eA = this._eB = this._eN1 = this._eN2 = this._eInfo = null;
    this._sync();
    return this;
  }
}

function hashString(s) {
  let h = 7;
  for (let i = 0; i < String(s).length; i++) h = (h * 31 + String(s).charCodeAt(i)) % 100003;
  return h;
}

function compose(x, y, z, opts) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(opts.rx || 0, opts.ry || 0, opts.rz || 0));
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
}

export function createKit({ globals, ground = 0 } = {}) {
  const kit = {
    THREE,
    globals: globals || createGlobals(),
    ground: { value: ground }, // world y of the table this model stands on
    parts: [],
    _serial: 0,
    rand, clamp, lerp, smooth, ease,
    part(name, opts = {}) {
      const p = new Part(kit, name, opts);
      kit.parts.push(p);
      return p;
    },
  };
  return kit;
}
