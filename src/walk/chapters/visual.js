// Visualisation: walking through pictures. Six renders are openings at life size, straight ahead, each in
// a frame that belongs to it. The camera goes into one until it fills the frame, the picture parts, and
// the next stands behind. The walk ends on the bridge photograph that the next chapter brings to life.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { materials, canvasTex, glowMat, quad, STILL, TAN, fit, screenAspect, gradeUniforms, setGrade, trueColour, picturePlane, pictureState } from './hiraeth/lib.js';

const sm = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;
const W = 12; // every opening is twelve metres wide
const S = 14; // metres from one to the next
// scroll windows during which each picture rests
const REST = [[0, 0.14], [0.22, 0.3], [0.38, 0.46], [0.54, 0.62], [0.7, 0.78], [0.86, 0.935], [0.985, 1]];

// hand made depth: -1 near, 0 the picture plane, 1 far. u across, v down.
const blob = (u, v, cu, cv, ru, rv) => Math.max(0, 1 - Math.hypot((u - cu) / ru, (v - cv) / rv));
const soft = (x) => Math.min(1, x * 1.8);
const DEPTH = [
  // still life: garden far behind, glasses and doughnut near, the plank running towards us
  (u, v) => lerp(0.85, -0.1, sm(v, 0.2, 0.62)) - 0.7 * soft(blob(u, v, 0.45, 0.55, 0.3, 0.6)) - 0.5 * sm(v, 0.72, 1),
  // balcony: mountains far, rail and chair, then the floor coming in
  (u, v) => lerp(0.9, 0.15, sm(v, 0.35, 0.65)) - 0.45 * sm(v, 0.7, 1) - 0.4 * soft(blob(u, v, 0.33, 0.65, 0.12, 0.3)),
  // cabin in the snow: sky and mountains, the house, the snow bank in front
  (u, v) => lerp(0.9, 0, sm(v, 0.15, 0.6)) - 0.55 * sm(v, 0.68, 1) - 0.25 * soft(blob(u, v, 0.35, 0.55, 0.4, 0.45)),
  // corridor: deepest at the far door
  (u, v) => 0.9 * soft(blob(u, v, 0.5, 0.55, 0.5, 0.55)) - 0.25 * sm(Math.abs(u - 0.5), 0.3, 0.5) - 0.2 * sm(v, 0.75, 1),
  // terrace: far end of the walk, then the chairs in front
  (u, v) => 0.7 * soft(blob(u, v, 0.4, 0.2, 0.55, 0.6)) - 0.5 * sm(v, 0.6, 0.95) - 0.4 * sm(0.2 - u, 0, 0.2),
  // courtyard: sky, the bridge behind the tree, ambulances near
  (u, v) => lerp(0.8, 0, sm(v, 0.25, 0.7)) - 0.5 * soft(blob(u, v, 0.18, 0.88, 0.45, 0.35)) - 0.3 * sm(Math.abs(u - 0.5), 0.3, 0.5),
  // the bridge photograph stays flat, to hand over exactly
  null,
];

// [sheet, crop in pixels of the sheet]
const MAIN = [
  [23, STILL],
  [24, [808, 62, 1585, 478]],
  [25, [0, 140, 1600, 900]],
  [26, [0, 170, 798, 790]],
  [27, [0, 4, 1600, 896]],
  [28, [803, 190, 1600, 810]],
];
// the other renders of a sheet, passing at the sides
const SIDES = {
  1: [[24, [0, 20, 800, 900]], [24, [802, 482, 1600, 900]]],
  3: [[26, [800, 53, 1600, 502]], [26, [800, 506, 1600, 900]]],
  5: [[28, [0, 0, 800, 450]], [28, [0, 453, 800, 900]]],
};

