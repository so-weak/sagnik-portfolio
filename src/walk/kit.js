// WALK kit (ENGINE). Shared builders for every chapter; reach them through ctx.kit.
// Points may be THREE.Vector3, [x, z] (on the floor) or [x, y, z].
//
//  redLine(points, {width=.12, y=.012})          -> Mesh. Pass straight runs right up to both seam planes.
//  planLines(polylines, {color, width=.035, y=.008}) -> Mesh with .draw (0..1), inlaid brass lines
//  edges(geometry, {color, width=1.2, threshold=30, opacity}) -> line object, width in CSS px
//  silhouettes(...) -> empty Group (no people)
//  birds(n, {spread=12, size=.5, color})          -> Mesh, flaps on its own; place it with .position
//  reflectFloor(shape, {roughness=.4, tint, strength=1, y=.004})
//      shape: [[x,z],...] | {x0,x1,z0,z1} | THREE.Shape drawn in (x, z). Blurred wet sheen over your own floor.
//  instances(geometry, material, matrices), merge(geometries)
//  smooth(a,b,x), lerp(a,b,t), clamp(x,a=0,b=1), ease(t), rand(seed) -> () => 0..1
//  path(keys, {vh, start, end})                   -> f(p, out) => Vector3
//      keys: [[p,x,y,z],...] (or [[x,y,z],...], spaced by length). vh = scroll height of the chapter in vh:
//      the ends then run straight at 12 m per 100vh. start/end override as metres per unit p.
//  label(text, {height=.14, color, bubble, billboard}) -> Mesh: thin drawing annotation in Jost 300 (grid
//      bubbles, dimensions, part names only). Centred on its position, faces +z unless billboard.
//  loadGLB(url) -> Promise<gltf>, texture(url, {srgb=true, repeat}) -> Promise<Texture>  (URLs relative to the project root)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-9)); return t * t * (3 - 2 * t); };
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export function rand(seed = 1) {
  let a = (Math.floor(seed * 9973) + 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const toV3 = (p, y) => (p.isVector3 ? p.clone() : p.length === 2 ? new THREE.Vector3(p[0], y, p[1]) : new THREE.Vector3(p[0], p[1], p[2]));

// flat mitred ribbons on the floor; aDist runs 0..1 over the total length of all runs
function ribbons(lines, width, y) {
  const runs = lines.map((l) => l.map((p) => toV3(p, y))).filter((l) => l.length > 1);
  const total = runs.reduce((s, r) => s + r.reduce((a, p, i) => a + (i ? p.distanceTo(r[i - 1]) : 0), 0), 0) || 1;
  const pos = [], nor = [], dist = [], idx = [];
  let d = 0;
  const h = width / 2;
  for (const r of runs) {
    const base = pos.length / 3;
    for (let i = 0; i < r.length; i++) {
      const a = r[Math.max(0, i - 1)], b = r[i], c = r[Math.min(r.length - 1, i + 1)];
      let ux = b.x - a.x, uz = b.z - a.z, vx = c.x - b.x, vz = c.z - b.z;
      const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
      if (lu < 1e-6) { ux = vx; uz = vz; }
      if (lv < 1e-6) { vx = ux; vz = uz; }
      const n1 = Math.hypot(ux, uz) || 1, n2 = Math.hypot(vx, vz) || 1;
      ux /= n1; uz /= n1; vx /= n2; vz /= n2;
      let tx = ux + vx, tz = uz + vz; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const m = h / Math.max(0.35, tx * ux + tz * uz);
      if (i) d += b.distanceTo(a);
      pos.push(b.x + tz * m, b.y, b.z - tx * m, b.x - tz * m, b.y, b.z + tx * m);
      nor.push(0, 1, 0, 0, 1, 0);
      dist.push(d / total, d / total);
      if (i) { const k = base + (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aDist', new THREE.Float32BufferAttribute(dist, 1));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
  g.setIndex(idx);
  return g;
}

export function createKit({ renderer } = {}) {
  const floors = new Set();
  const heavy = []; // too many triangles to draw twice: left out of the reflection
  const glbs = new Map(), textures = new Map();
  const gltfLoader = new GLTFLoader(); gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  const texLoader = new THREE.TextureLoader();

  const kit = { clamp, lerp, smooth, ease, rand, floors, heavy };

  kit.redLine = (points, { width = 0.12, y = 0.012 } = {}) => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x8e1b10, emissive: 0xa81e10, emissiveIntensity: 0.85, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide });
    const m = new THREE.Mesh(ribbons([points], width, y), mat);
    m.name = 'redLine'; m.receiveShadow = true; m.renderOrder = 3;
    return m;
  };

  kit.planLines = (polylines, { color = 0xc8a25c, width = 0.035, y = 0.008 } = {}) => {
    const u = { uDraw: { value: 0 } };
    const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.32, emissive: color, emissiveIntensity: 0.22, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide });
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = function (s, r) {
      if (prev) prev.call(this, s, r);
      s.uniforms.uDraw = u.uDraw;
      s.vertexShader = 'attribute float aDist;\nvarying float vDist;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDist = aDist;');
      s.fragmentShader = 'uniform float uDraw;\nvarying float vDist;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vDist > uDraw) discard;');
    };
    mat.customProgramCacheKey = () => 'planLines';
    const m = new THREE.Mesh(ribbons(polylines, width, y), mat);
    m.receiveShadow = true; m.renderOrder = 2; m.visible = false; m.name = 'planLines';
    Object.defineProperty(m, 'draw', { get: () => u.uDraw.value, set: (v) => { u.uDraw.value = clamp(v); m.visible = v > 0.001; } });
    return m;
  };

  kit.edges = (geometry, { color = 0xf2ede2, width = 1.2, threshold = 30, opacity = 1 } = {}) => {
    const eg = new THREE.EdgesGeometry(geometry, threshold);
    const g = new LineSegmentsGeometry().fromEdgesGeometry(eg);
    eg.dispose();
    const mat = new LineMaterial({ color, linewidth: width, transparent: opacity < 1, opacity });
    mat.fog = true;
    const lines = new LineSegments2(g, mat);
    const update = lines.onBeforeRender;
    lines.onBeforeRender = function (r, ...rest) { update.call(this, r, ...rest); mat.linewidth = width * r.getPixelRatio(); };
    return lines;
  };

  // no people (revision 3): kept so older calls do nothing
  kit.silhouettes = () => new THREE.Group();

  kit.birds = (n = 24, { spread = 12, size = 0.5, color = 0x1c1712, seed = 7 } = {}) => {
    const R = rand(seed), pos = [], off = [];
    for (let i = 0; i < n; i++) {
      const o = [(R() - 0.5) * spread * 2, (R() - 0.5) * spread * 0.5, (R() - 0.5) * spread, R() * 6.28];
      const s = size * (0.7 + R() * 0.6);
      // two thin wings; |x| drives the flap
      const tri = [[0, 0, -0.16], [-1, 0, 0.06], [0, 0, 0.1], [0, 0, -0.16], [0, 0, 0.1], [1, 0, 0.06]];
      for (const v of tri) { pos.push(v[0] * s, v[1] * s, v[2] * s); off.push(...o); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 4));
    const u = { uTime: { value: 0 } };
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTime = u.uTime;
      s.vertexShader = 'attribute vec4 aOff;\nuniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed = position + aOff.xyz;
        transformed.y += abs(position.x) * sin(uTime * 7.0 + aOff.w) * 0.55;
        transformed += vec3(sin(uTime * .23 + aOff.w) * 1.2, sin(uTime * .41 + aOff.w * 2.) * .35, cos(uTime * .19 + aOff.w) * 1.2);`);
    };
    mat.customProgramCacheKey = () => 'birds';
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false; m.name = 'birds';
    m.onBeforeRender = () => { u.uTime.value = performance.now() / 1000; };
    return m;
  };

  // ---- wet reflection: one mirrored pass per frame, shared by every floor at that height
  const refl = { rt: null, matrix: new THREE.Matrix4(), frame: 0, drawn: -1, at: null, y: 0, cam: new THREE.PerspectiveCamera(), managed: false };
  const v = { p: new THREE.Vector3(), c: new THREE.Vector3(), l: new THREE.Vector3(), f: new THREE.Vector3(), up: new THREE.Vector3(), size: new THREE.Vector2(), world: new THREE.Vector3() };
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q4 = new THREE.Vector4(), N = new THREE.Vector3(0, 1, 0);

  function renderReflection(r, scene, camera, floorY) {
    v.c.setFromMatrixPosition(camera.matrixWorld);
    if (v.c.y <= floorY + 0.02) return;
    r.getDrawingBufferSize(v.size);
    const w = Math.max(2, Math.floor(v.size.x * 0.4)), h = Math.max(2, Math.floor(v.size.y * 0.4));
    if (!refl.rt) refl.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    else if (refl.rt.width !== w || refl.rt.height !== h) refl.rt.setSize(w, h);
    const m = refl.cam;
    camera.getWorldDirection(v.f); v.f.y *= -1;
    v.p.set(v.c.x, 2 * floorY - v.c.y, v.c.z);
    v.up.set(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(m.quaternion)); v.up.y *= -1;
    m.position.copy(v.p); m.up.copy(v.up); m.lookAt(v.l.copy(v.p).add(v.f));
    m.near = camera.near; m.far = camera.far;
    m.updateMatrixWorld();
    m.projectionMatrix.copy(camera.projectionMatrix);
    refl.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // oblique near plane, so nothing under the floor shows in it
    plane.setFromNormalAndCoplanarPoint(N, v.world.set(0, floorY - 0.002, 0)).applyMatrix4(m.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const P = m.projectionMatrix.elements;
    q4.set((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    clip.multiplyScalar(2 / clip.dot(q4));
    P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1 - 0.003; P[14] = clip.w;

    const rt = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, xr = r.xr.enabled, info = r.info.autoReset;
    for (const f of floors) { f.userData.was = f.visible; f.visible = false; }
    for (const o of heavy) { o.userData.was = o.visible; o.visible = false; }
    r.shadowMap.autoUpdate = false; r.xr.enabled = false; r.info.autoReset = false;
    r.setRenderTarget(refl.rt); r.state.buffers.depth.setMask(true); r.clear();
    r.render(scene, m);
    r.setRenderTarget(rt);
    r.shadowMap.autoUpdate = auto; r.xr.enabled = xr; r.info.autoReset = info;
    for (const f of floors) f.visible = f.userData.was;
    for (const o of heavy) o.visible = o.userData.was;
  }

  kit.reflectFloor = (shape, { roughness = 0.4, tint = 0xffffff, strength = 1, y = 0.004 } = {}) => {
    let geo;
    if (shape && shape.isShape) geo = new THREE.ShapeGeometry(shape, 24);
    else {
      const pts = Array.isArray(shape) ? shape : [[shape.x0, shape.z0], [shape.x1, shape.z0], [shape.x1, shape.z1], [shape.x0, shape.z1]];
      geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))));
    }
    const a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i), y, a.getY(i));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      uniforms: { tMap: { value: null }, uMatrix: { value: refl.matrix }, uRough: { value: roughness }, uTint: { value: new THREE.Color(tint) }, uStrength: { value: strength }, uOn: { value: 0 } },
      vertexShader: `uniform mat4 uMatrix; varying vec4 vUv; varying vec3 vW;
        void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vUv = uMatrix * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D tMap; uniform float uRough, uStrength, uOn; uniform vec3 uTint; varying vec4 vUv; varying vec3 vW;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
        void main(){
          vec3 view = cameraPosition - vW; float d = length(view); view /= d;
          float wet = smoothstep(.3,.72, n(vW.xz*.55)*.65 + n(vW.xz*2.3)*.35);
          vec2 uv = vUv.xy / vUv.w + (vec2(n(vW.xz*5.), n(vW.xz*5.+31.))-.5) * .012 * (.4+uRough);
          float lod = uRough * 4.5 * (1. - wet*.7);
          float s = .0016 + uRough * .012;
          vec3 c = vec3(0.);
          for (int i=0;i<8;i++){ float a=float(i)*2.39996, r=sqrt((float(i)+.5)/8.); c += textureLod(tMap, uv + vec2(cos(a)*.5, sin(a)*2.) * r * s, lod).rgb; }
          c /= 8.;
          float fres = .08 + .92 * pow(1. - clamp(view.y,0.,1.), 3.5);
          float alpha = fres * mix(.3,1.,wet) * (1.-uRough*.35) * uStrength * uOn * (1. - smoothstep(45.,90.,d));
          gl_FragColor = vec4(c * uTint, clamp(alpha,0.,.92));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'reflectFloor'; mesh.renderOrder = 1;
    mesh.userData.reflectY = y;
    floors.add(mesh);
    mesh.onBeforeRender = (r, scene, camera) => {
      if (camera === refl.cam) return;
      const floorY = v.world.setFromMatrixPosition(mesh.matrixWorld).y + y;
      // without the engine each call of the main camera makes its own pass once
      const stamp = refl.managed ? refl.frame : r.info.render.frame;
      if (!refl.managed) refl.y = floorY;
      const same = Math.abs(floorY - refl.y) < 0.05;
      if (same && refl.drawn !== stamp) {
        refl.drawn = stamp;
        // the last mirrored picture, with its own matrix, still lies right on the floor for one more frame
        if (!(refl.keep && refl.rt && refl.at === floorY)) { refl.at = floorY; renderReflection(r, scene, camera, floorY); }
      }
      mat.uniforms.tMap.value = refl.rt ? refl.rt.texture : null;
      mat.uniforms.uOn.value = same && refl.rt ? 1 : 0;
      mat.uniformsNeedUpdate = true;
    };
    return mesh;
  };
  // engine: call once per frame with the height of the floor to mirror
  kit.beginFrame = (floorY, keep = false) => { refl.managed = true; refl.frame++; refl.y = floorY; refl.keep = keep; };

  kit.instances = (geometry, material, matrices) => {
    const m = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((mx, i) => m.setMatrixAt(i, mx));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere(); m.computeBoundingBox();
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };

  kit.merge = (geometries) => {
    let list = geometries.filter(Boolean);
    if (list.some((g) => !g.index)) list = list.map((g) => (g.index ? g.toNonIndexed() : g));
    const names = Object.keys(list[0].attributes).filter((n) => list.every((g) => g.attributes[n]));
    list = list.map((g) => {
      if (Object.keys(g.attributes).length === names.length) return g;
      const c = new THREE.BufferGeometry();
      for (const n of names) c.setAttribute(n, g.attributes[n]);
      c.setIndex(g.index);
      return c;
    });
    return mergeGeometries(list, false);
  };

  // monotone cubic Hermite: never overshoots, never stalls between keys, fixed speed at the ends
  kit.path = (keys, { vh, start, end } = {}) => {
    let K = keys.map((k) => (k.isVector3 ? [k.x, k.y, k.z] : k.slice()));
    if (K[0].length === 3) {
      let d = 0;
      const ds = K.map((k, i) => (i ? (d += Math.hypot(k[0] - K[i - 1][0], k[1] - K[i - 1][1], k[2] - K[i - 1][2])) : 0));
      K = K.map((k, i) => [ds[i] / (d || 1), ...k]);
    }
    const n = K.length;
    const speed = vh ? 12 * vh / 100 : null;
    const endTangent = (a, b, s) => {
      const dx = K[b][1] - K[a][1], dy = K[b][2] - K[a][2], dz = K[b][3] - K[a][3], l = Math.hypot(dx, dy, dz) || 1;
      if (s == null) { const h = K[b][0] - K[a][0]; return [dx / h, dy / h, dz / h]; }
      return [dx / l * s, dy / l * s, dz / l * s];
    };
    const m0 = endTangent(0, 1, start ?? speed), m1 = endTangent(n - 2, n - 1, end ?? speed);
    const M = K.map((k, i) => {
      if (i === 0) return m0;
      if (i === n - 1) return m1;
      return [1, 2, 3].map((c) => {
        const d0 = (k[c] - K[i - 1][c]) / (k[0] - K[i - 1][0]), d1 = (K[i + 1][c] - k[c]) / (K[i + 1][0] - k[0]);
        return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);
      });
    });
    const f = (p, out = new THREE.Vector3()) => {
      p = clamp(p, K[0][0], K[n - 1][0]);
      let i = 0;
      while (i < n - 2 && p > K[i + 1][0]) i++;
      const a = K[i], b = K[i + 1], h = b[0] - a[0], t = (p - a[0]) / h, t2 = t * t, t3 = t2 * t;
      const h0 = 2 * t3 - 3 * t2 + 1, h1 = (t3 - 2 * t2 + t) * h, h2 = -2 * t3 + 3 * t2, h3 = (t3 - t2) * h;
      return out.set(
        h0 * a[1] + h1 * M[i][0] + h2 * b[1] + h3 * M[i + 1][0],
        h0 * a[2] + h1 * M[i][1] + h2 * b[2] + h3 * M[i + 1][1],
        h0 * a[3] + h1 * M[i][2] + h2 * b[3] + h3 * M[i + 1][2],
      );
    };
    f.at = f.get = f;
    return f;
  };

  kit.label = (text, { height = 0.14, color = 0xf2ede2, bubble = false, billboard = false, opacity = 0.9 } = {}) => {
    const c = document.createElement('canvas');
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    const paint = () => {
      const g = c.getContext('2d'), font = '300 96px Jost, "Century Gothic", Futura, sans-serif';
      g.font = font;
      const tw = Math.ceil(g.measureText(text).width);
      const w = bubble ? Math.max(192, tw + 64) : tw + 24, h = bubble ? w : 128;
      c.width = w; c.height = h;
      g.font = font; g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2 + 4);
      if (bubble) { g.lineWidth = 4; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2); g.stroke(); }
      const k = bubble ? height * 2.2 / h : height / 96;
      mesh.scale.set(w * k, h * k, 1);
      tex.dispose(); tex.needsUpdate = true;
    };
    paint();
    document.fonts?.load('300 96px Jost').then(paint, () => {});
    if (billboard) {
      const pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      mesh.onBeforeRender = (r, sc, camera) => {
        mesh.matrixWorld.decompose(pos, q, s);
        camera.getWorldQuaternion(q);
        mesh.matrixWorld.compose(pos, q, mesh.scale);
      };
    }
    mesh.name = 'label'; mesh.renderOrder = 4;
    return mesh;
  };

  kit.loadGLB = (url) => {
    if (!glbs.has(url)) glbs.set(url, gltfLoader.loadAsync(url));
    return glbs.get(url);
  };
  kit.texture = (url, { srgb = true, repeat } = {}) => {
    const key = `${url}|${srgb}|${repeat}`;
    if (!textures.has(key)) textures.set(key, texLoader.loadAsync(url).then((t) => {
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (repeat) t.repeat.set(...[].concat(repeat, repeat).slice(0, 2));
      t.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
      return t;
    }));
    return textures.get(key);
  };

  return kit;
}
