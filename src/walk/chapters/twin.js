// 01 The Digital Twin: the steel footbridge of b07 to b09.
// Local layout: the east flight climbs toward -z at x = 0, the deck turns left (-x) over the tracks.
// p = 0 stands where the photograph of b07 was taken (camera fitted to it). Beats: .15 .38 .62 .85. Proportions from src/models/twin.js.

import { makeBridge, CUT } from './bridge-break.js';

// let a frame through: the walk goes on while this chapter is being built
const breathe = () => new Promise((r) => setTimeout(r, 24));

const DECK_Y = 5.4;
const HALF = 1.3; // deck half width: 2.6 m
const DZ = -18.9; // deck centre line
const XEND = -21; // exit plane
const SW = 1.1; // stair half width
const Z0 = -7, Z1 = -11.5, Z2 = -13.1, Z3 = -17.6; // foot, landing, landing, head
const MID = DECK_Y / 2;
const RH = 1.2; // parapet height
const FAR = [-20.9, -18.1]; // far platform x range
const FZ1 = -24.7, FZ2 = -26.2; // far half landing

const LAYERS = ['substructure', 'foundation', 'secondary', 'primary', 'girders', 'crossbeams', 'deck', 'stairs', 'rails'];
// exploded axonometric of b08: guard rail, straight flight, deck system, primary column, secondary support, foundation
const LIFT = { substructure: 0, foundation: 0.5, secondary: 1.8, primary: 4, girders: 6.4, crossbeams: 7.1, deck: 8, stairs: 11, rails: 14.5 };
// Navisworks TimeLiner order of b09
const TASKS = [
  ['Substructure', ['substructure']], ['Foundation', ['foundation']], ['Columns', ['secondary', 'primary']],
  ['Superstructure', ['girders']], ['Cross beams', ['crossbeams']], ['Steel deck', ['deck']],
  ['Stairs', ['stairs']], ['Railings', ['rails']],
];
const T0 = 0.585, TS = 0.019;

