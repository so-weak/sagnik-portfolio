// 03 The Babylon (m04 to m06): brick eating house under hanging gardens, rose dusk into night.
import * as B from './babylon/building.js';
import { Garden } from './babylon/plants.js';
import * as PV from './parkview/site.js';

const CX = 8, CZ = -48, YAW = -62 * Math.PI / 180;
const COS = Math.cos(YAW), SIN = Math.sin(YAW);
// building space -> chapter space
const toW = (x, y, z) => [CX + x * COS + z * SIN, y, CZ - x * SIN + z * COS];

const { GX, GZ, PL, FF, TE, RF, POSE } = B;
// where the opening camera looks on the east wall (building space)
const CUT = { y: 1.9, z: -1.15 };

export default {
  key: 'babylon',
  async build(ctx) {
    const { THREE, kit, mats, life, look: L } = ctx;
    const { smooth, lerp, rand } = kit;
    const R = rand(31);
    const group = new THREE.Group();
    const bg = new THREE.Group(); bg.position.set(CX, 0, CZ); bg.rotation.y = YAW; group.add(bg);

    const [brick, concrete, steel, timber, glassM, cobbles, brickRed, mortar, soil] = await Promise.all([
      mats.get('brick', { repeat: 1.84 }), mats.get('concrete'), mats.get('steelblack'), mats.get('timber', { tint: 0xa88868 }),
      mats.get('glass'), mats.get('cobbles', { repeat: 1.3 }), mats.make('plaster', { tint: 0xffffff }), mats.get('concrete', { tint: 0xa89c90 }), mats.get('soil'),
    ]);

    /* ---------------- batching ---------------- */
    const v3 = new THREE.Vector3(), sc = new THREE.Vector3(), q = new THREE.Quaternion(), eu = new THREE.Euler(), m4 = new THREE.Matrix4(), col = new THREE.Color();
    const unit = new THREE.BoxGeometry(1, 1, 1);
    // merged boxes per (parent, material)
    const batches = new Map();
    const box = (parent, mat, x0, y0, z0, x1, y1, z1) => {
      let map = batches.get(parent); if (!map) batches.set(parent, map = new Map());
      let list = map.get(mat); if (!list) map.set(mat, list = []);
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      list.push(g);
      return g;
    };
    const flush = () => {
      for (const [parent, map] of batches) for (const [mat, list] of map) {
        const mesh = new THREE.Mesh(kit.merge(list), mat);
        mesh.castShadow = !mat.transparent && !mat.isMeshBasicMaterial; mesh.receiveShadow = !mat.isMeshBasicMaterial;
        parent.add(mesh); list.forEach((g) => g.dispose());
      }
      batches.clear();
    };
    // instanced boxes: [x,y,z, sx,sy,sz, ry, rz, colour]
    const inst = (parent, mat, list, { shadow = true } = {}) => {
      const mesh = new THREE.InstancedMesh(unit, mat, list.length);
      list.forEach((a, i) => {
        eu.set(0, a[6] || 0, a[7] || 0); q.setFromEuler(eu);
        mesh.setMatrixAt(i, m4.compose(v3.set(a[0], a[1], a[2]), q, sc.set(a[3], a[4], a[5])));
        if (a[8] !== undefined) mesh.setColorAt(i, col.setHex(a[8]));
      });
      mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.computeBoundingSphere();
      parent.add(mesh);
      return mesh;
    };
    const BRICKS = [0x80493f, 0x874e43, 0x764239, 0x8c5446, 0x6e3e37, 0x7d473d, 0x845044, 0x683b35, 0x925a4a, 0x7a443a]; // the scanned brick's own range
    const unitBrick = await mats.make('plaster', { tint: 0xffffff });
    const brickTone = () => (R() < 0.05 ? 0x4c332f : BRICKS[(R() * BRICKS.length) | 0]);

    /* ---------------- stage groups: the house completes itself ---------------- */
    const stages = {};
    const STAGE = ['base', 'g', 's1', 'f', 's2', 'r', 'fit'];
    for (const k of STAGE) { stages[k] = new THREE.Group(); bg.add(stages[k]); }

    /* walls, slabs */
    for (const w of B.WALLS) {
      const mat = w.mat === 'brick' ? brick : w.mat === 'plaster' ? brickRed : mortar;
      B.wallRuns(w, (a, b, y0, y1) => {
        if (w.axis === 'x') box(stages[w.stage], mat, a, y0, w.at - w.t / 2, b, y1, w.at + w.t / 2);
        else box(stages[w.stage], mat, w.at - w.t / 2, y0, a, w.at + w.t / 2, y1, b);
      });
    }
    brickRed.color.setHex(0x9a5a4a);
    for (const s of B.SLABS) {
      box(stages[s.stage], concrete, s.x0, s.y, s.z0, s.x1, s.y + s.h - (s.stage === 'base' ? 0 : 0.02), s.z1);
    }
    // brick-on-edge course along every exposed floor edge, and stone copings
    const edge = [];
    const soldier = (stage, x0, z0, x1, z1, y, h = 0.22) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 0.075), ry = -Math.atan2(z1 - z0, x1 - x0);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        (edge[stage] ||= []).push([lerp(x0, x1, t), y, lerp(z0, z1, t), 0.065, h, 0.11, ry, 0, brickTone()]);
      }
    };
    soldier('s1', GX[6], GZ.C + 0.36, GX[1] + 0.3, GZ.C + 0.36, FF - 0.12);
    soldier('s1', GX[1] + 0.3, GZ.C + 0.3, GX[1] + 0.3, GZ.A - 0.2, FF - 0.12);
    soldier('s2', GX[6], GZ.C + 0.36, GX[3], GZ.C + 0.36, TE - 0.12);
    soldier('s2', GX[3] + 0.2, GZ.C + 0.3, GX[3] + 0.2, GZ.A, TE - 0.12);
    // soldier courses over the ground floor and first floor openings on the south
    for (const [stage, y] of [['g', FF - 0.42], ['f', TE - 0.44]]) soldier(stage, GX[6] + 0.3, GZ.C + 0.14, GX[3] - 0.3, GZ.C + 0.14, y, 0.2);

    /* piers: the same scanned brick as the walls, so the building is one material */
    // mortar cores and stone caps of the piers rise with the bricks
    const cores = new THREE.Group(); bg.add(cores);
    for (const p of B.PIERS) {
      const c = p.s;
      box(cores, brick, p.x - c / 2, p.y0, p.z - c / 2, p.x + c / 2, p.y1, p.z + c / 2);
      box(stages.fit, concrete, p.x - p.s / 2 - 0.05, p.y1, p.z - p.s / 2 - 0.05, p.x + p.s / 2 + 0.05, p.y1 + 0.09, p.z + p.s / 2 + 0.05);
      box(stages.base, concrete, p.x - p.s / 2 - 0.05, p.y0, p.z - p.s / 2 - 0.05, p.x + p.s / 2 + 0.05, p.y0 + 0.22, p.z + p.s / 2 + 0.05);
    }

    /* herringbone brickwork of the entrance wing */
    {
      const list = [], u = 0.0767, x0 = GX[3] + 0.28, x1 = GX[2] - 0.05, y0 = PL, y1 = FF - 0.26;
      const win = [GX[3] + 1.0, GX[3] + 2.6, 1.28, 2.52];
      // 45 degree herringbone, 3:1 bricks on a rotated square grid
      for (let i = -60; i < 60; i++) for (let j = -60; j < 60; j++) {
        const m = (((i - j) % 6) + 6) % 6;
        let cx, cy, horiz;
        if (m === 0) { cx = (i + 1.5) * u; cy = (j + 0.5) * u; horiz = true; } else if (m === 3) { cx = (i + 0.5) * u; cy = (j + 1.5) * u; horiz = false; } else continue;
        const px = (cx - cy) * 0.7071 + 4.2, py = (cx + cy) * 0.7071 + 1.8;
        if (px < x0 || px > x1 || py < y0 || py > y1) continue;
        if (px > win[0] && px < win[1] && py > win[2] && py < win[3]) continue;
        list.push([px, py, GZ.C + 0.155 + R() * 0.012, 0.22, 0.067, 0.04, 0, horiz ? Math.PI / 4 : -Math.PI / 4, brickTone()]);
      }
      inst(stages.g, unitBrick, list);
    }

    /* segmental brick arches over the three great windows */
    for (const n of [6, 5, 4]) {
      const mid = GX[n] + 1.8, half = 1.12, rise = 0.24, rad = (half * half + rise * rise) / (2 * rise), y = 2.82;
      const a0 = Math.asin(half / rad), steps = Math.floor((2 * a0 * rad) / 0.076);
      const list = (edge.g ||= []);
      for (let i = 0; i <= steps; i++) {
        const a = -a0 + (2 * a0 * i) / steps;
        for (let k = 0; k < 2; k++) {
          const r = rad + 0.06 + k * 0.118;
          list.push([mid + Math.sin(a) * r, y + rise - rad + Math.cos(a) * r, GZ.C + 0.15 + R() * 0.008, 0.064, 0.11, 0.07, 0, -a, brickTone()]);
        }
      }
    }
    for (const k in edge) inst(stages[k], unitBrick, edge[k]);

    /* ---------------- windows: steel frames set deep, warm rooms behind ---------------- */
    const roomTex = (() => {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
      const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#3a1d10'); gr.addColorStop(0.3, '#c98744'); gr.addColorStop(0.6, '#8a4a24'); gr.addColorStop(1, '#22100a');
      g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
      for (let i = 0; i < 70; i++) {
        const x = R() * 1024, w = 14 + R() * 60, h = 40 + R() * 150;
        g.fillStyle = `rgba(${30 + R() * 40},${14 + R() * 20},8,${0.25 + R() * 0.4})`; g.fillRect(x, 256 - h, w, h);
      }
      for (let i = 0; i < 26; i++) {
        const x = i * 40 + R() * 24, y = 40 + R() * 40;
        const l = g.createRadialGradient(x, y, 0, x, y, 46);
        l.addColorStop(0, 'rgba(255,226,160,.95)'); l.addColorStop(0.14, 'rgba(255,190,100,.5)'); l.addColorStop(1, 'rgba(255,170,80,0)');
        g.fillStyle = l; g.fillRect(x - 46, y - 46, 92, 92);
        g.fillStyle = '#140905'; g.fillRect(x - 0.5, 0, 1.5, y - 4);
      }
      g.fillStyle = 'rgba(18,8,4,.8)';
      for (let i = 0; i < 30; i++) { const x = R() * 1024; g.fillRect(x, 186, 34, 5); g.fillRect(x + 15, 190, 4, 66); g.beginPath(); g.arc(x - 8, 168, 10, 0, 7); g.fill(); g.fillRect(x - 20, 178, 24, 78); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const roomMat = new THREE.MeshBasicMaterial({ map: roomTex });
    const roomGeos = { g: [], f: [], r: [] };
    for (const w of B.WINDOWS) {
      const stage = stages[w.stage], out = w.at > 0 ? 1 : -1;
      const wid = w.b - w.a, hgt = w.y1 - w.y0;
      // boxes in wall-local terms: u along the wall, d out of it
      const wb = (mat, u0, y0, d0, u1, y1, d1) => {
        const a = w.at + out * d0, b = w.at + out * d1;
        if (w.axis === 'x') box(stage, mat, u0, y0, Math.min(a, b), u1, y1, Math.max(a, b));
        else box(stage, mat, Math.min(a, b), y0, u0, Math.max(a, b), y1, u1);
      };
      for (let i = 0; i <= w.nx; i++) { const u = lerp(w.a + 0.025, w.b - 0.025, i / w.nx), t = i === 0 || i === w.nx ? 0.028 : 0.012; wb(steel, u - t, w.y0, 0.0, u + t, w.y1, 0.05); }
      for (let i = 0; i <= w.ny; i++) { const y = lerp(w.y0 + 0.025, w.y1 - 0.025, i / w.ny), t = i === 0 || i === w.ny ? 0.028 : 0.012; wb(steel, w.a, y - t, 0.0, w.b, y + t, 0.045); }
      wb(concrete, w.a - 0.08, w.y0 - 0.08, -0.05, w.b + 0.08, w.y0, 0.23);
      wb(steel, w.a - 0.1, w.y1, 0.02, w.b + 0.1, w.y1 + 0.07, 0.17);
      const g = new THREE.PlaneGeometry(wid, hgt);
      const u0 = R() * 0.7, uv = g.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setX(i, u0 + uv.getX(i) * Math.min(0.3, wid / 10));
      g.rotateY(w.axis === 'x' ? (out > 0 ? 0 : Math.PI) : out * Math.PI / 2);
      const off = w.at - out * 0.11;
      if (w.axis === 'x') g.translate((w.a + w.b) / 2, (w.y0 + w.y1) / 2, off); else g.translate(off, (w.y0 + w.y1) / 2, (w.a + w.b) / 2);
      roomGeos[w.stage].push(g);
      wb(glassM, w.a, w.y0, -0.012, w.b, w.y1, -0.006);
    }
    for (const k in roomGeos) if (roomGeos[k].length) stages[k].add(new THREE.Mesh(kit.merge(roomGeos[k]), roomMat));

    /* striped awnings of the south elevation */
    {
      const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#b9ab96' : '#6e2a26'; g.fillRect(i * 16, 0, 16, 64); }
      for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(40,20,14,${R() * 0.12})`; g.fillRect(R() * 256, R() * 64, 2 + R() * 14, 1 + R() * 9); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide });
      life?.cloth?.(mat, { pin: 'top' });
      const geos = [];
      for (const n of [6, 5, 4]) {
        const w = 2.95, x = GX[n] + 1.775;
        const top = new THREE.PlaneGeometry(w, 0.92, 12, 2); top.rotateX(-Math.PI / 2 + 0.55); top.translate(x, TE - 0.83, GZ.C + 0.55);
        const val = new THREE.PlaneGeometry(w, 0.17, 24, 1);
        const p = val.attributes.position;
        for (let i = 25; i < 50; i++) p.setY(i, p.getY(i) + ((i % 2) ? 0.05 : -0.01));
        val.translate(x, TE - 1.15, GZ.C + 0.94);
        geos.push(top, val);
      }
      const mesh = new THREE.Mesh(kit.merge(geos), mat); mesh.castShadow = true; stages.f.add(mesh);
    }

    /* ---------------- railings ---------------- */
    const railList = {};
    const railing = (stage, a, b, y, h = 1.02) => {
      const list = (railList[stage] ||= []);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      const at = (t, yy, sx, sy, sz) => list.push([lerp(a[0], b[0], t), yy, lerp(a[1], b[1], t), sx, sy, sz, ry, 0]);
      at(0.5, y + h, len, 0.035, 0.07); at(0.5, y + h - 0.13, len, 0.016, 0.03); at(0.5, y + 0.11, len, 0.016, 0.03);
      const n = Math.max(1, Math.round(len / 0.125));
      for (let i = 0; i <= n; i++) { const post = i % 8 === 0 || i === n; at(i / n, y + h / 2, post ? 0.045 : 0.016, h, post ? 0.045 : 0.016); }
    };
    for (const r of B.RAILS) railing(r.stage, r.a, r.b, r.y, r.h);
    const W = B.WELL;
    railing('s1', [W.x0 + 0.5, W.z0 - 0.05], [W.x1, W.z0 - 0.05], FF);
    for (const k in railList) inst(stages[k], steel, railList[k], { shadow: k === 's1' });

    /* ---------------- pergola, louvres, glass awning ---------------- */
    const P = stages.r;
    for (let z = GZ.A + 0.3; z <= GZ.C - 0.3; z += 0.62) box(P, timber, GX[6] - 0.1, RF + 0.24, z - 0.045, GX[3] + 0.3, RF + 0.4, z + 0.045);
    for (const z of [GZ.A, GZ.C]) box(P, brick, GX[6] - 0.2, RF - 0.05, z - 0.2, GX[3] + 0.2, RF + 0.22, z + 0.2);
    for (const x of [GX[6], GX[3]]) box(P, brick, x - 0.2, RF - 0.05, GZ.A, x + 0.2, RF + 0.22, GZ.C);
    const lv = B.LOUVRE;
    for (let z = lv.z0; z <= lv.z1 + 0.01; z += lv.step) box(P, timber, lv.x - 0.05, lv.y0, z - 0.035, lv.x + 0.07, lv.y1, z + 0.035);
    for (const y of [lv.y0 + 0.1, (lv.y0 + lv.y1) / 2, RF - 0.2]) box(P, steel, lv.x - 0.09, y - 0.03, lv.z0 - 0.3, lv.x - 0.04, y + 0.03, lv.z1 + 0.3);

    const aw = B.AWNING;
    for (const z of aw.zs) {
      const g = box(stages.s2, steel, aw.x0, -0.05, z - 0.035, aw.x1, 0.05, z + 0.035);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = (p.getX(i) - aw.x0) / (aw.x1 - aw.x0);
        p.setY(i, p.getY(i) * (1.6 - t * 1.2) + lerp(aw.y0, aw.y1, t));
      }
    }
    const rod = (stage, a, b, t = 0.018) => {
      const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), len = A.distanceTo(Bv);
      const g = new THREE.BoxGeometry(t, t, len);
      g.lookAt(Bv.clone().sub(A).normalize()); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      let map = batches.get(stage); if (!map) batches.set(stage, map = new Map());
      let list = map.get(steel); if (!list) map.set(steel, list = []);
      list.push(g);
    };
    for (const z of aw.zs) rod(stages.s2, [aw.x0, TE + 0.9, z], [aw.x1 - 1.4, TE + 0.08, z]);
    box(stages.s2, glassM, aw.x0 + 0.1, TE + 0.14, GZ.A + 0.15, aw.x1 - 0.5, TE + 0.155, GZ.C - 0.15);

    /* ---------------- terrace deck, stair, furniture ---------------- */
    for (let z = GZ.A; z < GZ.C + 0.3; z += 0.14) {
      const inWell = z > W.z0 - 0.14 && z < W.z1;
      const tone = R();
      const seg = (a, b) => box(stages.s1, timber, a, FF - 0.02, z, b, FF + 0.012 + tone * 0.004, z + 0.132);
      if (inWell) { seg(GX[3] + 0.15, W.x0); seg(W.x1, GX[1] + 0.2); } else seg(GX[3] + 0.15, GX[1] + 0.2);
    }
    {
      const n = 17, x0 = 8.6, x1 = 3.55, run = (x0 - x1) / n, rise = (FF - PL) / n;
      for (let i = 0; i < n; i++) {
        const x = x0 - i * run, y = PL + (i + 1) * rise;
        box(stages.fit, timber, x - run - 0.03, y - 0.05, 2.32, x, y, 3.78);
        box(stages.fit, steel, x - run, y - rise, 2.34, x - run + 0.02, y - 0.05, 3.76);
      }
      for (const z of [2.29, 3.81]) {
        rod(stages.fit, [x0, PL + 0.02, z], [x1, FF - 0.12, z], 0.09);
        rod(stages.fit, [x0, PL + 1.0, z], [x1, FF + 0.95, z], 0.045);
        for (let i = 0; i < n; i += 2) { const x = x0 - (i + 0.5) * run, y = PL + (i + 1) * rise; box(stages.fit, steel, x - 0.012, y, z - 0.012, x + 0.012, y + 0.95, z + 0.012); }
      }
    }
    const candles = [];
    // tables spaced six feet and more apart, each with chairs
    const tables = [[3.5, -3.6, FF], [6.0, -3.5, FF], [8.4, -3.6, FF], [4.1, -1.2, FF], [7.0, -0.9, FF], [8.5, 1.2, FF], [5.3, 0.9, FF],
      [-3.3, 2.9, TE], [-0.4, -2.7, TE], [0.7, 1.0, TE], [-2.3, 0.1, TE], [-3.0, -4.0, TE], [-6.6, -3.0, TE], [-0.4, 3.6, TE], [0.8, -4.0, TE],
      [-6.4, 3.4, FF], [-2.9, 3.4, FF], [0.5, 3.4, FF]];
    {
      const parts = [];
      const add = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); parts.push(g); };
      add(0.42, 0.04, 0.4, 0, 0.46, 0);
      for (const x of [-0.19, 0.19]) for (const z of [-0.18, 0.18]) add(0.028, 0.46, 0.028, x, 0.23, z);
      for (const x of [-0.19, 0.19]) add(0.028, 0.46, 0.028, x, 0.71, -0.19);
      add(0.42, 0.09, 0.02, 0, 0.9, -0.19); add(0.42, 0.04, 0.02, 0, 0.72, -0.19);
      const chairG = kit.merge(parts);
      const top = new THREE.CylinderGeometry(0.43, 0.43, 0.035, 20); top.translate(0, 0.74, 0);
      const stem = new THREE.CylinderGeometry(0.035, 0.035, 0.73, 8); stem.translate(0, 0.37, 0);
      const foot = new THREE.CylinderGeometry(0.22, 0.25, 0.03, 16); foot.translate(0, 0.015, 0);
      const tableG = kit.merge([top, stem, foot]);
      for (const [y, stage] of [[FF, 's1'], [TE, 's2']]) {
        const T = tables.filter((t) => t[2] === y), tm = [], cm = [];
        for (const [x, z] of T) {
          tm.push(new THREE.Matrix4().makeTranslation(x, y + 0.012, z));
          const base = R() * 6;
          for (let i = 0; i < 2; i++) {
            const a = base + i * Math.PI + (R() - 0.5) * 0.5;
            cm.push(new THREE.Matrix4().makeRotationY(a + Math.PI).setPosition(x + Math.sin(a) * 0.66, y + 0.012, z + Math.cos(a) * 0.66).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)));
          }
        }
        for (const [g, list] of [[tableG, tm], [chairG, cm]]) { const mesh = kit.instances(g, steel, list); mesh.castShadow = false; stages[stage].add(mesh); }
      }
      // laid for dinner: linen to the knee, plates, glasses, a candle on each
      const cloth = new THREE.MeshStandardMaterial({ color: 0xd9cfbd, roughness: 0.92, side: THREE.DoubleSide });
      const china = new THREE.MeshStandardMaterial({ color: 0xeee9e0, roughness: 0.22 });
      const crystal = new THREE.MeshStandardMaterial({ color: 0xcfe0e4, roughness: 0.04, metalness: 0.6, transparent: true, opacity: 0.45, depthWrite: false });
      const linen = [], plates = [], glasses = [];
      for (const [x, z, y] of tables) {
        if (y !== TE && x < 2.4) continue;
        const skirt = new THREE.CylinderGeometry(0.45, 0.55, 0.42, 26, 1, true);
        const sp = skirt.attributes.position;
        for (let i = 0; i < sp.count; i++) if (sp.getY(i) < 0) { const k = 1 + Math.sin(Math.atan2(sp.getZ(i), sp.getX(i)) * 9) * 0.06; sp.setXYZ(i, sp.getX(i) * k, sp.getY(i), sp.getZ(i) * k); }
        skirt.computeVertexNormals(); skirt.translate(x, y + 0.56, z);
        const top = new THREE.CircleGeometry(0.45, 26); top.rotateX(-Math.PI / 2); top.translate(x, y + 0.772, z);
        linen.push(skirt, top);
        const a0 = R() * 6;
        for (let i = 0; i < 2; i++) {
          const a = a0 + i * Math.PI, px = x + Math.sin(a) * 0.26, pz = z + Math.cos(a) * 0.26;
          const pl = new THREE.CylinderGeometry(0.11, 0.08, 0.018, 18); pl.translate(px, y + 0.784, pz); plates.push(pl);
          const gx = x + Math.sin(a + 0.8) * 0.24, gz = z + Math.cos(a + 0.8) * 0.24;
          const gl = new THREE.CylinderGeometry(0.035, 0.022, 0.09, 10, 1, true); gl.translate(gx, y + 0.875, gz);
          const st = new THREE.CylinderGeometry(0.005, 0.005, 0.07, 5); st.translate(gx, y + 0.8, gz); glasses.push(gl, st);
        }
        const c = new THREE.CylinderGeometry(0.022, 0.022, 0.11, 8); c.translate(x, y + 0.83, z); plates.push(c);
        candles.push([x, y + 0.91, z]);
      }
      for (const [list, mat] of [[linen, cloth], [plates, china], [glasses, crystal]]) { const m = new THREE.Mesh(kit.merge(list), mat); m.receiveShadow = true; stages.s1.add(m); }
    }

    /* ---------------- the garden ---------------- */
    const G = new Garden(5);
    // climbers up the louvres of the east face
    for (let z = lv.z0; z <= lv.z1 + 0.01; z += lv.step) {
      const top = lv.y1 + 0.1 - R() * 0.2;
      for (let y = lv.y0; y < top; y += 0.055) {
        const k = (y - lv.y0) / (top - lv.y0), x = lv.x + 0.12 + R() * 0.09, dz = (R() - 0.5) * 0.24;
        if (R() < 0.17 + (k < 0.3 ? 0.12 : 0)) G.bloom(x + 0.03, y, z + dz, 0.8 + R() * 0.4, k * 0.8 + R() * 0.12, R() < 0.6 ? 2 : undefined);
        else G.leaf(x, y, z + dz, 0.55 + R() * 0.5, k * 0.8 + R() * 0.12);
      }
    }
    // the pergola's crown, spilling over all four edges
    const rim = (x0, z0, x1, z1, ox, oz, y) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      for (let s = 0.1; s < len; s += 0.3) {
        const t = s / len, x = lerp(x0, x1, t), z = lerp(z0, z1, t), big = 0.6 + R() * 0.8;
        G.clump(x + ox * 0.1, y + 0.12 * big, z + oz * 0.1, 0.32, 0.22 * big, 0.32, Math.round(11 * big), { bloom: R() < 0.35 ? 0.6 : 0.08, th0: 0.45, th1: 0.95 });
        if (R() < 0.55) G.strand(x, y, z, 0.35 + R() * R() * 1.5, { ox: ox * 0.28, oz: oz * 0.28, th0: 0.5, bloom: R() < 0.2 ? 0.6 : 0.06 });
      }
    };
    rim(GX[6], GZ.C, GX[3], GZ.C, 0, 1, RF + 0.3); rim(GX[3] + 0.1, GZ.C, GX[3] + 0.1, GZ.A, 1, 0, RF + 0.3);
    rim(GX[3], GZ.A, GX[6], GZ.A, 0, -1, RF + 0.3); rim(GX[6], GZ.A, GX[6], GZ.C, -1, 0, RF + 0.3);
    for (let i = 0; i < 320; i++) G.leaf(lerp(GX[6], GX[3], R()), RF + 0.4 + R() * 0.12, lerp(GZ.A, GZ.C, R()), 0.7 + R() * 0.6, 0.6 + R() * 0.35);
    // the planter over the entrance (m04), deep with flowers
    box(stages.s1, timber, GX[2] - 0.1, FF - 0.55, GZ.C + 0.38, GX[1] + 0.35, FF - 0.3, GZ.C + 0.85);
    box(stages.s1, timber, GX[1] + 0.32, FF - 0.55, GZ.C - 1.0, GX[1] + 0.8, FF - 0.3, GZ.C + 0.38);
    for (let x = GX[2]; x < GX[1] + 0.3; x += 0.27) { G.clump(x, FF - 0.17, GZ.C + 0.64, 0.24, 0.24, 0.22, 17, { bloom: 0.38, th0: 0.3, th1: 0.9 }); if (R() < 0.6) G.strand(x, FF - 0.35, GZ.C + 0.83, 0.25 + R() * 0.6, { oz: 0.08, th0: 0.55 }); }
    for (let z = GZ.C - 0.85; z < GZ.C + 0.4; z += 0.27) G.clump(GX[1] + 0.58, FF - 0.17, z, 0.22, 0.24, 0.24, 15, { bloom: 0.35, th0: 0.3, th1: 0.9 });
    // beds at the foot of the walls
    for (let x = GX[6] - 0.3; x < GX[2] - 0.2; x += 0.34) {
      const h = 0.14 + R() * R() * 0.45;
      G.clump(x, h * 0.7, GZ.C + 0.5 + R() * 0.3, 0.27, h, 0.22, Math.round(8 + h * 30), { bloom: R() < 0.3 ? 0.55 : 0.03, th0: 0, th1: 0.6 });
    }
    box(stages.base, soil, GX[6] - 0.5, 0, GZ.C + 0.3, GX[2], 0.07, GZ.C + 0.95);
    for (let z = GZ.A; z < 1; z += 0.4) G.clump(GX[1] + 0.55, 0.2, z, 0.25, 0.3, 0.25, 13, { bloom: 0.1, th0: 0, th1: 0.7 });
    // creepers climbing some piers, pots on the parapet piers
    for (const [n, hgt] of [[6, 7.4], [3, 4.6], [5, 2.6]]) for (let y = 0.3; y < hgt; y += 0.07) {
      const a = y * 2.1 + n, r = 0.3;
      G.leaf(GX[n] + Math.sin(a) * r * R(), y, GZ.C + 0.31 + R() * 0.05, 0.45 + R() * 0.5, (y / 8.6) * 0.8);
    }
    const pots = [];
    for (const p of B.PIERS) if (p.x > GX[3] + 1 || (p.y1 > RF && p.z === GZ.C)) {
      const y = p.y1 + 0.09;
      if (y < FF + 2) { const g = new THREE.CylinderGeometry(0.19, 0.13, 0.32, 12); g.translate(p.x, y + 0.16, p.z); pots.push(g); G.clump(p.x, y + 0.52, p.z, 0.27, 0.24, 0.27, 30, { bloom: 0.3, th0: 0.4, th1: 0.9 }); }
    }
    const terracotta = new THREE.MeshStandardMaterial({ color: 0x5a3426, roughness: 0.92 });
    stages.fit.add(new THREE.Mesh(kit.merge(pots), terracotta));
    // flower boxes along the first floor and terrace rails
    for (const n of [6, 5, 4]) for (let x = GX[n] + 0.45; x < GX[n] + 3.2; x += 0.3) {
      G.clump(x, FF + 0.16, GZ.C + 0.34, 0.2, 0.15, 0.13, 7, { bloom: 0.25, th0: 0.4, th1: 1 });
      if (R() < 0.3) G.strand(x, FF + 0.05, GZ.C + 0.42, 0.3 + R() * 0.5, { oz: 0.06, th0: 0.6 });
    }
    // glazed doors of the entrance under its planter
    for (let x = GX[2] + 0.35; x <= GX[1] - 0.3; x += 0.71) box(stages.g, steel, x - 0.025, PL, GZ.C - 0.02, x + 0.025, 2.75, GZ.C + 0.04);
    box(stages.g, steel, GX[2] + 0.35, 2.7, GZ.C - 0.02, GX[1] - 0.25, 2.8, GZ.C + 0.04);
    box(stages.g, glassM, GX[2] + 0.35, PL, GZ.C, GX[1] - 0.3, 2.7, GZ.C + 0.01);
    // bike canopy: black frame, white sail; two white check-in kiosks by the tunnel
    for (const x of [10.6, 14.6]) for (const z of [-10.6, -6.2]) box(stages.fit, steel, x - 0.07, 0, z - 0.07, x + 0.07, 2.9, z + 0.07);
    for (const z of [-10.6, -6.2]) box(stages.fit, steel, 10.6, 2.82, z - 0.06, 14.6, 2.94, z + 0.06);
    {
      const g = new THREE.PlaneGeometry(3.7, 4.1, 10, 10); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, 2.75 - 0.38 * Math.cos(p.getX(i) / 3.7 * Math.PI) * Math.cos(p.getZ(i) / 4.1 * Math.PI) - p.getX(i) * 0.04);
      g.translate(12.6, 0, -8.4); g.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.85, side: THREE.DoubleSide });
      life?.cloth?.(mat, { pin: 'top' });
      const sail = new THREE.Mesh(g, mat); sail.castShadow = true; stages.fit.add(sail);
    }
    const white = new THREE.MeshStandardMaterial({ color: 0xbdbab2, roughness: 0.45 });
    for (const z of [1.66, 3.92]) { box(stages.fit, white, 14.4, 0, z, 14.86, 1.45, z + 0.42); box(stages.fit, steel, 14.38, 1.45, z - 0.02, 14.88, 1.53, z + 0.44); box(stages.fit, steel, 14.86, 0.8, z + 0.1, 14.88, 1.25, z + 0.32); }
    // the boundary wall of the site, rendered, with posts
    box(bg, mortar, -14.2, 0, -8.9, 13.2, 1.5, -8.65);
    for (let x = -14.2; x <= 13.3; x += 2.74) { box(bg, mortar, x - 0.2, 0, -9, x + 0.2, 1.85, -8.55); box(bg, concrete, x - 0.26, 1.85, -9.06, x + 0.26, 1.98, -8.49); }
    for (let x = -13.6; x < 13; x += 0.5) G.clump(x, 0.25 + R() * 0.2, -8.35, 0.3, 0.25 + R() * 0.25, 0.25, 9, { bloom: R() < 0.2 ? 0.5 : 0.02, th0: 0, th1: 0.6 });

    const GF = new Garden(23);
    // the flower beds in the foreground of m04
    for (const [x, z, r, t] of [[5.4, 9.2, 0.55, 3], [6.8, 9.8, 0.45, 4], [9.9, 9.0, 0.6, 2], [11.4, 8.2, 0.5, 3], [3.7, 10.4, 0.6, 4], [-1.5, 9.4, 0.65, 3], [-7.2, 8.6, 0.8, 2]]) {
      box(bg, concrete, x - r - 0.1, 0, z - r * 0.7, x + r + 0.1, 0.2, z + r * 0.7);
      box(bg, soil, x - r, 0.2, z - r * 0.62, x + r, 0.23, z + r * 0.62);
      GF.clump(x, 0.45 + r * 0.25, z, r, r * 0.6, r * 0.72, Math.round(r * 150), { bloom: 0.34, tone: t });
      GF.clump(x + r * 0.3, 0.6 + r * 0.6, z - 0.1, r * 0.35, r * 0.5, r * 0.35, 34, { th0: 0.3, th1: 0.9, s: 1.3 });
    }
    const gardenF = GF.build(THREE, { sway: life?.sway, quality: ctx.quality }); gardenF.userData.grow(1); bg.add(gardenF);
    // hanging gardens inside the pergola: baskets on chains and trailing strands
    for (const [x, z, y] of [[-2.75, -1.55, 8.15], [-1.35, -2.6, 8.0], [-2.0, 2.1, 8.2], [0.9, -0.9, 8.05], [-4.6, 0.6, 8.25], [0.2, 3.4, 8.1], [-6.0, -3.6, 8.1]]) {
      G.clump(x, y, z, 0.27, 0.17, 0.27, 24, { bloom: 0.18, th0: 0.2, th1: 0.8 });
      for (let i = 0; i < 7; i++) G.strand(x + (R() - 0.5) * 0.4, y - 0.05, z + (R() - 0.5) * 0.4, 0.25 + R() * 0.55, { th0: 0.3, s: 0.6 });
      box(stages.r, steel, x - 0.006, y + 0.1, z - 0.006, x + 0.006, RF + 0.3, z + 0.006);
      box(stages.r, soil, x - 0.13, y - 0.14, z - 0.13, x + 0.13, y - 0.02, z + 0.13);
    }
    for (let z = GZ.A + 0.3; z <= GZ.C - 0.3; z += 0.62) for (let x = GX[5]; x < GX[3]; x += 0.55) {
      if (R() < 0.3) G.clump(x + R() * 0.3, RF + 0.3, z, 0.24, 0.13, 0.15, 7, { th0: 0.2, th1: 0.9 });
      if (R() < 0.12) G.strand(x + R() * 0.3, RF + 0.24, z, 0.2 + R() * 0.6, { th0: 0.4, s: 0.65, bloom: 0.1 });
    }
    // climbers over the east wall where the walk begins
    for (let z = -4.6; z < 1.3; z += 0.16) {
      G.clump(GX[1] + 0.3, FF + 0.02 + R() * 0.12, z, 0.16, 0.13, 0.14, 6, { th0: 0, th1: 0.3 });
      if (R() < 0.3) G.strand(GX[1] + 0.24, FF - 0.05, z, 0.3 + R() * R() * 1.1, { ox: 0.06, th0: 0, bloom: 0.08, s: 0.62 });
    }
    const GC = new Garden(41);
    for (const [z, len] of [[-1.78, 1.5], [-1.66, 1.15], [-0.62, 1.05], [-0.5, 1.4]]) GC.strand(GX[1] + 0.27, FF - 0.05, z, len, { ox: 0.07, th0: 0, bloom: 0.04, s: 0.55 });
    const hang = GC.build(THREE, { sway: life?.sway, quality: 'high' }); bg.add(hang);
    // the gate: two brick piers, an iron arch grown over, railings to either side
    const GE = new Garden(57);
    {
      const list = [];
      for (const gz of [1.5, 4.5]) {
        for (let c = 0; c < 38; c++) {
          const y = 0.0375 + c * 0.075, turn = c % 2;
          for (let k = 0; k < 2; k++) {
            const d = k ? 0.112 : -0.112;
            list.push(turn ? [15.6 + d, y, gz, 0.212, 0.065, 0.44, 0, 0, brickTone()] : [15.6, y, gz + d, 0.44, 0.065, 0.212, 0, 0, brickTone()]);
          }
        }
        box(bg, concrete, 15.3, 2.86, gz - 0.3, 15.9, 2.98, gz + 0.3);
        box(bg, mortar, 15.41, 0, gz - 0.19, 15.79, 2.86, gz + 0.19);
      }
      inst(bg, brickRed, list, { shadow: false });
      let prev = [15.6, 2.98, 1.5];
      for (let i = 1; i <= 16; i++) {
        const t = i / 16, q = [15.6, 2.98 + Math.sin(t * Math.PI) * 0.55, 1.5 + 3 * t];
        rod(bg, prev, q, 0.05); prev = q;
        GE.clump(15.6, q[1] + 0.08, q[2], 0.2, 0.14, 0.2, 13, { bloom: i % 5 < 2 ? 0.55 : 0.04 });
        if (i % 3 === 1 && (i < 5 || i > 11)) GE.strand(15.66, q[1], q[2], 0.35 + R() * 0.7, { ox: 0.06, s: 0.6 });
      }
      for (const [z0, z1] of [[-2.6, 1.28], [4.72, 6.8]]) {
        box(bg, brick, 15.45, 0, z0, 15.75, 0.55, z1);
        box(bg, concrete, 15.42, 0.55, z0, 15.78, 0.62, z1);
        for (let z = z0 + 0.1; z < z1; z += 0.14) box(bg, steel, 15.592, 0.62, z - 0.008, 15.608, 1.35, z + 0.008);
        box(bg, steel, 15.57, 1.32, z0, 15.63, 1.37, z1);
        for (let z = z0 + 0.3; z < z1 - 0.2; z += 0.4) GE.clump(16.0, 0.22, z, 0.22, 0.2, 0.24, 9, { bloom: R() < 0.3 ? 0.6 : 0.03 });
      }
    }
    // planting that climbs with the stair, low walls under it
    {
      const list = [];
      for (let i = 0; i < 17; i++) {
        const x = 8.6 - (i + 0.5) * (5.05 / 17), y = PL + (i + 1) * ((FF - PL) / 17);
        for (const z of [2.02, 3.98]) {
          box(stages.fit, brick, x - 0.149, 0, z - 0.11, x + 0.149, y + 0.18, z + 0.11);
          list.push([x, y + 0.213, z, 0.29, 0.066, 0.25, 0, 0, brickTone()]);
          if (i % 2 === 0) GE.clump(x, y + 0.37, z + (z < 3 ? -0.04 : 0.04), 0.2, 0.19, 0.11, 12, { bloom: i % 6 === 0 ? 0.5 : 0.03 });
        }
      }
      inst(stages.fit, brickRed, list, { shadow: false });
      for (let x = 3.8; x < 8.6; x += 0.5) for (const z of [2.12, 3.88]) if (R() < 0.75) GE.strand(x, FF + 0.02, z, 0.25 + R() * 0.6, { oz: z < 3 ? 0.07 : -0.07, s: 0.55, bloom: 0.08 });
    }
    // vines and baskets under the glass awning, over the lower tables
    for (const z of [-4.2, -2.3, -0.4, 1.5, 4.6]) {
      box(stages.s2, timber, B.AWNING.x0, TE - 0.14, z - 0.035, 7.6, TE - 0.07, z + 0.035);
      for (let x = 2.6; x < 7.6; x += 0.42) {
        if (R() < 0.6) GE.clump(x, TE - 0.12, z, 0.24, 0.11, 0.17, 8, { bloom: R() < 0.2 ? 0.6 : 0.02 });
        if (R() < 0.2) GE.strand(x, TE - 0.16, z, 0.2 + R() * 0.45, { s: 0.55, bloom: 0.1 });
      }
    }
    const gardenE = GE.build(THREE, { sway: life?.sway, quality: ctx.quality, shadow: false }); gardenE.userData.grow(1); bg.add(gardenE);
    const gardenB = G.build(THREE, { sway: life?.sway, quality: ctx.quality });
    bg.add(gardenB);

    const G0 = new Garden(9);
    /* ---------------- the brick the walk begins on: Parkview's last frame, the same wall ---------------- */
    {
      // Built in Parkview's own coordinates (its end pose looks at u 12, y 1.65) with the scanned brick in local
      // space, so courses, joints and weathering fall exactly where they do there. Then moved onto the east wall.
      const c = PV.MIG[3].p, a = PV.MIG[3].a, d = [Math.cos(a), Math.sin(a)], n = [Math.sin(a), -Math.cos(a)];
      const at = (u, y) => new THREE.Vector3(c[0] + d[0] * u + n[0] * (PV.WING.HW + 0.03), y, c[1] + d[1] * u + n[1] * (PV.WING.HW + 0.03));
      const ry = Math.atan2(n[0], n[1]), y0 = PL, y1 = FF - 0.2, z0 = GZ.A, z1 = 1.65;
      const g = new THREE.PlaneGeometry(z1 - z0, y1 - y0);
      g.rotateY(ry);
      const along = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry)); // becomes -z on the Babylon
      const ctr = at(12, 1.65).addScaledVector(along, CUT.z - (z0 + z1) / 2); ctr.y += (y0 + y1) / 2 - CUT.y;
      g.translate(ctr.x, ctr.y, ctr.z);
      const wall = new THREE.Mesh(g, await mats.make('brick', { repeat: 1.84, local: true }));
      wall.rotation.y = Math.PI / 2 - ry;
      wall.position.set(GX[1] + 0.2, CUT.y, CUT.z).sub(at(12, 1.65).applyAxisAngle(new THREE.Vector3(0, 1, 0), wall.rotation.y));
      wall.receiveShadow = true; bg.add(wall);
      box(bg, mortar, GX[1] + 0.12, PL, GZ.A + 0.25, GX[1] + 0.188, FF - 0.2, 1.65);
    }

    /* ---------------- ground: wet cobbles, kerbs, the streets round the site ---------------- */
    const soft = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      const r = g.createRadialGradient(64, 64, 8, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();
    const grime = new THREE.MeshBasicMaterial({ color: 0x0c0806, map: soft, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const decal = (parent, x, y, z, w, d, ry = 0) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.rotateY(ry); g.translate(x, y, z); let map = batches.get(parent); if (!map) batches.set(parent, map = new Map()); let l = map.get(grime); if (!l) map.set(grime, l = []); l.push(g); };
    const groundG = new THREE.PlaneGeometry(150, 150); groundG.rotateX(-Math.PI / 2);
    const groundMesh = new THREE.Mesh(groundG, cobbles); groundMesh.receiveShadow = true; bg.add(groundMesh);
    decal(bg, 0.5, 0.012, 0, 22, 14);
    const road = await mats.get('asphalt');
    for (const [x0, z0, x1, z1] of [[-75, 14.5, 75, 21], [17.5, -75, 24, 14.5]]) {
      box(bg, road, x0, -0.02, z0, x1, 0.02, z1);
    }
    for (const [x0, z0, x1, z1] of [[-75, 14.35, 17.5, 14.55], [24, 14.35, 75, 14.55], [-75, 20.95, 75, 21.15], [17.35, -75, 17.55, 14.4], [23.95, -75, 24.15, 14.4]]) box(bg, concrete, x0, 0, z0, x1, 0.14, z1);
    // puddles lying in the worn stone and along the gutters
    {
      const mat = new THREE.MeshStandardMaterial({ color: 0x14141c, roughness: 0.03, metalness: 0.7, envMapIntensity: 2.0, transparent: true, opacity: 0.55, alphaMap: soft, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
      life?.ripples?.(mat);
      const geos = [];
      for (const [x, z, w, d] of [[11.6, -0.5, 1.6, 2.6], [13, 6.5, 2.4, 1.8], [6, 11.8, 4.0, 1.6], [-3, 12.6, 3.2, 1.4], [15.6, 11, 2.0, 2.6], [1, 10.4, 1.8, 1.2], [14, 13.9, 5, 0.8], [2, 14.8, 7, 0.7], [-11, 11, 3, 2], [17, 2, 0.8, 6]]) {
        const g = new THREE.CircleGeometry(0.5, 20), p = g.attributes.position;
        for (let i = 1; i < p.count - 1; i++) { const k = 0.65 + R() * 0.7; p.setXY(i, p.getX(i) * k, p.getY(i) * k); }
        g.scale(w * 1.3, d * 1.3, 1); g.rotateX(-Math.PI / 2); g.translate(x, 0.028, z); geos.push(g);
      }
      bg.add(new THREE.Mesh(kit.merge(geos), mat));
    }
    // weeds at the feet of walls, fallen petals on the stones
    for (let x = -14; x < 13; x += 0.45) if (R() > 0.45) G0.clump(x, 0.04, -8.5, 0.12, 0.06 + R() * 0.12, 0.1, 4, { s: 0.55 });
    for (let z = -4.5; z < 1.5; z += 0.19) if (R() > 0.3) G0.clump(GX[1] + 0.34 + R() * 0.08, 0.03, z, 0.09, 0.05 + R() * R() * 0.16, 0.12, 3 + (R() * 4) | 0, { s: 0.5 });
    {
      const list = [], tones = [0x8d2440, 0xb04460, 0x7a5a24, 0x5a4a1e, 0x933020];
      for (let i = 0; i < 700; i++) {
        const east = i < 260;
        const x = east ? GX[1] + 0.3 + R() * R() * 2.2 : lerp(-9, 13, R()), z = east ? lerp(-4.6, 1.6, R()) : GZ.C + 0.3 + R() * R() * 5;
        list.push([x, 0.012, z, 0.025 + R() * 0.035, 0.004, 0.02 + R() * 0.03, R() * 6, 0, tones[(R() * tones.length) | 0]]);
      }
      inst(bg, new THREE.MeshStandardMaterial({ roughness: 0.7 }), list, { shadow: false });
    }

    /* ---------------- neighbouring houses and street trees close the view all round ---------------- */
    const winMats = [new THREE.MeshBasicMaterial({ map: roomTex, color: 0xbbbbbb }), new THREE.MeshStandardMaterial({ color: 0x0e0f16, roughness: 0.1, metalness: 0.75, envMapIntensity: 1.5 })];
    const houses = new THREE.Group(); bg.add(houses);
    {
      const stucco = await Promise.all([mats.get('plaster', { tint: 0xc9a27e }), mats.get('plaster', { tint: 0xa9aeb8 })]);
      const walls = [brick, stucco[0], brick, stucco[1], brick];
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x3c2c2e, roughness: 0.8 });
      const wins = [[], []], bulk = new Map(), m = new THREE.Matrix4(), rot = new THREE.Matrix4();
      const put = (mat, g) => { let l = bulk.get(mat); if (!l) bulk.set(mat, l = []); l.push(g); };
      // a house: front faces local +z, turned by ry
      const house = (x, z, ry, w, d, h, mat) => {
        m.makeTranslation(x, 0, z).multiply(rot.makeRotationY(ry));
        const bx = (mt, x0, y0, z0, x1, y1, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.applyMatrix4(m); put(mt, g); };
        bx(mat, -w / 2, 0, -d, w / 2, h, 0);
        bx(concrete, -w / 2 - 0.15, h, -d - 0.15, w / 2 + 0.15, h + 0.22, 0.25);
        bx(concrete, -w / 2, 3.0, 0, w / 2, 3.14, 0.14);
        const roof = new THREE.CylinderGeometry(1, 1, w + 0.3, 3, 1); roof.rotateZ(Math.PI / 2); roof.rotateX(-Math.PI / 2); roof.scale(1, 1.25, d * 0.62);
        roof.translate(0, h + 0.22 + 0.62, -d / 2); roof.applyMatrix4(m); put(roofMat, roof);
        bx(mat, w * 0.22, h, -d * 0.7, w * 0.22 + 0.55, h + 2.3, -d * 0.7 + 0.4);
        const cols = Math.max(2, Math.floor(w / 1.7));
        for (let y = 0.9; y + 1.6 < h; y += 2.45) for (let i = 0; i < cols; i++) {
          const u = -w / 2 + (w / cols) * (i + 0.5);
          const g = new THREE.PlaneGeometry(0.85, 1.4); const uv = g.attributes.uv, u0 = R() * 0.85; for (let k = 0; k < 4; k++) uv.setX(k, u0 + uv.getX(k) * 0.11);
          g.translate(u, y + 0.7, 0.012); g.applyMatrix4(m); wins[R() < 0.38 ? 0 : 1].push(g);
          bx(concrete, u - 0.52, y - 0.1, 0, u + 0.52, y, 0.13);
          bx(steel, u - 0.02, y, 0.012, u + 0.02, y + 1.4, 0.035); bx(steel, u - 0.43, y + 0.95, 0.012, u + 0.43, y + 0.99, 0.035);
        }
      };
      let k = 0;
      const row = (from, to, at, ry, axis) => { for (let c = from; c < to;) { const w = 6 + R() * 5, h = 5.4 + R() * 4.2; house(axis === 'x' ? c + w / 2 : at, axis === 'x' ? at : c + w / 2, ry, w - 0.1, 7, h, walls[k++ % walls.length]); c += w; } };
      row(-48, 48, 23.5, Math.PI, 'x');   // across the south street
      row(-48, 46, 27, -Math.PI / 2, 'z'); // across the east street
      row(-40, 27, -19, 0, 'x');           // behind the site
      row(-18, 14, -22, Math.PI / 2, 'z'); // west
      for (const [mt, l] of bulk) { const mesh = new THREE.Mesh(kit.merge(l), mt); mesh.receiveShadow = true; houses.add(mesh); l.forEach((g) => g.dispose()); }
      wins.forEach((l, i) => houses.add(new THREE.Mesh(kit.merge(l), winMats[i])));
    }
    for (const [x, z, r] of [[-12, 12.6, 1.5], [-4.5, 13.2, 1.3], [10, 13.4, 1.4], [16.2, -12, 1.7], [16.3, -3.5, 1.3], [-15, -2, 2.0], [-6, -12.5, 2.2], [3, -13, 2.5], [11, -12, 2.0], [25.6, 4, 1.4], [25.6, -16, 1.8], [-22, 13, 1.8], [25, 22, 1.6]]) {
      box(bg, timber, x - 0.09, 0, z - 0.09, x + 0.09, r * 1.9, z + 0.09);
      for (let i = 0; i < 7; i++) G0.clump(x + (R() - 0.5) * r * 1.4, r * 1.8 + R() * r, z + (R() - 0.5) * r * 1.4, r * 0.55, r * 0.45, r * 0.55, 22, { s: 2.45 });
    }
    // bougainvillea of m04 against the boundary
    for (const [x, z, r] of [[14.8, -8, 1.3], [-12.5, -7.6, 1.2], [8, -8.2, 0.9]]) G0.clump(x, 1.2 + r * 0.5, z, r, r * 0.8, r * 0.7, Math.round(r * 190), { bloom: 0.75, s: 1.3, tone: 2 });
    const garden0 = G0.build(THREE, { sway: life?.sway, quality: ctx.quality, shadow: false }); garden0.userData.grow(1); bg.add(garden0);

    /* ---------------- UV tunnel ---------------- */
    const uvMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.78, 0.66, 1.0).multiplyScalar(2.1) });
    const haze = new THREE.MeshBasicMaterial({ color: 0x6a54c8, map: soft, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    // tinted acrylic: clear and reflective, violet only where the strips at each post light it
    const lit = (() => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 4; const g = c.getContext('2d');
      const l = g.createLinearGradient(0, 0, 128, 0);
      for (const [t, v] of [[0, 255], [0.12, 90], [0.35, 8], [0.65, 8], [0.88, 90], [1, 255]]) l.addColorStop(t, `rgb(${v},${v},${v})`);
      g.fillStyle = l; g.fillRect(0, 0, 128, 4);
      return new THREE.CanvasTexture(c);
    })();
    const pane = new THREE.MeshStandardMaterial({ color: 0x3c3850, roughness: 0.06, metalness: 0.4, envMapIntensity: 1.4, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, emissive: 0x6248c8, emissiveMap: lit, emissiveIntensity: 1.4 });
    const panel = (w, h, x, y, z, rx = 0) => { const g = new THREE.PlaneGeometry(w, h); g.rotateX(rx); g.translate(x, y, z); let m = batches.get(stages.fit); if (!m) batches.set(stages.fit, m = new Map()); (m.get(pane) || m.set(pane, []).get(pane)).push(g); };
    const tun = stages.fit;
    for (let x = 9.6; x <= 13.9; x += 0.72) {
      for (const z of [2.18, 3.82]) box(tun, steel, x - 0.035, 0, z - 0.035, x + 0.035, 2.62, z + 0.035);
      box(tun, steel, x - 0.035, 2.55, 2.18, x + 0.035, 2.66, 3.82);
      for (const z of [2.23, 3.77]) box(tun, uvMat, x - 0.008, 0.25, z - 0.006, x + 0.008, 2.45, z + 0.006);
      box(tun, uvMat, x - 0.008, 2.525, 2.25, x + 0.008, 2.545, 3.75);
    }
    // one sheet to each bay, stopping at the posts, the head and a foot rail
    for (let x = 9.6; x < 13.1; x += 0.72) { // the last frame stands at 13.2
      for (const z of [2.18, 3.82]) { panel(0.65, 2.43, x + 0.36, 1.335, z); box(tun, steel, x + 0.035, 0.09, z - 0.02, x + 0.685, 0.12, z + 0.02); }
      panel(0.65, 1.57, x + 0.36, 2.635, 3, -Math.PI / 2);
    }
    for (const z of [2.18, 3.82]) box(tun, steel, 9.55, 2.56, z - 0.03, 13.235, 2.62, z + 0.03);
    for (let i = 0; i < 3; i++) box(tun, concrete, 9.5, 0, 2.2, 10.1 + i * 0.35, 0.45 - i * 0.15, 3.8);
    for (const x of [10.4, 11.6, 12.8]) for (const z of [2.3, 3.7]) { const g = new THREE.PlaneGeometry(1.5, 2.3); g.translate(x, 1.3, z); let l = batches.get(tun)?.get(haze); if (!l) { if (!batches.has(tun)) batches.set(tun, new Map()); batches.get(tun).set(haze, l = []); } l.push(g); }

    /* street lamp with two globes, as on m04 */
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffc98a });
    const flickMat = new THREE.MeshBasicMaterial({ color: 0xffc98a });
    const bulbs = [], flick = [];
    const bulb = (x, y, z, r = 0.055, list = bulbs) => { const g = new THREE.SphereGeometry(r, 8, 6); g.translate(x, y, z); list.push(g); };
    const glows = [];
    const lampPost = (x, z) => {
      box(stages.fit, steel, x - 0.05, 0, z - 0.05, x + 0.05, 4.3, z + 0.05);
      box(stages.fit, steel, x - 0.55, 4.18, z - 0.025, x + 0.55, 4.24, z + 0.025);
      for (const dx of [-0.55, 0.55]) { bulb(x + dx, 4.42, z, 0.15); glows.push([x + dx, 4.42, z, 1.3, 1]); box(stages.fit, steel, x + dx - 0.18, 4.6, z - 0.18, x + dx + 0.18, 4.66, z + 0.18); }
    };
    lampPost(3.4, 9.2); lampPost(-8, 13.6); lampPost(7.4, 13.8); lampPost(16.8, -6);
    for (const [x, y, z] of candles) { bulb(x, y, z, 0.014); glows.push([x, y + 0.01, z, 0.34, 2]); }
    for (const x of [-4.4, -1.55, 1.3]) for (let i = 0; i <= 20; i++) { const t = i / 20, z = lerp(GZ.A + 0.1, GZ.C - 0.1, t), y = RF + 0.12 - Math.sin(((t * 3) % 1) * Math.PI) * 0.22; bulb(x, y, z, 0.02); if (i % 2 === 0) glows.push([x, y, z, 0.3, 1]); if (i < 20) { const z1 = lerp(GZ.A + 0.1, GZ.C - 0.1, (i + 1) / 20), y1 = RF + 0.12 - Math.sin((((i + 1) / 20 * 3) % 1) * Math.PI) * 0.22; rod(stages.r, [x, y + 0.02, z], [x, y1 + 0.02, z1], 0.006); } }
    // wall lamps between the windows, lamps in the planting, under the awning, along the drive
    for (const n of [6, 5, 4, 3]) { bulb(GX[n], 2.55, GZ.C + 0.37, 0.07, n === 5 ? flick : bulbs); glows.push([GX[n], 2.55, GZ.C + 0.45, 1.5, n === 5 ? 2 : 1]); bulb(GX[n], FF + 2.1, GZ.C + 0.37, 0.06); glows.push([GX[n], FF + 2.1, GZ.C + 0.45, 1.1, 1]); }
    for (let x = GX[6] + 0.7; x < GX[2]; x += 1.45) { const z = GZ.C + 0.62 + R() * 0.3; bulb(x, 0.3, z, 0.022); glows.push([x, 0.32, z + 0.05, 0.4 + R() * 0.7, 1]); }
    for (let x = GX[2]; x < GX[1]; x += 0.85) { bulb(x, FF - 0.62, GZ.C + 0.6, 0.028); glows.push([x, FF - 0.62, GZ.C + 0.62, 0.55, 1]); }
    for (let z = GZ.A + 0.9; z < GZ.C; z += 2.3) { bulb(GX[3] + 0.42, TE + 0.4, z, 0.03); glows.push([GX[3] + 0.45, TE + 0.4, z, 0.8, 1]); }
    // festoon under the glass awning
    for (const z of [-3.6, -0.4, 1.6]) for (let i = 0; i <= 12; i++) { const t = i / 12, x = lerp(aw.x0 + 0.2, aw.x1 - 0.5, t), y = TE - 0.22 - Math.sin((t * 3 % 1) * Math.PI) * 0.16; bulb(x, y, z, 0.022); if (i % 2 === 0) glows.push([x, y, z, 0.42, 1]); }
    for (let z = GZ.A + 1; z < GZ.C; z += 2.4) { bulb(GX[6] + 0.4, RF - 0.25, z, 0.05); glows.push([GX[6] + 0.45, RF - 0.25, z, 1.1, 1]); }
    for (const [x, z] of [[-8.4, GZ.C], [-4.85, GZ.C], [-1.3, GZ.C]]) { bulb(x + 0.1, TE + 1.6, z + 0.36, 0.06); glows.push([x + 0.1, TE + 1.6, z + 0.45, 1.3, 1]); }
    for (const z of [1.5, 4.5]) { bulb(15.6, 3.14, z, 0.11); glows.push([15.6, 3.14, z, 0.9, 1]); }
    for (let i = 1; i < 17; i += 3) for (const z of [2.12, 3.88]) { const x = 8.6 - (i + 0.5) * (5.05 / 17), y = PL + (i + 1) * ((FF - PL) / 17) + 0.3; bulb(x, y, z, 0.035); glows.push([x, y, z, 0.55, 2]); }
    for (const z of [-3.3, -1.35, 0.55, 4.4]) for (let i = 0; i <= 14; i++) { const t = i / 14, x = lerp(2.5, 7.8, t), y = TE - 0.3 - Math.sin(((t * 2) % 1) * Math.PI) * 0.2; bulb(x, y, z, 0.018); if (i % 2 === 0) glows.push([x, y, z, 0.3, 1]); }
    const lowerLamps = [[7.8, 1.6], [5.4, 4.3], [3.0, 1.6], [6.0, -2.5]];
    for (const [x, z] of lowerLamps) { bulb(x, FF - 0.34, z, 0.06); glows.push([x, FF - 0.36, z, 0.9, 1]); }
    stages.fit.add(new THREE.Mesh(kit.merge(bulbs), bulbMat), new THREE.Mesh(kit.merge(flick), flickMat));

    // glows: camera-facing halos, additive
    const halo = (list, parent) => {
      const pos = [], size = [];
      for (const [x, y, z, s] of list) { pos.push(x, y, z); size.push(s); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uK: { value: 0 }, uH: { value: 900 } },
        vertexShader: 'attribute float aSize; uniform float uH; varying float vA; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(aSize*projectionMatrix[1][1]*uH*.5/-mv.z, 260.); gl_Position.z-=.25*projectionMatrix[2][2]*-1./1.; vA=clamp(1.5+mv.z*.015,0.,1.); }',
        fragmentShader: 'uniform float uK; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float a=pow(1.-d,2.6); gl_FragColor=vec4(vec3(1.,.6,.27)*a*uK*vA*.55,1.); }',
      });
      const pts = new THREE.Points(g, mat);
      const size2 = new THREE.Vector2();
      pts.onBeforeRender = (r) => { const t = r.getRenderTarget(); mat.uniforms.uH.value = t ? t.height : r.getDrawingBufferSize(size2).y; };
      parent.add(pts);
      return mat;
    };
    const haloB = halo(glows.filter((g) => g[4] === 1), stages.fit);
    const haloF = halo(glows.filter((g) => g[4] === 2), stages.fit);
    // light washing the brick and pooling on the stones
    const wash = new THREE.MeshBasicMaterial({ color: 0xff9a48, map: soft, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const washAdd = (parent, x, y, z, w, h, rx = 0, ry = 0) => { const g = new THREE.PlaneGeometry(w, h); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); if (!batches.has(parent)) batches.set(parent, new Map()); const m = batches.get(parent); if (!m.has(wash)) m.set(wash, []); m.get(wash).push(g); };
    for (const n of [6, 5, 4, 3]) { washAdd(stages.fit, GX[n], 2.2, GZ.C + 0.31, 1.7, 2.6); washAdd(stages.fit, GX[n], 0.03, GZ.C + 1.6, 2.4, 3.6, -Math.PI / 2); }
    for (let x = GX[6] + 0.7; x < GX[2]; x += 1.45) washAdd(stages.fit, x, 0.55, GZ.C + 0.19, 1.3, 1.5);
    for (const n of [6, 5, 4]) { washAdd(stages.fit, GX[n] + 1.8, FF + 0.03, GZ.C + 0.1, 3.4, 1.2, -Math.PI / 2); washAdd(stages.fit, GX[n] + 1.8, FF + 1.5, GZ.C + 0.19, 4.4, 3.2); washAdd(stages.fit, GX[n] + 1.8, TE + 1.0, GZ.C + 0.02, 4.0, 3.0); }
    washAdd(stages.fit, GX[3] + 0.19, FF + 1.5, 1.2, 8, 3.4, 0, Math.PI / 2);
    for (const [x, , z] of tables.filter((t) => t[2] === FF && t[0] > 2).map((t) => [t[0], 0, t[1]])) washAdd(stages.fit, x, FF + 0.035, z, 2.4, 2.4, -Math.PI / 2);
    washAdd(stages.fit, 3.4, 0.035, 9.2, 6, 6, -Math.PI / 2);
    washAdd(stages.fit, 12, 0.04, 3, 6, 4, -Math.PI / 2);
    for (const [x, z] of [[-8, 13.6], [7.4, 13.8], [16.8, -6]]) washAdd(stages.fit, x, 0.04, z, 6, 6, -Math.PI / 2);
    for (const [x, , z] of tables.filter((t) => t[2] === TE).map((t) => [t[0], 0, t[1]])) washAdd(stages.fit, x, TE + 0.02, z, 1.9, 1.9, -Math.PI / 2);
    // long reflections of the lamps in the wet stone, running towards the resting eye
    for (const [x, z, len] of [[3.4, 9.2, 4.5], [7.4, 13.8, 3], [-4.8, 5.6, 4], [-1.3, 5.6, 4.6], [2.25, 5.6, 4], [8, 5.9, 3], [11.5, 4, 3]]) {
      const dx = POSE.pos[0] - x, dz = POSE.pos[2] - z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
      const g = new THREE.PlaneGeometry(0.5, len); g.rotateX(-Math.PI / 2); g.rotateY(a); g.translate(x + (dx / d) * len * 0.4, 0.045, z + (dz / d) * len * 0.4);
      const map = batches.get(stages.fit) || batches.set(stages.fit, new Map()).get(stages.fit); (map.get(wash) || map.set(wash, []).get(wash)).push(g);
    }

    for (const [x, z] of lowerLamps) { washAdd(stages.fit, x, PL + 0.02, z, 2.6, 2.6, -Math.PI / 2); washAdd(stages.fit, x, FF - 0.25, z, 2.4, 2.4, Math.PI / 2); }
    washAdd(stages.fit, 5.5, 1.8, GZ.B + 0.2, 6, 3);
    // light that stays on whatever the hour: violet in the tunnel, warm on the stair
    const glowMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, map: soft, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const violet = glowMat(0x7a5cff, 0.36), amber = glowMat(0xffa552, 0.3);
    const lay = (mat, parent, x, y, z, w, h, rx = 0, ry = 0) => { const g = new THREE.PlaneGeometry(w, h); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); if (!batches.has(parent)) batches.set(parent, new Map()); const m = batches.get(parent); if (!m.has(mat)) m.set(mat, []); m.get(mat).push(g); };
    for (let x = 9.6; x <= 13.9; x += 0.72) {
      const floorY = x < 10.1 ? 0.47 : x < 10.45 ? 0.32 : x < 10.8 ? 0.17 : 0.03;
      lay(violet, stages.fit, x, floorY + 0.01, 3, 0.62, 1.9, -Math.PI / 2);
      for (const z of [2.25, 3.75]) lay(violet, stages.fit, x, 1.3, z, 0.55, 2.5);
    }
    for (let i = 0; i < 17; i++) {
      const x = 8.6 - (i + 0.5) * (5.05 / 17), y = PL + (i + 1) * ((FF - PL) / 17);
      box(stages.fit, bulbMat, x + 0.142, y - 0.075, 2.5, x + 0.152, y - 0.062, 3.5);
      lay(amber, stages.fit, x, y + 0.004, 3, 0.75, 2.1, -Math.PI / 2);
    }
    for (const [x, , z] of tables.filter((t) => t[2] === FF && t[0] > 2.4).map((t) => [t[0], 0, t[1]])) lay(amber, stages.fit, x, FF + 0.025, z, 1.5, 1.5, -Math.PI / 2);
    flush();

    // the red line: from the foot of the wall, along the stones, and across the upper terrace
    const red = (pts) => { const m = kit.redLine(pts.map((p) => new THREE.Vector3(...p))); bg.add(m); };
    red([[11.8, 0.03, -1], [16.8, 0.03, 9], [19, 0.03, 5], [17, 0.03, 3], [10.8, 0.03, 3]]);
    {
      const up = [[10.8, 0.03, 3], [9.5, 0.47, 3], [8.6, 0.47, 3]];
      for (let i = 0; i < 17; i++) { const x = 8.6 - i * (5.05 / 17), y = PL + (i + 1) * ((FF - PL) / 17) + 0.012; up.push([x, y, 3], [x - 5.05 / 17, y, 3]); }
      up.push([3.0, FF + 0.03, 3.1], [3.2, FF + 0.03, 1.4], [5.2, FF + 0.03, -0.6], [6.2, FF + 0.03, -2.2]);
      red(up);
    }

    /* ---------------- his ground plan, inlaid in brass ---------------- */
    const planPts = B.groundPlan();
    planPts.push([[-13.6, -7.2], [13, -7.2], [13, 8], [-13.6, 8], [-13.6, -7.2]]);
    for (let z = -6.6; z < 6; z += 1.5) planPts.push([[-13.4, z], [-10.4, z], [-10.4, z + 1.3], [-13.4, z + 1.3]]);
    for (const x of [-8.4, -4.85, -1.3, 2.25, 5.8, 9.35]) planPts.push([[x, 5.4], [x, 7.2]]);
    const plan = kit.planLines(planPts, { width: 0.05, y: 0.02, color: 0xd8ac62 });
    plan.draw = 1; bg.add(plan);

    /* ---------------- camera ---------------- */
    // REV3 beats: title .18, story .5, night rest .82. Keys in building space: [p, pos, look, fov, shift-left]
    const rest = [POSE.pos, POSE.look, POSE.fov, POSE.shift];
    const KEYS = [
      [0, [GX[1] + 1.42, CUT.y, CUT.z], [GX[1], CUT.y, CUT.z], 46, 0],
      [0.045, [10.85, 1.93, -1.0], [9.35, 1.93, -1.0], 52, 0],
      [0.105, [16.6, 1.78, 9.4], [6, 2.9, -0.6], 52, 0.1],
      [0.18, [20.3, 1.75, 13.7], [4, 3.7, -1], 50, 0.13],
      [0.215, [20.0, 1.74, 13.0], [4, 3.6, -1], 50, 0.13],
      [0.262, [19.4, 1.67, 5.4], [12, 1.9, 2.4], 52, 0.06],
      [0.295, [17.5, 1.65, 3.1], [9, 1.85, 3.0], 52, 0],
      [0.345, [13.5, 1.66, 3.0], [6, 1.9, 3.0], 60, 0],
      [0.39, [10.3, 1.95, 3.0], [3, 3.9, 3.0], 62, 0],
      [0.43, [6.8, 3.25, 3.0], [1.5, 5.7, 2.8], 62, 0.03],
      [0.465, [3.8, 5.02, 3.1], [3.9, 4.9, -3.2], 62, 0.04],
      [0.5, [2.95, 5.08, 3.6], [8.6, 4.25, -1.8], 58, 0.2],
      [0.6, [3.15, 5.08, 3.35], [9.0, 4.3, -1.3], 58, 0.2],
      [0.69, [5.6, 5.45, 6.2], [2.5, 4.3, -0.5], 54, 0.16],
      [0.82, ...rest],
      [1, ...rest],
    ];
    const posPath = kit.path(KEYS.map((k) => [k[0], ...toW(...k[1])]), { start: 4, end: 0 });
    // the gaze leaves the glazing at the stair head a little before the feet do
    const EARLY = { 0.39: 0.38, 0.43: 0.41, 0.465: 0.445 };
    const lookPath = kit.path(KEYS.map((k) => [EARLY[k[0]] ?? k[0], ...toW(...k[2])]), { start: 0, end: 0 });
    const scalar = (i, p) => {
      let j = 0; while (j < KEYS.length - 2 && p > KEYS[j + 1][0]) j++;
      return lerp(KEYS[j][i], KEYS[j + 1][i], smooth(KEYS[j][0], KEYS[j + 1][0], p));
    };
    const dir = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const cam = (p, out, narrow) => {
      posPath(Math.min(p, 0.82), out.pos); lookPath(Math.min(p, 0.82), out.look);
      dir.copy(out.look).sub(out.pos);
      const open = smooth(0.04, 0.11, p);
      if (!narrow) dir.applyAxisAngle(Y, scalar(4, p)); else dir.y -= dir.length() * POSE.tilt * open;
      out.look.copy(out.pos).add(dir);
      out.fov = scalar(3, p) + (narrow ? POSE.wide * open : 0);
    };

    /* ---------------- light: violet dusk, warm lamps against cool shade ---------------- */
    const dusk = { ...L.presets.rose, sunAz: -136, sunEl: 17, sunColor: [1.0, 0.68, 0.46], sunInt: 4.6, hemiSky: [0.46, 0.52, 0.86], hemiGround: [0.3, 0.24, 0.24], hemiInt: 0.85, fogColor: [0.46, 0.4, 0.58], fogDensity: 0.0032, mist: 0.004, exposure: 1.0, contrast: 0.4, monoAmt: 0.02, mono: [1, 1, 1], shadowTint: [0.004, 0.006, 0.03], bloom: 0.12 };
    const night = { ...L.presets.night, exposure: 1.18, sunInt: 1.5, hemiInt: 1.35, fogDensity: 0.005, mist: 0.006, bloom: 0.24, monoAmt: 0.05 };
    // Parkview's end light, with the sun turned by the angle between the two walls (35 degrees)
    const rake = { ...L.presets.rose, sunColor: [1.0, 0.7, 0.52], sunAz: -140, sunEl: 20, sunInt: 4.4, hemiInt: 0.72, fogDensity: 0.0035, mist: 0.01, exposure: 0.87, contrast: 0.36, monoAmt: 0.12, bloom: 0.1, shaft: 0.2 };
    const mixState = (p) => (p < 0.13 ? L.mix(rake, dusk, smooth(0.05, 0.13, p)) : L.mix(dusk, night, smooth(0.62, 0.8, p)));

    const casters = []; bg.traverse((o) => { if (o.isMesh && o.castShadow) casters.push(o); });
    const rest8 = []; for (const k in stages) rest8.push(stages[k]);
    rest8.push(garden0, gardenF, houses);
    let flicker = 1;
    const warm = new THREE.Color(1.0, 0.66, 0.34);
    const update = (p) => {
      // the cut frame shows only the wall; the night rest needs no moon shadows
      for (const o of rest8) o.visible = p > 0.052;
      const shade = p < 0.83;
      for (const o of casters) o.castShadow = shade;
      // nothing hangs over the wall in the cut frame; the climbers come down just after
      const creep = smooth(0.02, 0.07, p);
      hang.visible = gardenB.visible = creep > 0;
      hang.userData.grow(creep);
      gardenB.userData.grow(0.62 * creep + 0.38 * smooth(0.05, 0.42, p));
      const night01 = smooth(0.6, 0.8, p);
      roomMat.color.setScalar(lerp(0.9, 1.65, night01) * (1 - 0.35 * smooth(0.42, 0.47, p) * (1 - smooth(0.62, 0.7, p))));
      winMats[0].color.setScalar(lerp(0.7, 1.25, night01));
      const k = lerp(1.7, 3.0, night01);
      bulbMat.color.copy(warm).multiplyScalar(k);
      flickMat.color.copy(warm).multiplyScalar(k * flicker);
      haloB.uniforms.uK.value = lerp(0.24, 0.62, night01);
      haloF.uniforms.uK.value = lerp(0.3, 0.62, night01) * flicker;
      wash.opacity = lerp(0.13, 0.36, night01) * smooth(0.02, 0.1, p);
    };
    update(0);

    const lampW = toW(3.4, 4.4, 9.2);
    return {
      group,
      cam: (p, out) => cam(p, out, false),
      camNarrow: (p, out) => cam(p, out, true),
      look: mixState,
      update,
      exit: { pos: [0, -1], heading: 0 },
      life: [
        { type: 'petals', chance: 0.7, p: [0.18, 0.75], from: toW(-2, RF + 0.6, 5), to: toW(1, TE, 2), area: [6, 1, 4], count: 30, every: [10, 24] },
        { type: 'moths', chance: 0.4, p: [0.68, 1], from: lampW, to: lampW, area: [1.2, 0.8, 1.2], count: 8, every: [8, 20] },
        { type: 'custom', chance: 0.1, p: [0.68, 1], every: [14, 30], run: (k) => { flicker = k >= 1 || k <= 0 ? 1 : (Math.sin(k * 61) * Math.sin(k * 23) > 0.1 ? 0.12 : 1); } },
      ],
    };
  },
};