export default {
  key: 'visual',
  async build(ctx) {
    const { kit, look, mats, renderer } = ctx;
    const group = new THREE.Group();
    const R = kit.rand(61);
    const M = await materials(mats, {
      boards: ['timber', 0xa98460, { emissive: 0x241a0e }],
      plank: ['timber', 0xb59a7c, { emissive: 0x17100a }],
      cabin: ['timber', 0xb87552, { emissive: 0x2a140a }],
      slats: ['timber', 0x6a4c38, { emissive: 0x0d0805 }],
      trim: ['plaster', 0xf1ece2, { emissive: 0x2a2824 }],
      snow: ['plaster', 0xffffff, { emissive: 0x4a4e55 }],
      render: ['plaster', 0xe4e0d6, { emissive: 0x201f1b }],
      stone: ['concrete', 0x55524e, { roughness: 0.35 }],
      brass: ['brass', 0xd0a456, { emissive: 0x3a2809 }],
      steel: ['steelgrey', 0xb8bec4, {}],
      dark: [null, null, { color: 0x17181a, roughness: 0.45, metalness: 0.5 }],
      red: [null, null, { color: 0x7e1f22, roughness: 0.4, metalness: 0.35, emissive: 0x1a0405 }],
      lamp: [null, null, { color: 0, emissive: 0xfff2dc, emissiveIntensity: 1.2 }],
      glass: [null, null, { color: 0xdfe8ea, roughness: 0.03, metalness: 0.9, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 3 }],
      beer: [null, null, { color: 0xb9740f, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.82, emissive: 0x3a2000 }],
    });
    for (const m of Object.values(M)) m.vertexColors = false;

    const grade = gradeUniforms();
    const sheets = {};
    for (const n of [23, 24, 25, 26, 27, 28]) {
      sheets[n] = await kit.texture(`assets/img/m${n}.webp`, { srgb: false });
      sheets[n].anisotropy = renderer.capabilities.getMaxAnisotropy();
    }
    const bridge = await kit.texture('assets/3d/hiraeth/bridge-b07.webp', { srgb: false });
    bridge.anisotropy = 8;

    const sizes = MAIN.map(([, c]) => [W, (W * (c[3] - c[1])) / (c[2] - c[0])]);
    sizes.push([W, (W * 629) / 1111]);
    const mats3 = new Map();
    const tc = (tex) => { if (!mats3.has(tex)) mats3.set(tex, trueColour(tex, grade)); return mats3.get(tex); };
    const deep = []; // the material of each main picture, to let its depth in as it comes to rest

    // ---------- stations: each has a left and a right half that part ----------
    const stations = sizes.map(([w, h], k) => {
      const root = new THREE.Group();
      root.position.z = -k * S;
      const halves = [new THREE.Group(), new THREE.Group()];
      root.add(...halves);
      group.add(root);
      return { root, halves, w, h, parts: [new Map(), new Map()] };
    });
    const put = (k, side, key, g) => {
      const m = stations[k].parts[side];
      if (!m.has(key)) m.set(key, []);
      m.get(key).push(g.index ? g.toNonIndexed() : g);
    };
    // a box, cut at the parting line so each half takes its share
    const box = (k, key, x0, x1, y0, y1, z0, z1) => {
      for (const [side, a, c] of [[0, x0, Math.min(x1, 0)], [1, Math.max(x0, 0), x1]]) {
        if (c - a < 1e-3) continue;
        const g = new THREE.BoxGeometry(c - a, y1 - y0, z1 - z0);
        g.translate((a + c) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        put(k, side, key, g);
      }
    };
    const solid = (k, key, g, x, y, z, rz = 0) => { if (rz) g.rotateZ(rz); g.translate(x, y, z); put(k, x < 0 ? 0 : 1, key, g); };

    stations.forEach((st, k) => {
      const { w, h } = st, hw = w / 2, hh = h / 2;
      // the picture itself, in two halves
      if (k < 6) {
        const [n, crop] = MAIN[k];
        deep[k] = trueColour(sheets[n], grade);
        for (const side of [0, 1]) {
          const pic = new THREE.Mesh(picturePlane(w, h, crop, { depth: DEPTH[k], eye: fit(w, h, screenAspect()) * 0.97, seg: 90, u0: side * 0.5, u1: side * 0.5 + 0.5 }), deep[k]);
          pic.frustumCulled = false;
          st.halves[side].add(pic);
        }
      } else st.halves[0].add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), tc(bridge)));
      (SIDES[k] || []).forEach(([n, crop], i) => {
        const sw = 5.2, sh = (sw * (crop[3] - crop[1])) / (crop[2] - crop[0]), s = i ? 1 : -1;
        const pic = new THREE.Mesh(picturePlane(sw, sh, crop), tc(sheets[n]));
        pic.position.set(s * (hw + 3.6), i ? -0.3 : 0.2, 0.9);
        pic.rotation.y = -s * 0.35;
        st.halves[i].add(pic);
      });
    });

    const table = new THREE.Group();
    stations[0].root.add(table);

    // ---------- the frames ----------
    const wall = (k, key, t = 0.07, front = 0.05) => { // the wall around an opening, far wider than the view
      const { w, h } = stations[k], hw = w / 2, hh = h / 2, z0 = front - t;
      box(k, key, -26, -hw, -18, 18, z0, front);
      box(k, key, hw, 26, -18, 18, z0, front);
      box(k, key, -hw, hw, hh, 18, z0, front);
      box(k, key, -hw, hw, -18, -hh, z0, front);
    };
    const reveal = (k, key, d, out = 0.18) => { // a lining standing proud of the wall
      const { w, h } = stations[k], hw = w / 2, hh = h / 2;
      box(k, key, -hw - out, -hw, -hh - out, hh + out, 0, d);
      box(k, key, hw, hw + out, -hh - out, hh + out, 0, d);
      box(k, key, -hw, hw, hh, hh + out, 0, d);
      box(k, key, -hw, hw, -hh - out, -hh, 0, d);
    };
    const boards = (k, key, step, proud) => { // horizontal cladding with shadow lines
      const { w, h } = stations[k], hw = w / 2, hh = h / 2;
      for (let y = -10; y < 10; y += step) {
        const inside = y + step > -hh - 0.2 && y < hh + 0.2;
        const d = proud * (0.6 + R() * 0.6);
        if (inside) {
          box(k, key, -20, -hw - 0.2, y + 0.04, y + step - 0.02, 0.05, 0.05 + d);
          box(k, key, hw + 0.2, 20, y + 0.04, y + step - 0.02, 0.05, 0.05 + d);
        } else box(k, key, -20, 20, y + 0.04, y + step - 0.02, 0.05, 0.05 + d);
      }
    };

    // 0. still life: a boarded wall, a weathered table edge below with real glass on it
    {
      const hh = stations[0].h / 2;
      wall(0, 'boards'); boards(0, 'boards', 0.55, 0.06); reveal(0, 'plank', 0.02, 0.16);
      // the table stands up into view once the picture has been seen whole
      const put0 = (key, g, x, y, z) => { const m = new THREE.Mesh(g, M[key]); m.position.set(x, y, z); table.add(m); };
      for (let i = 0; i < 3; i++) put0('plank', new THREE.BoxGeometry(18, 0.13, 0.36), 0, -2.42 - R() * 0.015, 0.75 + i * 0.375);
      put0('plank', new THREE.BoxGeometry(18, 0.22, 0.08), 0, -2.57, 1.72);
      const tumbler = (x, z, r, tall, fill) => {
        const pts = [[0.001, 0], [r * 0.78, 0], [r * 0.82, 0.05], [r * 0.9, tall * 0.5], [r, tall], [r * 0.94, tall], [r * 0.76, 0.07]].map(([a, c]) => new THREE.Vector2(a, c));
        put0('glass', new THREE.LatheGeometry(pts, 32), x, -2.35, z);
        if (fill) put0('beer', new THREE.CylinderGeometry(r * 0.87, r * 0.77, tall * fill, 32), x, -2.29 + (tall * fill) / 2, z);
      };
      tumbler(2.35, 1.35, 0.21, 0.72, 0.68);
      tumbler(2.8, 1.05, 0.17, 0.55, 0);
    }
    // 1. lakeview: a timber cabin window, white joinery, snow lying on the sill
    {
      const hw = stations[1].w / 2, hh = stations[1].h / 2;
      wall(1, 'cabin'); boards(1, 'cabin', 0.42, 0.09); reveal(1, 'trim', 0.34, 0.24);
      box(1, 'trim', -hw - 0.6, hw + 0.6, -hh - 0.46, -hh - 0.24, 0, 0.62);
      for (let x = -hw - 0.4; x < hw + 0.4; x += 0.32) solid(1, 'snow', new THREE.SphereGeometry(0.2 + R() * 0.16, 12, 8).scale(1.5, 0.42, 1), x, -hh - 0.25, 0.32 + R() * 0.12);
      box(1, 'trim', -hw - 0.5, hw + 0.5, hh + 0.24, hh + 0.5, 0, 0.4);
    }
    // 2. cabin in the snow: a porch of logs
    {
      const hw = stations[2].w / 2, hh = stations[2].h / 2;
      wall(2, 'boards');
      const log = (len, r) => { const g = new THREE.CylinderGeometry(r * 0.94, r, len, 14); return g; };
      for (const s of [-1, 1]) {
        solid(2, 'plank', log(hh * 2 + 1.4, 0.34), s * (hw + 0.3), 0, 0.5);
        solid(2, 'plank', log(3.4, 0.17), s * (hw - 0.65), hh - 0.6, 0.55, s * 0.82);
      }
      for (const [y, z, r] of [[hh + 0.3, 0.55, 0.34], [hh + 0.95, 0.3, 0.3]]) for (const s of [-1, 1]) solid(2, 'plank', log(9, r), s * 4.5, y, z, Math.PI / 2);
      for (let x = -9; x < 9; x += 0.5) solid(2, 'snow', new THREE.SphereGeometry(0.3 + R() * 0.2, 12, 8).scale(1.6, 0.36, 1.2), x, hh + 1.22, 0.3);
      for (let x = -9; x < 9; x += 0.55) solid(2, 'snow', new THREE.SphereGeometry(0.35 + R() * 0.35, 12, 8).scale(1.5, 0.4, 1.3), x, -hh - 0.35 - R() * 0.12, 0.5 + R() * 0.7);
      box(2, 'snow', -20, 20, -hh - 1.2, -hh - 0.42, 0, 2.4);
    }
    // 3. Amity: the corridor itself, dark slats, stone floor, ceiling grid and light fittings
    {
      const hw = stations[3].w / 2, hh = stations[3].h / 2;
      wall(3, 'render'); reveal(3, 'dark', 0.2, 0.08);
      for (const s of [-1, 1]) for (let x = hw + 0.3; x < 17; x += 0.36) box(3, 'slats', Math.min(s * x, s * (x + 0.26)), Math.max(s * x, s * (x + 0.26)), -hh, hh + 2, 0.05, 0.18 + R() * 0.07);
      box(3, 'stone', -20, 20, -hh - 0.3, -hh - 0.02, 0, 4.2);
      box(3, 'trim', -20, 20, hh + 0.12, hh + 0.3, 0, 3.2);
      for (let x = -14; x <= 14; x += 1.2) box(3, 'steel', x - 0.015, x + 0.015, hh + 0.1, hh + 0.12, 0, 3.2);
      for (const x of [-4.2, 4.2]) box(3, 'lamp', x - 0.7, x + 0.7, hh + 0.09, hh + 0.115, 1.2, 1.55);
    }
    // 4. the brass jali: the render behind a screen that slides open
    {
      wall(4, 'slats'); reveal(4, 'brass', 0.45, 0.3); boards(4, 'slats', 0.3, 0.1);
    }
    // 5. Anthena: the red portal between white rendered wings
    {
      const hw = stations[5].w / 2, hh = stations[5].h / 2;
      wall(5, 'render'); reveal(5, 'red', 0.55, 0.3);
      box(5, 'red', -20, 20, hh + 0.75, hh + 1.15, 0, 0.5);
      box(5, 'stone', -20, 20, -hh - 0.7, -hh - 0.3, 0, 1.8);
      for (let x = -hw; x <= hw + 0.1; x += 2) box(5, 'dark', x - 0.05, x + 0.05, hh + 0.3, hh + 0.75, 0.1, 0.18);
      box(5, 'glass', -hw, hw, hh + 0.3, hh + 0.75, 0.12, 0.14);
      for (const s of [-1, 1]) for (let y = -4; y <= 4; y += 2.6) box(5, 'trim', Math.min(s * (hw + 8), s * (hw + 9.2)), Math.max(s * (hw + 8), s * (hw + 9.2)), y, y + 1.7, 0.05, 0.2);
    }

    // merge each half
    for (const st of stations) {
      st.parts.forEach((map, side) => {
        for (const [key, list] of map) {
          const g = mergeGeometries(list, false);
          const m = new THREE.Mesh(g, M[key]);
          m.receiveShadow = true;
          st.halves[side].add(m);
        }
      });
    }

    // the jali screen over the fifth picture
    const lattice = canvasTex(512, 512, (g, s) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
      g.strokeStyle = '#fff'; g.lineWidth = 13;
      const d = s / 4;
      g.beginPath();
      for (let i = -4; i <= 8; i++) { g.moveTo(i * d, 0); g.lineTo(i * d + s, s); g.moveTo(i * d, 0); g.lineTo(i * d - s, s); g.moveTo(0, i * d); g.lineTo(s, i * d); }
      g.stroke();
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
        g.beginPath(); g.arc(i * d, j * d, d * 0.27, 0, 7); g.stroke();
      }
    }, { srgb: false, repeat: true });
    lattice.repeat.set(1.3, 1.45);
    const screenMat = M.brass.clone();
    screenMat.onBeforeCompile = M.brass.onBeforeCompile;
    screenMat.customProgramCacheKey = M.brass.customProgramCacheKey;
    Object.assign(screenMat, { alphaMap: lattice, alphaTest: 0.5, side: THREE.DoubleSide });
    const screens = [-1, 1].map((s) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W / 2, stations[4].h), screenMat);
      m.position.set((s * W) / 4, 0, 0.7);
      stations[4].root.add(m);
      return m;
    });

    // each picture's light on its frame
    stations.forEach((st, k) => {
      if (k === 6) return;
      const [n, c] = MAIN[k];
      const small = document.createElement('canvas');
      small.width = 8; small.height = 5;
      small.getContext('2d').drawImage(sheets[n].image, c[0], c[1], c[2] - c[0], c[3] - c[1], 0, 0, 8, 5);
      const halo = canvasTex(256, 192, (g, w, h) => {
        g.filter = 'blur(18px)';
        g.drawImage(small, 36, 30, w - 72, h - 60);
        g.filter = 'none';
        g.fillStyle = '#000';
        const ow = (w * st.w) / (st.w + 5), oh = (h * st.h) / (st.h + 5);
        g.fillRect((w - ow) / 2, (h - oh) / 2, ow, oh);
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(st.w + 5, st.h + 5), glowMat(halo, 0xffffff, 0.3));
      m.position.z = 0.66;
      st.root.add(m);
      st.halo = m;
    });

    // falling snow before the two cabins
    const snowGeo = new THREE.BufferGeometry();
    const flakes = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) flakes.set([(R() - 0.5) * 18, (R() - 0.5) * 12, R() * 6], i * 3);
    snowGeo.setAttribute('position', new THREE.BufferAttribute(flakes, 3));
    const dot = canvasTex(32, 32, (g) => {
      const r = g.createRadialGradient(16, 16, 0, 16, 16, 15);
      r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    });
    const snowMat = new THREE.PointsMaterial({ map: dot, size: 0.06, transparent: true, opacity: 0.8, depthWrite: false, fog: false });
    const snow = [1, 2].map((k) => { const pts = [new THREE.Points(snowGeo, snowMat), new THREE.Points(snowGeo, snowMat)]; pts[1].position.y = 12; stations[k].root.add(...pts); return pts; });

    // ---------- camera ----------
    // where the camera stands before picture k: a little back, then pushed in as the rest goes on
    const restZ = (k, q, aspect) => -k * S + fit(stations[k].w, stations[k].h, aspect) * lerp(1.02, k === 6 ? 1.02 : 0.9, q);
    const state = { k: 0, u: 0 }; // station, and how far on towards the next
    const where = (p, out, aspect) => {
      let k = 0;
      while (k < REST.length - 1 && p > REST[k + 1][0]) k++;
      const [a, c] = REST[k];
      const q = Math.min(1, Math.max(0, (p - a) / (c - a)));
      state.k = k;
      state.u = k < REST.length - 1 ? Math.min(1, Math.max(0, (p - c) / (REST[k + 1][0] - c))) : 0;
      let z = restZ(k, k === 6 ? 0 : q, aspect);
      if (state.u > 0) z = lerp(z, restZ(k + 1, 0, aspect), sm(state.u, 0, 1));
      // the sideways drift that gives the layers their depth, nothing at either end
      const drift = Math.sin(q * Math.PI) * (k % 2 ? 0.22 : -0.22) * (k === 6 ? 0 : 1) * (state.u > 0 ? 0 : 1);
      out.pos.set(drift, 0, z);
      out.look.set(drift * 0.4, 0, z - 8);
      out.fov = 50;
    };
    const cam = (p, out) => where(p, out, screenAspect());
    const camNarrow = (p, out) => {
      where(p, out, screenAspect());
      // portrait: the picture sits in the upper half, above the text
      out.look.y -= 8 * TAN * 0.34 * sm(p, 0.02, 0.1) * (1 - sm(p, 0.95, 0.99));
    };

    const P0 = look.presets;
    const framed = pictureState(P0);
    const lookAt = (p) => (p >= 0.97 ? look.mix(framed, 'overcast', sm(p, 0.97, 1) * 0.3) : framed);
    const tmp = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50 };

    const update = (p, t) => {
      setGrade(grade, lookAt(p));
      table.position.y = 0.45 - 1.8 * (1 - sm(p, 0.025, 0.085)) - 3 * sm(p, 0.145, 0.175);
      table.visible = p > 0.02 && p < 0.18;
      where(p, tmp, screenAspect());
      const { k, u } = state;
      stations.forEach((st, i) => {
        st.root.visible = i === k || (u > 0 && i === k + 1);
        const open = i === k ? sm(u, 0.04, 0.5) : 0;
        st.halves[0].position.x = -open * 11;
        st.halves[1].position.x = open * 11;
        if (st.halo) st.halo.visible = !(i === k && u > 0.04);
      });
      for (let i = 0; i < 6; i++) deep[i].uniforms.uPop.value = i === k ? 1 - sm(u, 0, 0.2) : sm(u, 0.75, 1);
      // the screen slides open as the camera comes to it
      const slide = k >= 4 ? 1 : k === 3 ? sm(u, 0.55, 0.98) : 0;
      screens[0].position.x = -W / 4 - slide * W * 0.56 - (k === 4 ? sm(u, 0.04, 0.5) * 11 : 0);
      screens[1].position.x = W / 4 + slide * W * 0.56 + (k === 4 ? sm(u, 0.04, 0.5) * 11 : 0);
      for (const pair of snow) {
        const y = -((t * 0.55) % 12);
        pair[0].position.y = y; pair[1].position.y = y + 12;
      }
    };

    return { group, cam, camNarrow, look: lookAt, update, exit: { pos: [0, -6 * S], heading: 0 } };
  },
};