// monotone cubic through [p, value] keys, optional end slopes
function curve(keys, m0, m1) {
  const n = keys.length;
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(m0 ?? d[0]);
    else if (i === n - 1) m.push(m1 ?? d[n - 2]);
    else if (d[i - 1] * d[i] <= 0) m.push(0);
    else m.push(2 / (1 / d[i - 1] + 1 / d[i]));
  }
  return (p) => {
    if (p <= keys[0][0]) return keys[0][1];
    if (p >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (p > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0];
    const t = (p - keys[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return keys[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) +
      keys[i + 1][1] * (-2 * t3 + 3 * t2) + m[i + 1] * h * (t3 - t2);
  };
}

// built once and shared: about.js stands the same scene under its own camera for the seam
const built = new WeakMap();
export function twinWorld(ctx) {
  if (!built.has(ctx.renderer)) built.set(ctx.renderer, build(ctx));
  return built.get(ctx.renderer);
}

export default { key: 'twin', build: twinWorld };

async function build(ctx) {
    const { THREE, kit, mats, life } = ctx;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const lerp = (a, b, t) => a + (b - a) * t;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const group = new THREE.Group();

    // ---------- textures made here ----------
    const canvas = (w, h, draw, { srgb = true, repeat } = {}) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
      return t;
    };
    // painted plate: mottled coat, rust bleeding, scratches
    const paint = canvas(512, 512, (g, w) => {
      g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 900; i++) {
        const v = 150 + rnd() * 90 | 0, r = 2 + rnd() * rnd() * 40;
        g.fillStyle = `rgba(${v},${v},${v},0.16)`;
        g.beginPath(); g.arc(rnd() * w, rnd() * w, r, 0, 7); g.fill();
      }
      for (let i = 0; i < 260; i++) {
        const x = rnd() * w, y = rnd() * w;
        g.fillStyle = `rgba(150,${80 + rnd() * 30 | 0},45,${0.25 + rnd() * 0.45})`;
        g.beginPath(); g.arc(x, y, rnd() * 2.6, 0, 7); g.fill();
      }
    }, { repeat: [1, 1] });
    // chequer plate: five-bar pattern as a normal map built from a height field
    const chequerNormal = (() => {
      const N = 256, h = new Float32Array(N * N), cell = 64;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
        let u = (x % cell) - cell / 2, v = (y % cell) - cell / 2;
        if ((cx + cy) % 2) { const s = u; u = v; v = -s; }
        let best = 0;
        for (const off of [-11, 11]) {
          const d = Math.hypot(Math.max(Math.abs(u) - 20, 0), v - off);
          best = Math.max(best, sm(6, 2, d));
        }
        h[y * N + x] = best;
      }
      return canvas(N, N, (g) => {
        const img = g.createImageData(N, N);
        const at = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const nx = (at(x - 1, y) - at(x + 1, y)) * 1.6, ny = (at(x, y + 1) - at(x, y - 1)) * 1.6;
          const l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
          img.data[i] = (nx / l * 0.5 + 0.5) * 255;
          img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255;
          img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
          img.data[i + 3] = 255;
        }
        g.putImageData(img, 0, 0);
      }, { srgb: false, repeat: [1, 1] });
    })();
    // wet sheen: patchy roughness (green channel)
    const wet = canvas(256, 256, (g, w) => {
      g.fillStyle = 'rgb(0,200,0)'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 130; i++) {
        g.fillStyle = `rgba(0,${30 + rnd() * 50 | 0},0,0.28)`;
        g.beginPath(); g.ellipse(rnd() * w, rnd() * w, 4 + rnd() * 30, 3 + rnd() * 16, rnd() * 3, 0, 7); g.fill();
      }
    }, { srgb: false, repeat: [1, 1] });
    const meshTex = (cell, lw) => canvas(128, 128, (g, w) => {
      g.strokeStyle = '#fff'; g.lineWidth = lw;
      for (let i = -w; i <= w * 2; i += cell) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w, w); g.moveTo(i, 0); g.lineTo(i - w, w); g.stroke();
      }
    }, { srgb: false, repeat: [1, 1] });

    await breathe();
    // ---------- materials ----------
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const scan = async (name, opts, fallback) => {
      try { return await mats.make(name, opts); } catch (e) { return std(fallback || { color: 0x6a6a68, roughness: 0.9 }); }
    };
    const layers = {};
    for (const n of LAYERS) { layers[n] = { group: new THREE.Group(), mats: [] }; group.add(layers[n].group); }
    const SANGUINE = new THREE.Color(0xc0271c);
    const layerMat = new Map();
    const own = (layer, m) => {
      m.alphaHash = true;
      m.emissive = SANGUINE.clone();
      m.emissiveIntensity = 0;
      layers[layer].mats.push(m);
      return m;
    };
    for (const layer of LAYERS) {
      const set = {
        // mapped in object space, so the texture travels with the layer
        steel: await scan('steelblack', { local: true, tint: 0xd8dde4 }, { color: 0x202326, roughness: 0.5, metalness: 0.55 }),
        concrete: await scan('concrete', { local: true, tint: 0xb4b0a8 }),
        plate: std({ color: 0x5d6368, map: paint, roughness: 0.55, roughnessMap: wet, metalness: 0.7, normalMap: chequerNormal }),
        nosing: std({ color: 0x8a8d8c, map: paint, roughness: 0.5, metalness: 0.65 }),
        bolt: std({ color: 0x565a5e, roughness: 0.36, metalness: 0.85 }),
      };
      for (const [k, m] of Object.entries(set)) layerMat.set(layer + '|' + k, own(layer, m));
    }

    // ---------- batching: merge by layer and material ----------
    const bins = new Map();
    const bridge = makeBridge(); // the end that comes apart, see bridge-break.js
    const put = (layer, mat, geo) => {
      if (bridge.take(layer + '|' + mat, geo)) return;
      const k = layer + '|' + mat;
      if (!bins.has(k)) bins.set(k, []);
      bins.get(k).push(geo);
    };
    // box whose uvs are in metres, so plate textures keep their size
    const boxGeo = (sx, sy, sz, s = 1) => {
      const g = new THREE.BoxGeometry(sx, sy, sz);
      const uv = g.attributes.uv;
      const dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
      for (let f = 0; f < 6; f++) for (let i = f * 4; i < f * 4 + 4; i++) {
        uv.setXY(i, uv.getX(i) * dims[f][0] * s, uv.getY(i) * dims[f][1] * s);
      }
      return g;
    };
    const uvScale = { steel: 0.7, plate: 2.4, nosing: 1, concrete: 0.5 };
    const box = (layer, mat, sx, sy, sz, x, y, z) => {
      const g = boxGeo(sx, sy, sz, uvScale[mat] || 1);
      g.translate(x, y, z);
      put(layer, mat, g);
    };
    const AX = new THREE.Vector3(0, 0, 1);
    // member from a to b with a cross section w (sideways) x h (up)
    const beam = (layer, mat, a, b, w, h) => {
      const va = V(...a), dir = V(...b).sub(va), len = dir.length();
      const g = boxGeo(w, h, len, uvScale[mat] || 1);
      dir.normalize();
      const q = new THREE.Quaternion();
      if (Math.abs(dir.y) > 0.999) q.setFromUnitVectors(AX, dir);
      else {
        const side = new THREE.Vector3().crossVectors(V(0, 1, 0), dir).normalize();
        const up = new THREE.Vector3().crossVectors(dir, side);
        q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, dir));
      }
      g.applyQuaternion(q);
      g.translate(va.x + dir.x * len / 2, va.y + dir.y * len / 2, va.z + dir.z * len / 2);
      put(layer, mat, g);
    };
    // structural I section
    const ibeam = (layer, a, b, w, h) => {
      const dy = h / 2 - 0.012;
      beam(layer, 'steel', [a[0], a[1] + dy, a[2]], [b[0], b[1] + dy, b[2]], w, 0.024);
      beam(layer, 'steel', [a[0], a[1] - dy, a[2]], [b[0], b[1] - dy, b[2]], w, 0.024);
      beam(layer, 'steel', a, b, w * 0.18, h - 0.04);
    };
    const boltProto = new THREE.CylinderGeometry(0.017, 0.019, 0.016, 6);
    const bolt = (layer, x, y, z, nx, ny, nz) => {
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(nx, ny, nz));
      for (const [proto, o] of [[boltProto, 0.008]]) {
        const g = proto.clone().applyQuaternion(q);
        g.translate(x + nx * o, y + ny * o, z + nz * o);
        put(layer, 'bolt', g);
      }
    };
    // bolted splice or gusset plate on a face whose normal is along z
    const gusset = (layer, x, y, z, w, h, side, cols = 3, rows = 2) => {
      box(layer, 'steel', w, h, 0.018, x, y, z);
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const u = -w / 2 + 0.05 + (w - 0.1) * (cols > 1 ? i / (cols - 1) : 0.5);
        const v = -h / 2 + 0.05 + (h - 0.1) * (rows > 1 ? j / (rows - 1) : 0.5);
        bolt(layer, x + u, y + v, z + 0.009 * side, 0, 0, side);
      }
    };

    // ---------- substructure and foundations ----------
    const primaryAt = [[-2.2, DZ + 1.0], [-2.2, DZ - 1.0], [-18.6, DZ + 1.0], [-18.6, DZ - 1.0]];
    const secondaryAt = [
      [1.12, DZ + 1.05, DECK_Y], [1.12, DZ - 1.05, DECK_Y],
      [1.22, -12.3, MID], [-1.22, -12.3, MID],
      [-20.75, DZ + 1.0, DECK_Y], [-20.75, DZ - 1.0, DECK_Y],
      [-20.75, FZ2 + 0.15, MID], [-18.25, FZ2 + 0.15, MID],
    ];
    const feet = [...primaryAt, ...secondaryAt];
    for (const [x, z] of feet) {
      box('substructure', 'concrete', 0.95, 0.06, 0.95, x, 0.03, z);
      box('foundation', 'concrete', 0.7, 0.3, 0.7, x, 0.19, z);
      box('foundation', 'steel', 0.42, 0.035, 0.42, x, 0.357, z);
      for (const dx of [-0.16, 0.16]) for (const dz of [-0.16, 0.16]) {
        box('foundation', 'bolt', 0.028, 0.11, 0.028, x + dx, 0.42, z + dz);
        bolt('foundation', x + dx, 0.39, z + dz, 0, 1, 0);
      }
    }
    box('substructure', 'concrete', 2.9, 0.07, 1.3, 0, 0.035, Z0 + 0.3);
    box('substructure', 'concrete', 1.6, 0.07, 1.2, -18.8, 0.035, DZ - HALF + 0.2);

    await breathe();
    // ---------- paired columns ----------
    const column = (layer, x, z, top, s) => {
      const h = top - 0.37;
      box(layer, 'steel', s, h, s * 0.12, x, 0.37 + h / 2, z + s * 0.44);
      box(layer, 'steel', s, h, s * 0.12, x, 0.37 + h / 2, z - s * 0.44);
      box(layer, 'steel', s * 0.14, h, s * 0.8, x, 0.37 + h / 2, z);
      box(layer, 'steel', s * 1.7, 0.03, s * 1.7, x, 0.39, z);
      box(layer, 'steel', s * 1.5, 0.03, s * 1.5, x, top - 0.015, z);
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) bolt(layer, x + dx * s * 0.62, 0.405, z + dz * s * 0.62, 0, 1, 0);
      for (const side of [1, -1]) {
        gusset(layer, x, top - 0.28, z + side * s * 0.51, s * 0.95, 0.4, side, 2, 4);
        gusset(layer, x, 1.35, z + side * s * 0.51, s * 0.9, 0.34, side, 2, 3);
      }
    };
    const under = DECK_Y - 0.62;
    for (const [x, z] of primaryAt) column('primary', x, z, under - 0.2, 0.3);
    for (const x of [-2.2, -18.6]) {
      ibeam('primary', [x, under - 0.1, DZ - HALF], [x, under - 0.1, DZ + HALF], 0.24, 0.2);
      for (const z of [DZ - 1.0, DZ + 1.0]) beam('primary', 'steel', [x, under - 1.0, z], [x, under - 0.22, z - Math.sign(z - DZ) * 0.7], 0.08, 0.08);
    }
    for (const [x, z, top] of secondaryAt) column('secondary', x, z, top - (top === MID ? 0.34 : 0.5), 0.2);
    ibeam('secondary', [-1.25, MID - 0.27, -12.3], [1.25, MID - 0.27, -12.3], 0.16, 0.16);
    ibeam('secondary', [-20.9, MID - 0.27, FZ2 + 0.15], [-18.1, MID - 0.27, FZ2 + 0.15], 0.16, 0.16);

    // ---------- superstructure: two deep painted plate girders, the dark fascia of b07 ----------
    const girder = (z, side) => {
      const span = (xa, xb) => {
        for (const [h, d, y] of [[0.5, 0.04, -0.36], [0.04, 0.2, -0.09], [0.05, 0.2, -0.62]]) box('girders', 'steel', xb - xa, h, d, (xa + xb) / 2, DECK_Y + y, z);
      };
      const stiff = (x) => {
        box('girders', 'steel', 0.045, 0.48, 0.05, x, DECK_Y - 0.36, z + side * 0.04);
        for (let j = 0; j < 5; j++) {
          bolt('girders', x - 0.06, DECK_Y - 0.17 - j * 0.095, z + side * 0.02, 0, 0, side);
          bolt('girders', x + 0.06, DECK_Y - 0.17 - j * 0.095, z + side * 0.02, 0, 0, side);
        }
      };
      span(CUT, 1.3);
      let x = 1.28;
      for (; x > CUT; x -= 1.45) stiff(x);
      for (let xb = CUT; xb > XEND + 0.01; xb -= 2.5) {
        const xa = Math.max(XEND, xb - 2.5);
        bridge.piece('beam', () => { span(xa, xb); for (; x > xa; x -= 1.45) stiff(x); });
      }
    };
    girder(DZ + HALF - 0.05, 1);
    girder(DZ - HALF + 0.05, -1);

    // ---------- cross beams and bracing ----------
    for (let x = 1.2; x >= XEND; x -= 0.74) {
      const make = () => ibeam('crossbeams', [x, DECK_Y - 0.21, DZ - HALF + 0.06], [x, DECK_Y - 0.21, DZ + HALF - 0.06], 0.1, 0.17);
      if (x < CUT) bridge.piece('beam', make); else make();
    }
    for (let x = 1.2; x - 2.22 >= XEND; x -= 2.22) {
      beam('crossbeams', 'steel', [x, DECK_Y - 0.5, DZ - HALF + 0.1], [x - 2.22, DECK_Y - 0.5, DZ + HALF - 0.1], 0.07, 0.02);
      beam('crossbeams', 'steel', [x, DECK_Y - 0.5, DZ + HALF - 0.1], [x - 2.22, DECK_Y - 0.5, DZ - HALF + 0.1], 0.07, 0.02);
    }
    const frame = (xa, xb, za, zb, y) => {
      for (const z of [za, zb]) ibeam('crossbeams', [xa, y, z], [xb, y, z], 0.1, 0.18);
      for (let x = xa; x <= xb + 0.01; x += (xb - xa) / 3) ibeam('crossbeams', [x, y, za], [x, y, zb], 0.08, 0.14);
    };
    frame(-SW, SW, Z2, Z1, MID - 0.14);
    frame(FAR[0], FAR[1], FZ2, FZ1, MID - 0.14);

    // ---------- stairs: chequer treads with bright nosings on plate stringers ----------
    const flight = (xa, xb, za, ya, zb, yb, loose = false, n = 15) => {
      const rise = (yb - ya) / n, go = (zb - za) / n;
      const up = rise > 0;
      // the nosing faces the side the flight is climbed from
      const face = -Math.sign(go) * Math.sign(rise);
      for (let i = 1; i < n; i++) {
        const y = ya + rise * i;
        const z = za + go * (up ? i - 0.5 : i + 0.5);
        const w = xb - xa - 0.1, x = (xa + xb) / 2;
        const front = z + face * Math.abs(go) * 0.5;
        const tread = () => {
          box('stairs', 'plate', w, 0.035, Math.abs(go) * 0.92, x, y - 0.018, z);
          box('stairs', 'nosing', w, 0.042, 0.045, x, y - 0.019, front);
          box('stairs', 'steel', w, 0.07, 0.014, x, y - 0.065, front);
          for (const sx of [xa + 0.075, xb - 0.075]) bolt('stairs', sx, y - 0.07, front + face * 0.007, 0, 0, face);
        };
        if (loose) bridge.piece('tread', tread); else tread();
      }
      for (const [x, s] of [[xa + 0.025, -1], [xb - 0.025, 1]]) {
        beam('stairs', 'steel', [x, ya - 0.14, za], [x, yb - 0.14, zb], 0.045, 0.36);
        for (let k = 0.04; k < 1; k += 0.092) bolt('stairs', x + s * 0.022, lerp(ya, yb, k) - 0.14, lerp(za, zb, k), s, 0, 0);
      }
    };
    flight(-SW, SW, Z0, 0.02, Z1, MID);
    flight(-SW, SW, Z2, MID, Z3, DECK_Y);
    const landing = (xa, xb, za, zb, y) => {
      box('stairs', 'plate', xb - xa, 0.04, zb - za, (xa + xb) / 2, y - 0.02, (za + zb) / 2);
      for (const x of [xa + 0.025, xb - 0.025]) box('stairs', 'steel', 0.045, 0.36, zb - za, x, y - 0.14, (za + zb) / 2);
      box('stairs', 'nosing', xb - xa - 0.1, 0.044, 0.05, (xa + xb) / 2, y - 0.02, zb - 0.03);
    };
    landing(-SW, SW, Z2, Z1, MID);
    // far end dog-leg: down away, half turn, back to the ground
    const fa = [FAR[0], -19.55], fb = [-19.45, FAR[1]];
    flight(fa[0], fa[1], DZ - HALF, DECK_Y, FZ1, MID, true);
    landing(FAR[0], FAR[1], FZ2, FZ1, MID);
    flight(fb[0], fb[1], FZ1, MID, DZ - HALF, 0.02);

    // ---------- railings: posts, handrail, close vertical bars over a fine mesh ----------
    const meshPanels = [];
    const post = (p) => {
      box('rails', 'steel', 0.065, RH, 0.065, p[0], p[1] + RH / 2, p[2]);
      box('rails', 'steel', 0.13, 0.016, 0.13, p[0], p[1] + 0.01, p[2]);
      for (const d of [-0.042, 0.042]) bolt('rails', p[0] + d, p[1] + 0.018, p[2] + d, 0, 1, 0);
    };
    const run = (a, b, posted = true) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const at = (t, dy) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + dy, lerp(a[2], b[2], t)];
      beam('rails', 'steel', at(0, RH), at(1, RH), 0.07, 0.026);
      beam('rails', 'steel', at(0, RH - 0.035), at(1, RH - 0.035), 0.05, 0.045);
      beam('rails', 'steel', at(0, RH - 0.17), at(1, RH - 0.17), 0.03, 0.035);
      beam('rails', 'steel', at(0, 0.11), at(1, 0.11), 0.03, 0.045);
      const posts = Math.max(1, Math.round(len / 1.45));
      if (posted) for (let i = 0; i <= posts; i++) post(at(i / posts, 0));
      const n = Math.round(len / 0.125);
      for (let i = 1; i < n; i++) beam('rails', 'steel', at(i / n, 0.11), at(i / n, RH - 0.17), 0.018, 0.018);
      const g = new THREE.BufferGeometry();
      const q = [at(0, 0.11), at(1, 0.11), at(1, RH - 0.17), at(0, RH - 0.17)];
      g.setAttribute('position', new THREE.Float32BufferAttribute([q[0], q[1], q[2], q[0], q[2], q[3]].flat(), 3));
      const u = len * 9, v = (RH - 0.28) * 9;
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
      g.computeVertexNormals();
      if (!bridge.take('rails|mesh', g)) meshPanels.push(g);
    };
    const zn = DZ + HALF - 0.04, zf = DZ - HALF + 0.04;
    run([-SW - 0.02, DECK_Y, zn], [CUT, DECK_Y, zn]);
    run([1.28, DECK_Y, zf], [CUT, DECK_Y, zf]);
    for (const [z, end, n] of [[zn, XEND, 7], [zf, FAR[1], 5]]) {
      for (let i = 0; i < n; i++) {
        const xa = lerp(CUT, end, i / n), xb = lerp(CUT, end, (i + 1) / n);
        bridge.piece('rail', () => run([xa, DECK_Y, z], [xb, DECK_Y, z], false));
        bridge.piece('rail', () => post([xb, DECK_Y, z]));
      }
    }
    run([1.28, DECK_Y, zn], [1.28, DECK_Y, zf]);
    for (const x of [-SW + 0.01, SW - 0.01]) {
      run([x, 0.02, Z0], [x, MID, Z1]);
      run([x, MID, Z1], [x, MID, Z2]);
      run([x, MID, Z2], [x, DECK_Y, Z3]);
    }
    run([SW, DECK_Y, Z3], [1.28, DECK_Y, zn]);
    for (const x of fa) run([x, DECK_Y, zf], [x, MID, FZ1]);
    for (const x of fb) run([x, MID, FZ1], [x, 0.02, zf]);
    run([FAR[0], MID, FZ1], [FAR[0], MID, FZ2]);
    run([FAR[0], MID, FZ2], [FAR[1], MID, FZ2]);
    run([FAR[1], MID, FZ2], [FAR[1], MID, FZ1]);

    await breathe();
    // ---------- merge ----------
    const mergeGeos = (list) => {
      const plain = list.map((g) => (g.index ? g.toNonIndexed() : g));
      const out = new THREE.BufferGeometry();
      for (const name of Object.keys(plain[0].attributes)) {
        const size = plain[0].attributes[name].itemSize;
        let n = 0;
        for (const g of plain) n += g.attributes[name].array.length;
        const arr = new Float32Array(n);
        let o = 0;
        for (const g of plain) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
        out.setAttribute(name, new THREE.BufferAttribute(arr, size));
      }
      return out;
    };
    const ghostMat = new THREE.LineBasicMaterial({ color: 0xdfe6ea, transparent: true, opacity: 0, depthWrite: false });
    const edgeList = [];
    for (const [k, list] of bins) {
      const [layer, name] = k.split('|');
      const geo = mergeGeos(list);
      const mesh = new THREE.Mesh(geo, layerMat.get(k));
      mesh.castShadow = name !== 'bolt';
      mesh.receiveShadow = true;
      layers[layer].group.add(mesh);
      if (name !== 'bolt' && name !== 'nosing' && layer !== 'substructure' && layer !== 'rails') edgeList.push(new THREE.EdgesGeometry(geo, 30));
    }
    const ghost = new THREE.LineSegments(mergeGeos(edgeList), ghostMat);
    group.add(ghost);
    // fine mesh behind the bars
    const parapetMat = std({ color: 0x2b2e31, roughness: 0.5, metalness: 0.6, alphaMap: meshTex(64, 9), transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide });
    layers.rails.group.add(new THREE.Mesh(mergeGeos(meshPanels), parapetMat));

    // ---------- deck plates: separate so they can come loose at the plane ----------
    const plates = [];
    for (let x = 1.3; x > XEND + 0.01; x -= 1.115) {
      const x2 = Math.max(XEND, x - 1.115);
      for (const zc of [-0.63, 0.63]) plates.push({ x: (x + x2) / 2, w: x - x2 - 0.012, z: DZ + zc, r: rnd(), r2: rnd() });
    }
    for (let i = plates.length - 1; i >= 0; i--) {
      const a = plates[i];
      if (a.x >= CUT) continue;
      bridge.piece('deck', () => box('deck', 'plate', a.w, 0.045, 1.248, a.x, DECK_Y - 0.022, a.z));
      plates.splice(i, 1);
    }
    bridge.build((k) => (k === 'rails|mesh' ? parapetMat : layerMat.get(k)), (k, mesh) => {
      mesh.castShadow = !/bolt|mesh/.test(k);
      mesh.receiveShadow = true;
      layers[k.split('|')[0]].group.add(mesh);
    });
    const poseM = new THREE.Matrix4();
    const plateMesh = new THREE.InstancedMesh(boxGeo(1, 0.045, 1.248, 2.4), layerMat.get('deck|plate'), plates.length);
    plateMesh.castShadow = plateMesh.receiveShadow = true;
    plateMesh.frustumCulled = false;
    layers.deck.group.add(plateMesh);
    const dummy = new THREE.Object3D();
    let lastLoose = -1;
    const setPlates = (loose, t) => {
      if (loose === 0 && lastLoose === 0) return;
      lastLoose = loose;
      for (let i = 0; i < bridge.parts.length; i++) bridge.pose(i, bridge.loose(i, loose, t, poseM));
      bridge.commit();
      for (let i = 0; i < plates.length; i++) {
        const a = plates[i];
        const near = sm(-12, XEND, a.x) * loose;
        dummy.position.set(a.x, DECK_Y - 0.022 + near * (0.03 + 0.17 * a.r + 0.02 * Math.sin(t * 0.7 + a.r2 * 9)), a.z + near * (a.z - DZ) * 0.12 * a.r2);
        dummy.rotation.set((a.r - 0.5) * near * 0.16, (a.r2 - 0.5) * near * 0.12, (a.r2 - a.r) * near * 0.14);
        dummy.scale.set(a.w, 1, 1);
        dummy.updateMatrix();
        plateMesh.setMatrixAt(i, dummy.matrix);
      }
      plateMesh.instanceMatrix.needsUpdate = true;
    };
    setPlates(0, 0);
    // pieces already free of the deck, drifting beside it
    const flakes = [];
    for (let i = 0; i < 34; i++) flakes.push({ x: lerp(-15, XEND + 0.4, rnd()), y: DECK_Y + lerp(-0.4, 3.2, rnd()), z: DZ + (rnd() < 0.5 ? -1 : 1) * lerp(1.6, 4.5, rnd()), r: rnd(), s: lerp(0.08, 0.5, rnd() * rnd()) });
    const flakeMesh = new THREE.InstancedMesh(boxGeo(1, 0.04, 0.8, 2.4), std({ color: 0x4a5055, map: paint, roughness: 0.5, metalness: 0.7 }), flakes.length);
    flakeMesh.frustumCulled = false;
    group.add(flakeMesh);
    const setFlakes = (k, t) => {
      flakeMesh.visible = k > 0.01;
      if (!flakeMesh.visible) return;
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        dummy.position.set(f.x, f.y * k + DECK_Y * (1 - k) + Math.sin(t * 0.4 + f.r * 20) * 0.08, lerp(DZ + Math.sign(f.z - DZ) * 1.2, f.z, k));
        dummy.rotation.set(f.r * 5 + t * 0.06, f.r * 9, f.r * 3 + t * 0.04);
        dummy.scale.setScalar(f.s * k);
        dummy.updateMatrix();
        flakeMesh.setMatrixAt(i, dummy.matrix);
      }
      flakeMesh.instanceMatrix.needsUpdate = true;
    };

    await breathe();
    // ---------- site: ground, tracks, fence, weeds, litter, puddles ----------
    const backdrop = new THREE.Group(); // past the exit plane or far off, gone before the seam
    group.add(backdrop);
    const asphalt = await scan('asphalt', {});
    const paving = std({ color: 0x8f8a82, map: paint, roughness: 0.62 });
    const yard = std({ color: 0x45443f, map: paint, roughness: 0.95 });
    const gravel = await scan('gravel', { tint: 0x9a948c });
    const soil = await scan('soil', {});
    const timber = await scan('timber', { tint: 0x5a4c42 });
    const brick = await scan('brick', { tint: 0xe2a890 });
    brick.vertexColors = true;
    const floorQuad = (parent, mat, x0, x1, z0, z1, y) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
      g.rotateX(-Math.PI / 2);
      g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3);
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    floorQuad(group, asphalt, -3.3, 1.15, -75, 24, 0);
    floorQuad(group, soil, 1.15, 1.65, -75, 24, 0.008);
    floorQuad(group, paving, 1.65, 5.2, -75, 24, 0.012);
    floorQuad(group, yard, 5.2, 40, -75, 24, 0);
    floorQuad(group, gravel, -17.4, -3.9, -75, 24, 0.02);
    floorQuad(group, soil, -3.9, -3.3, -75, 24, 0.015);
    floorQuad(group, soil, XEND, -17.4, -75, 24, 0);
    floorQuad(backdrop, yard, -135, XEND, -145, 24, -0.005);
    floorQuad(group, yard, XEND, 115, -145, 24, -0.02);
    group.add(kit.reflectFloor({ x0: -3.2, x1: 1.1, z0: -32, z1: 6 }, { roughness: 0.2, strength: 0.7, y: 0.006 }));
    const puddleMat = std({ color: 0x0b0e10, roughness: 0.06, metalness: 0.1, envMapIntensity: 0.5, transparent: true, opacity: 0.45, depthWrite: false });
    const puddles = [];
    for (const [x, z, rx, rz] of [[1.6, -3.4, 0.9, 1.3], [-1.9, -5.5, 0.6, 1.5], [2.3, -10, 0.7, 1.8], [-2.2, -15, 0.8, 1.1], [1.8, -21, 1.1, 0.8], [9, -14, 1.6, 2.4], [-2.4, -25, 0.6, 2.2]]) {
      const s = new THREE.Shape();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2, r = 0.7 + 0.25 * Math.sin(a * 3 + x) + 0.15 * Math.sin(a * 5 + z);
        if (i) s.lineTo(Math.cos(a) * rx * r, Math.sin(a) * rz * r);
        else s.moveTo(Math.cos(a) * rx * r, Math.sin(a) * rz * r);
      }
      const g = new THREE.ShapeGeometry(s);
      g.rotateX(-Math.PI / 2);
      g.translate(x, 0.004, z);
      puddles.push(g);
    }
    life?.ripples?.(puddleMat);
    group.add(new THREE.Mesh(mergeGeos(puddles), puddleMat));

    // ballast stones, sleepers, rails
    const TRACKS = [-6.2, -10.4, -14.6];
    const sm4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
    const scatter = (geo, mat, n, place, tint, parent = group) => {
      const im = new THREE.InstancedMesh(geo, mat, n);
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        place(i, p3, e, s3);
        im.setMatrixAt(i, sm4.compose(p3, q.setFromEuler(e), s3));
        if (tint) im.setColorAt(i, tint(c));
      }
      im.receiveShadow = true;
      im.frustumCulled = false;
      parent.add(im);
      return im;
    };
    scatter(new THREE.TetrahedronGeometry(1.25, 0), std({ roughness: 0.78, flatShading: true }), ctx.quality === 'low' ? 2500 : 5500, (i, p, r, s) => {
      const near = rnd() < 0.75;
      p.set(lerp(-17.2, -4.1, rnd()), 0.04, near ? lerp(-32, 6, rnd()) : lerp(-60, -32, rnd()));
      r.set(rnd() * 3, rnd() * 3, rnd() * 3);
      const k = lerp(0.028, 0.075, rnd());
      s.set(k, k * 0.7, k * 1.2);
    }, (c) => c.setHSL(0.07, 0.05 + rnd() * 0.08, 0.1 + rnd() * 0.26));
    scatter(boxGeo(2.45, 0.13, 0.25), timber, TRACKS.length * 140, (i, p, r, s) => {
      p.set(TRACKS[i % 3] + (rnd() - 0.5) * 0.03, 0.08, 12 - Math.floor(i / 3) * 0.62);
      r.set(0, (rnd() - 0.5) * 0.02, 0);
      s.set(1, 1, 1);
    });
    const rust = std({ color: 0x4a2c1c, map: paint, roughness: 0.75, metalness: 0.5 });
    const railTop = std({ color: 0xb9bdc0, roughness: 0.2, metalness: 1 });
    {
      const web = [], top = [], clips = [];
      for (const cx of TRACKS) for (const rx of [-0.72, 0.72]) {
        for (const [w, h, y, list] of [[0.14, 0.025, 0.16, web], [0.025, 0.12, 0.22, web], [0.075, 0.035, 0.29, web], [0.055, 0.006, 0.31, top]]) {
          const g = boxGeo(w, h, 87);
          g.translate(cx + rx, y, -31.5);
          list.push(g);
        }
        for (let z = 6; z > -40; z -= 0.62) {
          const g = boxGeo(0.24, 0.03, 0.09);
          g.translate(cx + rx, 0.16, z);
          clips.push(g);
        }
      }
      for (const [list, mat] of [[web, rust], [top, railTop], [clips, rust]]) group.add(new THREE.Mesh(mergeGeos(list), mat));
    }
    // chain-link fences
    const fenceMat = std({ color: 0x34383b, roughness: 0.45, metalness: 0.7, alphaMap: meshTex(21, 2.6), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const postMat = std({ color: 0x191b1e, roughness: 0.4, metalness: 0.6 });
    const FENCE = [[-4.1, 6], [-2.6, -1.8], [-1.55, -6.5], [-3.55, -7.4], [-3.55, -60]];
    {
      const posts = [], panels = [];
      for (const line of [FENCE, [[-17.5, 6], [-17.5, -15.5]]]) {
        for (let k = 1; k < line.length; k++) {
          const [ax, az] = line[k - 1], [bx, bz] = line[k];
          const len = Math.hypot(bx - ax, bz - az), turn = Math.atan2(bx - ax, bz - az);
          const g = new THREE.PlaneGeometry(len, 1.45);
          const uv = g.attributes.uv;
          for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * len * 2.2, uv.getY(i) * 1.45 * 2.2);
          g.rotateY(turn - Math.PI / 2);
          g.translate((ax + bx) / 2, 0.85, (az + bz) / 2);
          panels.push(g);
          const n = Math.max(1, Math.round(len / 2.2));
          for (let i = 0; i <= n; i++) {
            const pg = new THREE.CylinderGeometry(0.035, 0.04, 1.72, 7);
            pg.translate(lerp(ax, bx, i / n), 0.86, lerp(az, bz, i / n));
            posts.push(pg);
          }
          for (const y of [0.14, 1.6]) {
            const bg = boxGeo(0.035, 0.035, len);
            bg.rotateY(turn);
            bg.translate((ax + bx) / 2, y, (az + bz) / 2);
            posts.push(bg);
          }
        }
      }
      group.add(new THREE.Mesh(mergeGeos(panels), fenceMat));
      const pm = new THREE.Mesh(mergeGeos(posts), postMat);
      pm.castShadow = true;
      group.add(pm);
    }
    // weeds along the fence and at the feet of the steel
    const tuft = (() => {
      const pos = [], nor = [], uv = [];
      for (let i = 0; i < 16; i++) {
        const a = rnd() * 6.28, r = rnd() * 0.7, lean = 0.2 + rnd() * 0.8, h = 0.45 + rnd() * 0.55;
        const bx = Math.cos(a) * r, bz = Math.sin(a) * r, w = 0.07;
        pos.push(bx - w, 0, bz, bx + w, 0, bz, bx + Math.cos(a) * lean * 0.6, h, bz + Math.sin(a) * lean * 0.6);
        nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        uv.push(0, 0, 1, 0, 0.5, 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      return g;
    })();
    const weedMat = std({ roughness: 0.9, side: THREE.DoubleSide });
    life?.sway?.(weedMat, { amount: 0.09, stiffness: 0.3, scale: 1 });
    scatter(tuft, weedMat, 700, (i, p, r, s) => {
      if (i < 360) {
        const k = i < 200 ? i % 3 : 3, a = FENCE[k], b = FENCE[k + 1], u = k === 3 ? rnd() * rnd() : rnd();
        p.set(lerp(a[0], b[0], u) + (rnd() - 0.5) * 0.45, 0, lerp(a[1], b[1], u));
      } else if (i < 440) { const f = feet[i % feet.length]; p.set(f[0] + (rnd() - 0.5) * 1.3, 0, f[1] + (rnd() - 0.5) * 1.3); }
      else p.set(1.17 + rnd() * 0.46, 0, lerp(8, -40, rnd()));
      r.set(0, rnd() * 6.28, 0);
      s.setScalar(i >= 440 ? 0.07 + rnd() * 0.09 : 0.14 + rnd() * rnd() * 0.34);
    }, (c) => c.setHSL(0.16 + rnd() * 0.1, 0.2 + rnd() * 0.2, 0.08 + rnd() * 0.13));
    // litter and fallen leaves
    scatter(new THREE.PlaneGeometry(1, 0.7), std({ roughness: 0.65, side: THREE.DoubleSide }), 420, (i, p, r, s) => {
      p.set(i < 150 ? -3.4 + rnd() * 0.8 : lerp(-3.2, 3.2, rnd()), 0.012, lerp(-1, -30, rnd()));
      r.set(-Math.PI / 2 + (rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.25, rnd() * 6.28);
      s.setScalar(i % 23 === 0 ? 0.09 + rnd() * 0.07 : 0.03 + rnd() * 0.04);
    }, (c) => (rnd() < 0.05 ? c.setHSL(0.1, 0.1, 0.45) : c.setHSL(0.06 + rnd() * 0.06, 0.45, 0.06 + rnd() * 0.12)));
    // rust bleeding from joints: streaked decals on girder faces and column feet
    {
      const rustTex = canvas(128, 256, (g, w, h) => {
        for (let i = 0; i < 46; i++) {
          const x = w * (0.5 + (rnd() - 0.5) * (rnd() + 0.15)), len = 20 + rnd() * rnd() * h * 0.9;
          const gr = g.createLinearGradient(0, 0, 0, len);
          gr.addColorStop(0, `rgba(${110 + rnd() * 40 | 0},${52 + rnd() * 22 | 0},24,${0.35 + rnd() * 0.5})`);
          gr.addColorStop(1, 'rgba(120,70,40,0)');
          g.fillStyle = gr;
          g.fillRect(x, 0, 1 + rnd() * 4, len);
        }
      });
      const decalMat = () => std({ map: rustTex, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
      const list = [];
      for (const side of [1, -1]) {
        const z = DZ + side * (HALF - 0.05 + 0.022);
        for (let x = 1.28; x > XEND + 0.1; x -= 1.45) {
          const w = 0.16 + rnd() * 0.24, h = 0.2 + rnd() * 0.3;
          const g = new THREE.PlaneGeometry(w, h);
          if (side < 0) g.rotateY(Math.PI);
          g.translate(x - 0.06, DECK_Y - 0.11 - h / 2 - rnd() * 0.06, z);
          list.push(g);
        }
      }
      layers.girders.group.add(new THREE.Mesh(mergeGeos(list), own('girders', decalMat())));
      const feetList = [];
      for (const [x, z] of primaryAt) for (const side of [1, -1]) {
        const g = new THREE.PlaneGeometry(0.28, 0.6);
        g.rotateZ(Math.PI);
        if (side < 0) g.rotateY(Math.PI);
        g.translate(x, 0.7, z + side * 0.165);
        feetList.push(g);
      }
      layers.primary.group.add(new THREE.Mesh(mergeGeos(feetList), own('primary', decalMat())));
    }

    await breathe();
    // ---------- brick buildings with deep window reveals ----------
    const glass = std({ color: 0x1b242c, roughness: 0.06, metalness: 0.7, envMapIntensity: 1.6 });
    const lit = std({ color: 0x2a2018, emissive: 0xffc478, emissiveIntensity: 0.9, roughness: 0.3 });
    const stoneTrim = std({ color: 0xa8a298, roughness: 0.85, map: paint });
    const frameMat = std({ color: 0x1f2124, roughness: 0.5 });
    const city = new THREE.Group(), farCity = new THREE.Group();
    group.add(city);
    backdrop.add(farCity);
    // the terrace behind about.js's first words: the same houses, but their windows can go out
    // one by one and the whole of it can sink into night haze. Twin itself leaves both at 0.
    const quiet = new THREE.Group();
    backdrop.add(quiet);
    const cities = new Map([[city, {}], [farCity, {}], [quiet, {}]]);
    const dim = { dark: { value: 0 }, haze: { value: 0 } };
    const bm = new THREE.Matrix4();
    const slate = std({ color: 0x33373d, map: paint, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide });
    // triangle soup with the attributes the boxes have
    const tris = (pts, tint) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
      g.computeVertexNormals();
      const uv = [];
      for (const p of pts) uv.push(p[0] + p[2], p[1]);
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (tint) g.setAttribute('color', new THREE.Float32BufferAttribute(pts.flatMap(() => [tint, tint * 0.96, tint * 0.94]), 3));
      return g;
    };
    // one house of a terrace: facade at local z = 0, body running back, roof and chimneys
    const building = (parent, cx, cz, yaw, W, floors, tone, detail = true) => {
      const parts = { brick: [], glass: [], lit: [], stone: [], frame: [], slate: [] };
      const add = (k, sx, sy, sz, x, y, z) => {
        const g = boxGeo(sx, sy, sz);
        g.translate(x, y, z);
        if (k === 'brick') {
          const P = g.attributes.position, col = new Float32Array(P.count * 3);
          for (let i = 0; i < P.count; i++) {
            const v = tone * (0.93 + 0.1 * Math.sin(P.getX(i) * 0.37 + cx) * Math.sin(P.getY(i) * 0.6));
            col.set([v, v * 0.96, v * 0.94], i * 3);
          }
          g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        }
        if (k === 'lit') {
          // when this window goes out
          const h = Math.sin(cx * 3.1 + cz * 7.7 + x * 12.9 + y * 4.3) * 43758.5;
          g.setAttribute('aOff', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(0.02 + 0.96 * (h - Math.floor(h))), 1));
        }
        parts[k].push(g);
      };
      const H = 3.9 + floors * 3.0 + 0.5;
      const D = 8, w2 = W / 2;
      const bays = Math.max(2, Math.round(W / 2.3)), bw = W / bays;
      add('brick', W, H, D - 0.9, 0, H / 2, -0.9 - (D - 0.9) / 2);
      add('stone', W + 0.1, 0.2, 0.7, 0, H + 0.05, -0.2);
      // pitched roof, gable ends in brick
      const rise = 1.5 + rnd() * 1.3, zr = -D / 2;
      parts.slate.push(tris([[-w2, H, 0.15], [w2, H, 0.15], [w2, H + rise, zr], [-w2, H, 0.15], [w2, H + rise, zr], [-w2, H + rise, zr],
        [w2, H, -D], [-w2, H, -D], [-w2, H + rise, zr], [w2, H, -D], [-w2, H + rise, zr], [w2, H + rise, zr]]));
      parts.brick.push(tris([[-w2, H, 0], [-w2, H + rise, zr], [-w2, H, -D], [w2, H, 0], [w2, H, -D], [w2, H + rise, zr]], tone * 0.9));
      for (let i = 0, n = 1 + (rnd() * 2 | 0); i < n; i++) {
        const x = (i ? 1 : -1) * (w2 - 0.6 - rnd() * 0.5), top = H + rise + 0.5 + rnd() * 0.6;
        add('brick', 1.0, top - H, 0.6, x, (H + top) / 2, zr);
        add('stone', 1.14, 0.14, 0.74, x, top, zr);
        for (const d of [-0.25, 0.25]) add('frame', 0.2, 0.42, 0.2, x + d, top + 0.28, zr);
      }
      if (detail) {
        for (let i = 0; i <= bays; i++) add('brick', 0.75, H, 0.9, -w2 + i * bw + (i === 0 ? 0.37 : i === bays ? -0.37 : 0), H / 2, -0.45);
        add('brick', W, 0.55, 0.9, 0, H - 0.28, -0.46);
        add('stone', W, 0.26, 0.55, 0, 3.6, -0.2);
      }
      for (let f = 0; f < floors; f++) {
        const y0 = 3.8 + f * 3.0;
        if (detail) add('brick', W, 1.05, 0.62, 0, y0 + 0.35, -0.6);
        for (let i = 0; i < bays; i++) {
          const x = -w2 + (i + 0.5) * bw, ww = bw - 0.8, k = rnd() < 0.12 ? 'lit' : 'glass';
          if (!detail) { add(k, ww, 1.8, 0.05, x, y0 + 1.85, -0.88); continue; }
          add(k, ww, 1.85, 0.04, x, y0 + 1.85, -0.85);
          add('stone', ww + 0.16, 0.12, 0.45, x, y0 + 0.9, -0.35);
          add('stone', ww + 0.1, 0.22, 0.34, x, y0 + 2.9, -0.34);
          add('frame', 0.06, 1.85, 0.06, x, y0 + 1.85, -0.8);
          add('frame', ww, 0.06, 0.06, x, y0 + 2.2, -0.8);
          for (const d of [-1, 1]) add('frame', 0.06, 1.85, 0.06, x + d * (ww / 2 - 0.03), y0 + 1.85, -0.8);
        }
        // windows on the end walls, seen down the side streets
        for (const side of [-1, 1]) for (const z of [-2.6, -5.6]) add('glass', 0.05, 1.7, 1.0, side * (w2 + 0.01), y0 + 1.85, z);
      }
      // shopfronts, warm inside
      for (let i = 0; i < bays; i++) {
        const x = -w2 + (i + 0.5) * bw;
        add(rnd() < 0.35 ? 'lit' : 'glass', bw - 0.8, 2.6, 0.04, x, 1.55, -0.82);
        if (!detail) continue;
        add('frame', bw - 0.75, 0.42, 0.25, x, 3.15, -0.5);
        for (const d of [-0.33, 0, 0.33]) add('frame', 0.07, 2.9, 0.08, x + d * (bw - 0.8), 1.45, -0.75);
      }
      bm.makeRotationY(yaw).setPosition(cx, 0, cz);
      const into = cities.get(parent);
      for (const [k, list] of Object.entries(parts)) for (const g of list) (into[k] ||= []).push(g.applyMatrix4(bm));
    };
    // a street of joined houses from u0 to u1, with gaps for the side streets
    const street = (along, at, u0, u1, yaw, gaps, detail, lo = 2, hi = 4) => {
      let u = u0, last = 0;
      while (u < u1 - 4) {
        const gap = gaps.find(([a, b]) => u >= a - 4 && u < b);
        if (gap) { u = gap[1]; continue; }
        const next = gaps.find(([a]) => a > u);
        let w = 7 + rnd() * 5;
        w = Math.min(w, (next ? next[0] : u1) - u);
        let floors = lo + (rnd() * (hi - lo + 1) | 0);
        if (floors === last) floors = floors === hi ? lo : floors + 1;
        last = floors;
        const c = u + w / 2, x = along === 'x' ? c : at, z = along === 'x' ? at : c;
        building(along === 'z' && at === -44 ? quiet : x < XEND ? farCity : city, x + (along === 'z' ? (rnd() - 0.5) * 0.3 : 0), z + (along === 'x' ? (rnd() - 0.5) * 0.3 : 0), yaw, w, floors, 0.72 + rnd() * 0.42, detail);
        u += w;
      }
    };
    const photoBlock = new THREE.Group();
    group.add(photoBlock);
    cities.set(photoBlock, {});
    building(photoBlock, 4.4, -12.6, -Math.PI / 2, 13, 3, 1.15);
    building(farCity, -43.5, -29.5, 0.55, 17, 4, 1.0);
    building(farCity, -43.5, -43, 0.75, 13, 3, 1.3, true);
    building(farCity, -45, -57, 0.6, 14, 4, 0.85);
    street('x', -75, -7, 48, 0, [[10, 15]], true, 1, 3);
    street('x', -104, -90, 70, 0, [[-8, -3]], false, 1, 2);
    street('z', 19, -50, -4, -Math.PI / 2, [[-33, -28]], true);
    street('z', -44, -14, 16, Math.PI / 2, [], true);
    street('z', 33, -72, -4, -Math.PI / 2, [[-24, -19]], false, 3, 5);
    street('z', -60, -84, 8, Math.PI / 2, [[-40, -35]], false, 2, 4);
    {
      // the tower down the line
      const g = [];
      for (const [w, h, x, z] of [[6, 14, -5, -92], [13, 8, -13, -94]]) {
        const b = boxGeo(w, h, 6);
        b.translate(x, h / 2, z);
        g.push(b);
      }
      city.add(new THREE.Mesh(mergeGeos(g), std({ color: 0x8c8780, roughness: 0.9 })));
    }
    const dimmed = (src, k) => {
      const m = src.clone();
      // a clone drops the shader patches the scanned materials carry (world mapping, tint)
      const patch = src.onBeforeCompile, key = src.customProgramCacheKey();
      if (k === 'lit') litQuiet = m;
      m.onBeforeCompile = (s, r) => {
        patch.call(m, s, r);
        Object.assign(s.uniforms, { uDark: dim.dark, uHaze: dim.haze });
        if (k === 'lit') {
          s.vertexShader = 'attribute float aOff; varying float vOff;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOff = aOff;');
          s.fragmentShader = 'uniform float uDark; varying float vOff;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\n totalEmissiveRadiance *= smoothstep(-0.02, 0.0, vOff - uDark);');
        }
        s.fragmentShader = 'uniform float uHaze;\n' + s.fragmentShader.replace('#include <dithering_fragment>',
          '#include <dithering_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb' + (k === 'stone' ? ' * (1.0 - 0.6 * uHaze)' : '') + ', vec3(0.022, 0.033, 0.075), 0.66 * uHaze);');
      };
      m.customProgramCacheKey = () => 'twin-quiet-' + k + key;
      return m;
    };
    let litQuiet = null;
    for (const [g, parts] of cities) {
      const matsOf = { brick, glass, lit, stone: stoneTrim, frame: frameMat, slate };
      for (const [k, list] of Object.entries(parts)) {
        const m = new THREE.Mesh(mergeGeos(list), g === quiet ? dimmed(matsOf[k], k) : matsOf[k]);
        m.receiveShadow = true;
        g.add(m);
      }
    }
    await breathe();
    // bare winter trees in the side streets and behind the roofs
    const treeTex = canvas(256, 384, (g) => {
      g.strokeStyle = '#fff';
      g.lineCap = 'round';
      const limb = (x, y, a, len, w, depth) => {
        const x2 = x + Math.sin(a) * len, y2 = y - Math.cos(a) * len;
        g.lineWidth = w;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
        if (depth > 0) for (let i = 0; i < 3; i++) limb(x2, y2, a + (i - 1) * 0.6 + (rnd() - 0.5) * 0.5, len * (0.68 + rnd() * 0.16), w * 0.62, depth - 1);
      };
      limb(128, 384, 0, 105, 15, 5);
    });
    {
      const near = [], far = [];
      const tree = (x, z, h) => {
        const list = x < XEND ? far : near;
        for (const a of [0.3, 1.87]) {
          const g = new THREE.PlaneGeometry(h * 0.68, h);
          g.translate(0, h / 2, 0);
          g.rotateY(a + rnd());
          g.translate(x, 0, z);
          list.push(g);
        }
      };
      for (const [x, z, n] of [[12.5, -82, 5], [27, -30.5, 4], [-40, -18, 4], [-24, -62, 4]]) {
        for (let i = 0; i < n; i++) tree(x + (rnd() - 0.5) * 4, z + (rnd() - 0.5) * 6, 5 + rnd() * 4);
      }
      for (let i = 0; i < 70; i++) tree(lerp(-90, 80, rnd()), lerp(-96, -80, rnd()), 9 + rnd() * 7);
      for (let i = 0; i < 24; i++) tree(lerp(42, 62, rnd()), lerp(-78, -3, rnd()), 7 + rnd() * 6);
      for (let i = 0; i < 24; i++) tree(lerp(-82, -63, rnd()), lerp(-78, -3, rnd()), 7 + rnd() * 6);
      const mat = new THREE.MeshBasicMaterial({ color: 0x3f4241, alphaMap: treeTex, alphaTest: 0.3, side: THREE.DoubleSide });
      city.add(new THREE.Mesh(mergeGeos(near), mat));
      farCity.add(new THREE.Mesh(mergeGeos(far), mat));
    }
    // ---------- beside the line, on the far side: rough grass and brambles, a brick boundary wall,
    // back gardens with sheds, a wet lane and a few trees, where there was only an empty yard ----------
    {
      const r = (a, b) => lerp(a, b, rnd());
      const Z_A = -74, Z_B = 18;
      const merged = (list, mat, parent = backdrop) => { if (!list.length) return; const m = new THREE.Mesh(mergeGeos(list), mat); m.receiveShadow = true; parent.add(m); };
      const block = (list, sx, sy, sz, x, y, z, rz = 0) => { const g = boxGeo(sx, sy, sz); if (rz) g.rotateZ(rz); g.translate(x, y, z); list.push(g); return g; };
      const tone = (g, t) => { g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [t, t * 0.95, t * 0.92]).flat(), 3)); return g; };
      // ground: verge, gardens in grass or slabs, the lane
      floorQuad(backdrop, soil, -21.2, XEND + 0.1, Z_A, Z_B, 0.02);
      const lawn = std({ color: 0x3d4430, map: paint, roughness: 0.98 });
      const slab = std({ color: 0x6b675f, map: paint, roughness: 0.8 });
      floorQuad(backdrop, lawn, -30.4, -21.4, Z_A, Z_B, 0.02);
      const wetLane = std({ color: 0x17191b, roughness: 0.16, metalness: 0.25, envMapIntensity: 1.1 });
      floorQuad(backdrop, wetLane, -36.2, -31.2, Z_A, Z_B, 0.025);
      const stone = [], wall = [], wood = [], paleWood = [], roofs = [], doors = [], slabs = [], cloth = [];
      for (const x of [-31.1, -36.3]) block(stone, 0.18, 0.12, Z_B - Z_A, x, 0.06, (Z_A + Z_B) / 2);
      // boundary wall to the railway, brick on edge along the top, a pier every few metres
      for (let z = Z_A; z < Z_B; z += 3.2) {
        tone(block(wall, 0.24, 1.75, 3.2, -21.3, 0.875, z + 1.6), r(0.6, 0.85));
        tone(block(wall, 0.42, 1.98, 0.42, -21.3, 0.99, z), 0.62);
        block(stone, 0.34, 0.09, 3.2, -21.3, 1.8, z + 1.6);
        block(stone, 0.52, 0.11, 0.52, -21.3, 2.03, z);
        // the lane side of the gardens: low walls with a gate
        tone(block(wall, 0.22, 1.1, 2.2, -30.6, 0.55, z + 1.1), r(0.55, 0.8));
        block(wood, 0.07, 1.25, 0.9, -30.6, 0.63, z + 2.7);
      }
      // gardens: a fence between each, a shed, paving by the shed, washing, a water butt
      for (let z = Z_A, i = 0; z < Z_B - 4; z += 5.4, i++) {
        for (let x = -30.4; x < -21.6; x += 0.2) block(wood, 0.17, r(1.25, 1.38), 0.035, x, 0.66, z);
        const sx = i % 2 ? -23.4 : -28.6, sz = z + r(1.4, 3.6), w = r(1.7, 2.4), d = r(1.8, 2.6), h = r(1.75, 2.1);
        const shed = i % 3 === 0 ? paleWood : wood;
        block(shed, w, h, d, sx, h / 2, sz);
        block(roofs, w + 0.3, 0.09, d + 0.3, sx, h + 0.13, sz, i % 2 ? 0.16 : -0.16);
        block(doors, 0.05, 1.6, 0.75, sx + (i % 2 ? -w / 2 : w / 2), 0.8, sz);
        block(slabs, 3.2, 0.03, 2.4, -26, 0.04, z + r(1.6, 3.6));
        block(shed === wood ? paleWood : wood, 0.5, 0.75, 0.5, sx, 0.38, sz + d / 2 + 0.4);
        if (i % 2 === 0) {
          block(doors, 0.06, 1.9, 0.06, -27.4, 0.95, z + 4.2); block(doors, 0.06, 1.9, 0.06, -24.2, 0.95, z + 4.2);
          block(doors, 3.2, 0.015, 0.015, -25.8, 1.85, z + 4.2);
          for (let k = 0; k < 4; k++) { const hh = r(0.5, 0.9); block(cloth, r(0.4, 0.65), hh, 0.02, -26.9 + k * 0.72, 1.84 - hh / 2, z + 4.2); }
        }
      }
      merged(wall, brick);
      merged(stone, stoneTrim);
      merged(wood, std({ color: 0x3f352b, map: paint, roughness: 0.92 }));
      merged(paleWood, std({ color: 0x55625e, map: paint, roughness: 0.85 }));
      merged(roofs, slate);
      merged(doors, frameMat);
      merged(slabs, slab);
      merged(cloth, std({ color: 0x9d998f, roughness: 0.95 }));
      // rough grass on the verge and in the gardens
      scatter(tuft, weedMat, 1100, (i, p, rot, s) => {
        if (i < 700) p.set(r(-21.1, -17.7), 0, r(-55, 14));
        else p.set(r(-30.2, -21.6), 0, r(-55, 14));
        rot.set(0, rnd() * 6.28, 0);
        s.setScalar(i < 700 ? 0.22 + rnd() * rnd() * 0.5 : 0.16 + rnd() * 0.26);
      }, (c) => c.setHSL(0.14 + rnd() * 0.1, 0.22 + rnd() * 0.2, 0.09 + rnd() * 0.12), backdrop);
      // brambles and garden shrubs: heaps of small leaves
      const leafTex = canvas(128, 128, (g) => {
        g.fillStyle = '#fff';
        for (let i = 0; i < 90; i++) { g.beginPath(); g.ellipse(14 + rnd() * 100, 14 + rnd() * 100, 8, 4, rnd() * 3.14, 0, 6.29); g.fill(); }
      });
      const bush = (() => {
        const list = [];
        for (let i = 0; i < 14; i++) {
          const g = new THREE.PlaneGeometry(0.8, 0.8);
          g.rotateX((rnd() - 0.5) * 2); g.rotateY(rnd() * 6.28);
          g.translate((rnd() - 0.5) * 1.1, 0.25 + rnd() * 0.6, (rnd() - 0.5) * 1.1);
          g.attributes.normal.array.forEach((_, k, a) => { a[k] = k % 3 === 1 ? 1 : 0; });
          list.push(g);
        }
        return mergeGeos(list);
      })();
      const leaves = std({ color: 0xffffff, alphaMap: leafTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.95 });
      scatter(bush, leaves, 190, (i, p, rot, s) => {
        if (i < 110) p.set(r(-20.9, -19), -0.1, r(-60, 14));
        else p.set(i % 2 ? r(-22.4, -21.8) : r(-30.1, -29.3), 0, r(-58, 14));
        rot.set(0, rnd() * 6.28, 0);
        const k = 0.6 + rnd() * 0.8;
        s.set(k * 1.2, k * (i < 110 ? 0.8 : 1), k * 1.2);
      }, (c) => c.setHSL(rnd() < 0.2 ? 0.08 : 0.2 + rnd() * 0.08, 0.22 + rnd() * 0.15, 0.035 + rnd() * 0.05), backdrop);
      // a few garden trees, bare like the rest
      const limbs = [];
      for (const [x, z, h] of [[-26, 6, 5.5], [-24, -9, 4.6], [-29, -22, 6.5], [-25, -35, 5], [-28, -50, 6], [-38, -6, 7], [-23.5, -61, 5.5], [-39, -37, 6]]) {
        for (const a of [0.2, 1.25, 2.3]) {
          const g = new THREE.PlaneGeometry(h * 0.68, h);
          g.translate(0, h / 2, 0); g.rotateY(a + rnd()); g.translate(x, 0, z);
          limbs.push(g);
        }
      }
      merged(limbs, new THREE.MeshBasicMaterial({ color: 0x2e2c29, alphaMap: treeTex, alphaTest: 0.3, side: THREE.DoubleSide }));
    }
    // the city beyond: roofs, spires and tree crowns right round the horizon
    {
      const skyline = canvas(2048, 256, (g, w, h) => {
        g.fillStyle = '#fff';
        for (let x = 0; x < w; x += 14 + rnd() * 30) {
          const bw2 = 24 + rnd() * 50, bh = 70 + rnd() * rnd() * 80;
          g.fillRect(x, h - bh, bw2, bh);
          if (rnd() < 0.6) { g.beginPath(); g.moveTo(x, h - bh); g.lineTo(x + bw2 / 2, h - bh - 10 - rnd() * 22); g.lineTo(x + bw2, h - bh); g.fill(); }
          if (rnd() < 0.35) g.fillRect(x + bw2 * 0.3, h - bh - 30, 7, 30);
          if (rnd() < 0.04) { g.beginPath(); g.moveTo(x, h - bh); g.lineTo(x + 8, h - bh - 90); g.lineTo(x + 16, h - bh); g.fill(); }
        }
        for (let x = 0; x < w; x += 6 + rnd() * 16) {
          g.beginPath(); g.arc(x, h - 55 - rnd() * 40, 8 + rnd() * 20, 0, 7); g.fill();
        }
        g.fillRect(0, h - 60, w, 60);
      }, { srgb: false, repeat: [3, 1] });
      for (const [radius, height, color] of [[104, 20, 0x868b92], [122, 34, 0xa6aaae]]) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 72, 1, true),
          new THREE.MeshBasicMaterial({ color, alphaMap: skyline, alphaTest: 0.5, side: THREE.BackSide }));
        ring.position.set(-10, height / 2 - 1, -19);
        ring.rotation.y = radius;
        farCity.add(ring);
      }
    }

    // lamp posts and soft city lights
    const glowTex = canvas(128, 128, (g) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.12, 'rgba(255,255,255,0.5)');
      gr.addColorStop(0.4, 'rgba(255,255,255,0.1)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
    });
    const glowSprite = (opacity, color = 0xffc98a) => new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity });
    const glowPoints = (size) => new THREE.PointsMaterial({ map: glowTex, color: 0xffc98a, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3 });
    const glowNear = glowPoints(2.0), glowFar = glowPoints(1.4);
    const points = (parent, list, mat) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
      parent.add(new THREE.Points(g, mat));
    };
    const lampGlow = [], cityGlow = [];
    {
      const posts = [], heads = [];
      for (const [x, z] of [[3.3, -18.1], [3.4, -36], [-2.6, -40], [-19, -36]]) {
        for (const [rt, rb, h, y] of [[0.055, 0.085, 3.9, 1.95], [0.13, 0.18, 0.55, 0.27], [0.1, 0.06, 0.1, 3.93]]) {
          const g = new THREE.CylinderGeometry(rt, rb, h, 10);
          g.translate(x, y, z);
          posts.push(g);
        }
        const h = new THREE.SphereGeometry(0.17, 12, 8);
        h.scale(1, 1.35, 1);
        h.translate(x, 4.2, z);
        heads.push(h);
        lampGlow.push(x, 4.2, z);
      }
      group.add(new THREE.Mesh(mergeGeos(posts), postMat), new THREE.Mesh(mergeGeos(heads), lit));
    }
    for (let i = 0; i < 24; i++) cityGlow.push(lerp(-20, 17, rnd()), 0.8 + rnd() * rnd() * 3, lerp(-41, -45, rnd()));
    for (let i = 0; i < 20; i++) cityGlow.push(lerp(-40, -34, rnd()), 0.8 + rnd() * rnd() * 3, lerp(-60, -20, rnd()));
    points(group, lampGlow, glowNear);
    points(farCity, cityGlow, glowFar);

    await breathe();
    // ---------- freight train with a long-exposure smear ----------
    const train = new THREE.Group();
    const trainMats = [];
    const tm = (o) => { const m = std({ alphaHash: true, ...o }); trainMats.push(m); return m; };
    {
      const orange = tm({ color: 0xa84a1f, map: paint, roughness: 0.45, metalness: 0.3, emissive: 0x1c0802 });
      const dark = tm({ color: 0x191a1c, roughness: 0.5, metalness: 0.6 });
      const red = tm({ color: 0x6b2a22, map: paint, roughness: 0.6 });
      const slate = tm({ color: 0x55595c, map: paint, roughness: 0.6 });
      const yellow = tm({ color: 0xc9962e, roughness: 0.5 });
      const head = tm({ color: 0x000000, emissive: 0xffe2b0, emissiveIntensity: 5 });
      const groups = new Map();
      const add = (m, sx, sy, sz, x, y, z) => {
        const g = boxGeo(sx, sy, sz, 0.3);
        g.translate(x, y, z);
        if (!groups.has(m)) groups.set(m, []);
        groups.get(m).push(g);
      };
      // loco, nose at z = 0 looking +z
      add(orange, 2.55, 2.0, 11, 0, 2.3, -7.4);
      add(orange, 2.9, 2.6, 2.3, 0, 2.6, -2.4);
      add(orange, 2.1, 1.3, 1.3, 0, 1.95, -0.65);
      add(dark, 2.93, 0.7, 2.1, 0, 3.35, -2.35);
      add(dark, 2.3, 0.65, 0.05, 0, 3.35, -1.22);
      add(yellow, 2.96, 0.14, 14, 0, 1.45, -7);
      add(dark, 2.9, 0.35, 14.4, 0, 1.15, -7);
      for (const z of [-2.6, -11.4]) add(dark, 2.2, 0.65, 3.4, 0, 0.75, z);
      for (let z = -3.8; z > -12.6; z -= 0.55) add(dark, 2.62, 1.0, 0.07, 0, 2.45, z);
      for (const x of [-0.6, 0.6]) add(head, 0.2, 0.16, 0.05, x, 1.9, 0.02);
      add(head, 0.5, 0.14, 0.05, 0, 3.85, -1.22);
      // containers
      let z = -15.5;
      for (const m of [red, slate, orange, red, slate]) {
        add(dark, 2.4, 0.35, 8.4, 0, 1.05, z - 4.2);
        add(m, 2.6, 2.55, 8, 0, 2.5, z - 4.2);
        for (let k = 0; k < 8; k += 0.45) add(m, 2.68, 2.35, 0.14, 0, 2.5, z - 0.3 - k);
        for (const d of [-1.2, -7.2]) add(dark, 2.1, 0.55, 1.8, 0, 0.65, z + d);
        z -= 9;
      }
      for (const [m, list] of groups) train.add(new THREE.Mesh(mergeGeos(list), m));
    }
    const smearTex = canvas(256, 64, (g, w, h) => {
      for (let i = 0; i < 90; i++) {
        const y = rnd() * h, x = rnd() * w * 0.5;
        const gr = g.createLinearGradient(x, 0, w, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(0.5 + rnd() * 0.3, `rgba(255,255,255,${0.1 + rnd() * 0.5})`);
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, w - x, 0.5 + rnd() * 2.5);
      }
    });
    const smears = [];
    for (const [color, y, h, len, add, k] of [[0xc8561f, 2.5, 2.3, 34, false, 0.75], [0xffd9a0, 1.9, 0.5, 26, true, 0.55], [0xfff0d8, 3.4, 0.4, 20, true, 0.4], [0x8d3a2c, 2.3, 2.6, 46, false, 0.6]]) {
      const m = new THREE.MeshBasicMaterial({ color, map: smearTex, transparent: true, depthWrite: false, opacity: k, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
      for (const x of [1.52, -1.52]) {
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, h), m);
        pl.rotation.y = -Math.PI / 2;
        pl.position.set(x, y, -len / 2 + 0.5);
        train.add(pl);
      }
      smears.push({ m, k });
    }
    const headGlow = glowSprite(0.8, 0xffe0a8);
    for (const x of [-0.6, 0.6]) {
      const sp = new THREE.Sprite(headGlow);
      sp.position.set(x, 1.9, 0.25);
      sp.scale.setScalar(2.4);
      train.add(sp);
    }
    train.position.set(-10.4, 0, -80);
    group.add(train);

    // ---------- the route and the brass plan ----------
    const redGround = kit.redLine([[0, 12], [0, Z0]]);
    group.add(redGround);
    const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
    const lines = [
      rect(-SW, SW, Z1, Z0), rect(-SW, SW, Z2, Z1), rect(-SW, SW, Z3, Z2), rect(XEND, 1.3, DZ - HALF, DZ + HALF),
      rect(FAR[0], -19.55, FZ1, DZ - HALF), rect(-19.45, FAR[1], FZ1, DZ - HALF), rect(FAR[0], FAR[1], FZ2, FZ1),
      ...feet.map(([x, z]) => rect(x - 0.35, x + 0.35, z - 0.35, z + 0.35)),
    ];
    for (let i = 1; i < 15; i++) {
      const z = lerp(Z0, Z1, i / 15), z2 = lerp(Z2, Z3, i / 15);
      lines.push([[-SW, z], [SW, z]], [[-SW, z2], [SW, z2]]);
    }
    for (const x of [-2.2, -18.6]) lines.push([[x, -9], [x, -29]]);
    for (const z of [DZ - 1, DZ + 1]) lines.push([[3.5, z], [XEND, z]]);
    const planL = kit.planLines(lines, { color: 0xc8a25c, width: 0.028, y: 0.016 });
    group.add(planL);

    await breathe();
    // ---------- annotation: part names and the TimeLiner, Jost 300, hairlines ----------
    try {
      const face = new FontFace('TwinJost', 'url(assets/fonts/Jost-300.woff2)');
      await Promise.race([face.load().then((f) => document.fonts.add(f)), new Promise((r) => setTimeout(r, 1500))]);
    } catch (err) { /* the page fonts will do */ }
    const FONT = 'TwinJost, Jost, "Century Gothic", Futura, sans-serif';
    // writes its own depth, so the lens blur treats it as near and leaves it sharp
    const annot = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02, depthFunc: THREE.AlwaysDepth, toneMapped: false, fog: false });
    // the part names are set like the page text: its serif, plain warm white
    // (500 falls to the nearest Cormorant face the page ships)
    const SERIF = "500 66px Cormorant, 'Cormorant Garamond', Garamond, Georgia, serif";
    const serif = document.fonts.load(SERIF).catch(() => {});
    await Promise.race([serif, new Promise((r) => setTimeout(r, 3000))]);
    const labelTex = (text) => {
      let width = 0;
      const draw = (g) => {
        g.clearRect(0, 0, 768, 192);
        g.font = SERIF;
        g.textBaseline = 'middle';
        g.fillStyle = '#f6f1e8';
        g.fillText(text, 40, 96);
        if (ctx.narrow) g.fillText(text, 40, 96); // small on a phone: firm up the hairlines
        width = g.measureText(text).width;
      };
      const t = canvas(768, 192, draw);
      t.userData.width = width;
      // a font that arrives late redraws the name
      serif.then(() => { draw(t.image.getContext('2d')); t.userData.width = width; t.needsUpdate = true; });
      return t;
    };
    // camera frame of the exploded view, so names line up in one column as on b08
    // a thin vertical from each foundation up through the layers that sit over it
    const guideMat = new THREE.LineBasicMaterial({ color: 0x24272b, transparent: true, depthWrite: false, fog: false });
    const guidePts = [];
    for (const [x, z] of feet) {
      const top = Math.abs(z - DZ) < 1.5 ? DECK_Y + LIFT.rails : MID + LIFT.stairs;
      guidePts.push(V(x, 0.4, z), V(x, top, z));
    }
    const guides = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(guidePts), guideMat);
    group.add(guides);
    const EX = { pos: V(6.4, 10.5, 12), look: V(-10, 11, -17.2), fov: 48 };
    const basis = (c) => {
      const f = c.look.clone().sub(c.pos).normalize();
      const r = new THREE.Vector3().crossVectors(f, V(0, 1, 0)).normalize();
      return { f, r, u: new THREE.Vector3().crossVectors(r, f) };
    };
    const eb = basis(EX);
    const labels = new THREE.Group();
    const labelMats = [];
    const leaderMat = new THREE.LineBasicMaterial({ color: 0xf6f1e8, transparent: true, depthFunc: THREE.AlwaysDepth, fog: false, toneMapped: false });
    const names = [
      ['Guard rail', 'rails', V(0.6, DECK_Y + RH, DZ + HALF)],
      ['Straight flight', 'stairs', V(0.8, 4.2, -15.5)],
      ['Deck system', 'deck', V(0.2, DECK_Y, DZ + HALF)],
      ['Primary column', 'primary', V(-2.2, 3.0, DZ + 1)],
      ['Secondary support', 'secondary', V(1.12, 2.6, DZ + 1.05)],
      ['Foundation', 'foundation', V(-2.2, 0.3, DZ + 1)],
    ];
    const tags = [];
    for (const [text, layer, at] of names) {
      const a = at.clone();
      a.y += LIFT[layer];
      // a phone crops the right end of the bridge: meet these two parts further in
      if (ctx.narrow && layer === 'rails') a.x = -5;
      if (ctx.narrow && layer === 'stairs') a.x = 0.1;
      if (ctx.narrow && layer === 'secondary') a.set(-1.25, MID - 0.4 + LIFT.secondary, -12.3); // the tall posts are out of a phone's frame
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, a]), leaderMat);
      line.renderOrder = 19;
      line.frustumCulled = false;
      const mat = annot(labelTex(text));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), mat);
      m.renderOrder = 20;
      labels.add(line, m);
      labelMats.push(mat);
      tags.push({ a, line, m });
    }
    // one wide soft shade behind the whole column, like the one behind the page text
    const shadeMat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, dithering: true,
      map: canvas(256, 256, (g) => {
        const k = g.createRadialGradient(128, 128, 0, 128, 128, 128);
        for (let i = 0; i <= 10; i++) k.addColorStop(i / 10, `rgba(8,8,11,${(0.84 * (1 - (i / 10) ** 3) ** 2).toFixed(3)})`);
        g.fillStyle = k;
        g.fillRect(0, 0, 256, 256);
      }) });
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shadeMat);
    shade.renderOrder = 18;
    shade.frustumCulled = false;
    labels.add(shade);
    // a small dot where each leader meets its part
    const dotMat = new THREE.PointsMaterial({ color: 0xf6f1e8, size: 7 * ctx.renderer.getPixelRatio(), sizeAttenuation: false, transparent: true, alphaTest: 0.02, depthFunc: THREE.AlwaysDepth, fog: false, toneMapped: false,
      map: canvas(64, 64, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 29, 0, 7); g.fill(); }) });
    const dots = new THREE.Points(new THREE.BufferGeometry().setFromPoints(tags.map((t) => t.a)), dotMat);
    dots.renderOrder = 19;
    dots.frustumCulled = false;
    labels.add(dots);
    group.add(labels);

    const TL = { pos: V(11, 7.4, 2.5), look: V(-11.5, 2.6, -19), fov: 44 };
    const tl = new THREE.Group();
    const tlCanvas = document.createElement('canvas');
    tlCanvas.width = 1280; tlCanvas.height = 440;
    const tlTex = new THREE.CanvasTexture(tlCanvas);
    tlTex.colorSpace = THREE.SRGBColorSpace; tlTex.anisotropy = 8;
    const drawTL = (active) => {
      const g = tlCanvas.getContext('2d');
      g.clearRect(0, 0, 1280, 440);
      // soft dark ground behind the hairlines, feathered at every edge
      g.save();
      g.translate(640, 220);
      g.scale(1, 440 / 1280);
      const bg = g.createRadialGradient(0, 0, 100, 0, 0, 640);
      bg.addColorStop(0, 'rgba(10,13,16,0.86)');
      bg.addColorStop(0.7, 'rgba(10,13,16,0.7)');
      bg.addColorStop(1, 'rgba(10,13,16,0)');
      g.fillStyle = bg;
      g.fillRect(-640, -640, 1280, 1280);
      g.restore();
      g.textBaseline = 'middle';
      TASKS.forEach(([name], i) => {
        const y = 45 + i * 50, on = i === active, done = i < active;
        g.font = `300 37px ${FONT}`;
        g.fillStyle = on ? '#fff' : done ? 'rgba(236,240,242,0.82)' : 'rgba(236,240,242,0.5)';
        g.fillText(name, 110, y);
        g.fillStyle = 'rgba(236,240,242,0.2)';
        g.fillRect(380, y, 800, 1.5);
        g.fillStyle = on ? '#e0473a' : done ? 'rgba(236,240,242,0.85)' : 'rgba(236,240,242,0.35)';
        g.fillRect(380 + i * 100, y - (on ? 4 : 2), 100, on ? 8 : 4);
      });
      tlTex.needsUpdate = true;
    };
    drawTL(0);
    let tlActive = 0;
    const playMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
    const tlMat = annot(tlTex);
    const tlPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 7.4 * 440 / 1280), tlMat);
    const play = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 2.4), playMat);
    tlPlane.renderOrder = 21; play.renderOrder = 22;
    tl.add(tlPlane, play);
    group.add(tl);
    const view = { pos: V(0, 0, 0), look: V(0, 0, 0), fov: 44 };
    const vf = V(0, 0, 0), vr = V(0, 0, 0), vu = V(0, 0, 0), up0 = V(0, 1, 0), tlBasis = new THREE.Matrix4();
    const placeTL = (p) => {
      cam(p, view);
      vf.copy(view.look).sub(view.pos).normalize();
      vr.crossVectors(vf, up0).normalize();
      vu.crossVectors(vr, vf);
      const half = Math.tan((view.fov / 2) * Math.PI / 180) * 12;
      tl.position.copy(view.pos).addScaledVector(vf, 12)
        .addScaledVector(vr, ctx.narrow ? 0 : half * 0.94).addScaledVector(vu, ctx.narrow ? half * 0.6 : -half * 0.64);
      tl.scale.setScalar(half / 5.2 * (ctx.narrow ? 0.54 : 1.02));
      tl.quaternion.setFromRotationMatrix(tlBasis.makeBasis(vr, vu, vf.negate()));
    };

    const rel = V(0, 0, 0), end = V(0, 0, 0);
    const placeLabels = (p) => {
      (ctx.narrow ? camNarrow : cam)(p, view);
      vf.copy(view.look).sub(view.pos).normalize();
      vr.crossVectors(vf, up0).normalize();
      vu.crossVectors(vr, vf);
      const el = ctx.renderer.domElement;
      const tanV = Math.tan((view.fov / 2) * Math.PI / 180), tanH = tanV * (el.width / el.height || 1.6);
      tlBasis.makeBasis(vr, vu, end.copy(vf).negate());
      // the column sits on the right; on a phone on the left, over the calm sky and trees
      const textX = ctx.narrow ? -0.91 : 0.644, kh = ctx.narrow ? 0.063 : 0.095;
      const at3 = (out, x, y, d) => out.copy(view.pos).addScaledVector(vf, d).addScaledVector(vr, x * d * tanH).addScaledVector(vu, y * d * tanV);
      let widest = 0;
      for (let i = 0; i < tags.length; i++) {
        const t = tags[i];
        const d = rel.copy(t.a).sub(view.pos).dot(vf);
        const y = Math.min(0.86, Math.max(-0.86, rel.dot(vu) / (d * tanV)));
        const h = d * tanV * kh;
        const wN = (t.m.material.map.userData.width / 96) * h / (d * tanH);
        widest = Math.max(widest, wN);
        // the leader stops short of the word; where the part is under the word, the word sits above the line
        let stop = textX - 0.012, lift = 0;
        if (ctx.narrow) {
          stop = textX + wN + 0.04;
          if (rel.dot(vr) / (d * tanH) < stop + 0.04) { stop = textX; lift = h * 0.6; }
        }
        at3(end, stop, y, d);
        const at = t.line.geometry.attributes.position;
        at.setXYZ(1, end.x, end.y, end.z);
        at.needsUpdate = true;
        at3(t.m.position, textX, y, d).addScaledVector(vr, h * (4 - 40 / 96)).addScaledVector(vu, lift);
        t.m.quaternion.setFromRotationMatrix(tlBasis);
        t.m.scale.setScalar(h);
      }
      at3(shade.position, textX + widest / 2, 0, 10);
      shade.quaternion.setFromRotationMatrix(tlBasis);
      shade.scale.set((ctx.narrow ? 1.25 : 0.68) * 10 * tanH, 1.7 * 10 * tanV, 1);
    };

    // ---------- camera ----------
    const K = [
      // p, pos, look, fov
      [0, [4.875, 1.667, 3.8], [-0.89, 3.21, -6.6], 37],
      [0.035, [4.7, 1.69, 3.2], [-1.1, 3.25, -7.2], 37.4],
      [0.13, [3.3, 2.4, 0.8], [-9.3, 4.2, -17.6], 44],
      [0.19, [3.2, 2.5, 0.4], [-9.7, 4.2, -18], 44],
      [0.33, [4.3, 6.4, 1.2], [-11, 3.6, -19], 46],
      [0.4, [4.6, 6.6, 1.5], [-11.2, 3.6, -19], 46],
      [0.47, EX.pos.toArray(), EX.look.toArray(), EX.fov],
      [0.54, [6, 10.6, 11.7], EX.look.toArray(), EX.fov],
      [0.6, [10, 7.4, 2.5], [-11.5, 2.6, -19], 44],
      [0.7, [9.2, 7.1, 2], [-11.3, 2.8, -19], 44],
      [0.76, [5.5, 8.6, -3], [-11, 3.6, -22], 47],
      [0.83, [-7.4, 7.75, -18.35], [-11.6, 4.3, -33], 52],
      [0.89, [-8.1, 7.7, -18.45], [-12, 4.4, -32], 52],
      [0.94, [-9.6, 7.65, -18.65], [-18, 5.3, -26], 50],
      [1, [CUT, DECK_Y + 2.2, DZ], [CUT - 10, DECK_Y + 0.8, DZ], 46],
    ];
    const comp = (i, j) => curve(K.map((k) => [k[0], k[i][j]]));
    const posC = [comp(1, 0), comp(1, 1), comp(1, 2)];
    const lookC = [comp(2, 0), comp(2, 1), comp(2, 2)];
    const fovC = curve(K.map((k) => [k[0], k[3]]), 0, 0);
    const cam = (p, out) => {
      out.pos.set(posC[0](p), posC[1](p), posC[2](p));
      out.look.set(lookC[0](p), lookC[1](p), lookC[2](p));
      out.fov = fovC(p);
      return out;
    };
    const camNarrow = (p, out) => {
      cam(p, out);
      const wide = sm(0.04, 0.13, p) * (1 - sm(0.74, 0.82, p));
      out.fov *= lerp(1, 1.4, wide);
      const open = sm(0.4, 0.46, p) * (1 - sm(0.55, 0.6, p));
      out.fov *= 1 + 0.08 * open;
      const turn = -0.1 * wide * (1 - open), dx = out.look.x - out.pos.x, dz = out.look.z - out.pos.z;
      out.look.x = out.pos.x + dx * Math.cos(turn) + dz * Math.sin(turn);
      out.look.z = out.pos.z + dz * Math.cos(turn) - dx * Math.sin(turn);
      out.look.y -= out.look.distanceTo(out.pos) * 0.17 * wide;
      out.fov = lerp(out.fov, 62, sm(0.9, 1, p));
      return out;
    };

    // ---------- update ----------
    const trainZ = curve([[0, -19.5], [0.15, -17.5], [0.4, -13], [0.46, -12]]);
    const taskOf = {};
    TASKS.forEach(([, ls], i) => ls.forEach((n) => { taskOf[n] = i; }));
    const update = (p, t = 0) => {
      const up = sm(0.4, 0.465, p) * (1 - sm(0.545, 0.575, p));
      for (const n of LAYERS) {
        const L = layers[n];
        let opacity = 1, glowK = 0, y = LIFT[n] * up;
        if (p > 0.56 && p < 0.765) {
          const s = (p - (T0 + taskOf[n] * TS)) / TS;
          if (p < T0 - 0.004) opacity = 1 - sm(0.562, 0.578, p);
          else {
            opacity = sm(0, 0.45, s);
            y = (1 - sm(0, 0.75, s)) * (n === 'substructure' ? 0 : 1.3);
            glowK = sm(0, 0.2, s) * (1 - sm(1.0, 1.45, s)) * (1 - sm(0.745, 0.763, p));
          }
        }
        L.group.position.y = y;
        L.group.visible = opacity > 0.005;
        for (let i = 0; i < L.mats.length; i++) {
          L.mats[i].opacity = opacity;
          L.mats[i].emissiveIntensity = glowK * 0.45;
        }
      }
      const rk = layers.rails.mats[0].opacity;
      parapetMat.opacity = 0.7 * rk;
      parapetMat.visible = rk > 0.3;
      ghostMat.opacity = 0.11 * sm(0.562, 0.585, p) * (1 - sm(0.73, 0.76, p));
      ghost.visible = ghostMat.opacity > 0.005;

      planL.draw = sm(0.015, 0.17, p);
      planL.visible = p < 0.78 && planL.draw > 0.001;

      const lk = sm(0.45, 0.475, p) * (1 - sm(0.545, 0.56, p));
      labels.visible = lk > 0.01;
      if (labels.visible) placeLabels(p);
      leaderMat.opacity = lk * 0.7;
      dotMat.opacity = lk * 0.9;
      for (let i = 0; i < labelMats.length; i++) labelMats[i].opacity = lk;
      shadeMat.opacity = lk;

      const tk = sm(0.57, 0.59, p) * (1 - sm(0.735, 0.755, p));
      tl.visible = tk > 0.01;
      if (tl.visible) placeTL(p);
      tlMat.opacity = tk; playMat.opacity = tk * 0.9;
      const prog = Math.min(7.999, Math.max(0, (p - T0) / TS));
      const active = Math.floor(prog);
      if (active !== tlActive) { tlActive = active; drawTL(active); }
      play.position.set(((380 + prog * 100) / 1280 - 0.5) * 7.4, 0, 0.01);

      // the train: as in the photograph, rolling on under the story, and again below the deck
      photoBlock.visible = p < 0.2;
      const first = p < 0.6;
      train.visible = first ? p < 0.46 : p > 0.75;
      train.position.z = first ? trainZ(p) : lerp(-72, -24, sm(0.75, 1, p));
      train.position.y = first ? -8 * sm(0.4, 0.45, p) : 0;
      const to = first ? 1 : sm(0.75, 0.78, p);
      for (let i = 0; i < trainMats.length; i++) trainMats[i].opacity = to;
      for (let i = 0; i < smears.length; i++) smears[i].m.opacity = to * smears[i].k;
      headGlow.opacity = 0.8 * to;

      const loose = sm(0.9, 0.99, p);
      setPlates(loose, t);
      setFlakes(loose, t);
      glowNear.opacity = 0.3 + 0.4 * sm(0.78, 1, p);
      glowFar.opacity = 0.25 + 0.5 * sm(0.78, 1, p);
      guides.visible = up > 0.01;
      guideMat.opacity = 0.38 * sm(0.35, 1, up);
      lit.emissiveIntensity = 0.9 + 1.0 * sm(0.78, 1, p);
      if (litQuiet) litQuiet.emissiveIntensity = lit.emissiveIntensity;
    };
    update(0, 0);

    // ---------- light ----------
    const P = ctx.look.presets;
    const B07 = {
      ...P.overcast, zenith: [0.52, 0.55, 0.6], horizon: [0.89, 0.86, 0.82], cloud: [0.96, 0.94, 0.91], cloudShade: [0.55, 0.55, 0.57],
      fogColor: [0.74, 0.72, 0.69], fogDensity: 0.0034, mist: 0.006, sunColor: [1.0, 0.89, 0.77], sunInt: 2.5, sunAz: 48, sunEl: 30,
      hemiSky: [0.85, 0.83, 0.82], hemiGround: [0.34, 0.29, 0.25], hemiInt: 1.15, envInt: 0.5, glow: 0.06,
      shadowTint: [0.008, 0.006, 0.006], mono: [1.06, 1.0, 0.93], monoAmt: 0.24, contrast: 0.34, exposure: 1.16,
    };
    const EVENING = { ...P.evening, sunAz: 35, sunEl: 16, fogColor: [0.62, 0.48, 0.42], fogDensity: 0.0045 };
    const lookState = (p) => {
      // past the photograph's viewpoint the air clears by a third
      const clear = sm(0.1, 0.3, p);
      // towards the end the day turns to a golden evening; about.js takes it from there
      const dusk = sm(0.86, 1, p);
      const state = ctx.look.mix(B07, EVENING, dusk);
      state.fogDensity *= 1 - 0.34 * clear * (1 - dusk);
      state.mist *= 1 - 0.34 * clear * (1 - dusk);
      return state;
    };

    // whoever is about to draw takes the scene, as it was left
    const holder = new THREE.Group();
    const claim = (parent) => {
      if (group.parent !== parent) parent.add(group);
      group.position.y = 0;
      group.visible = true;
    };
    claim(holder);

    return {
      group: holder, world: group, claim, animate: update, cam, camNarrow, look: lookState, bridge,
      dim,
      update(p, t) { claim(holder); bridge.show(true); dim.dark.value = dim.haze.value = 0; update(p, t); },
      // the walk ends on the deck, DECK_Y above this chapter's floor
      exit: { pos: [XEND, DZ], y: DECK_Y, heading: Math.PI / 2 },
      life: [
        { type: 'gulls', chance: 0.5, p: [0.08, 0.4], from: [14, 11, -34], to: [-30, 13, -22], area: [12, 4, 10], count: 6, every: [14, 30] },
        { type: 'drizzle', chance: 0.3, p: [0, 0.74], area: [30, 10, 40], every: [30, 60] },
        { type: 'drizzle', chance: 0.3, p: [0.78, 0.92], area: [30, 10, 40], floor: DECK_Y, every: [30, 60] },
        { type: 'paper', chance: 0.15, p: [0.02, 0.3], from: [-1.9, 0.05, -3], to: [-3.1, 0.05, -22], count: 1, every: [20, 40] },
      ],
    };
}
