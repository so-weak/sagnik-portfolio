// Working drawings (m29 to m31): the Babylon again, walked through as its own drawing.
import * as B from './babylon/building.js';
import { Pen, GLYPH, WHITE, OCHRE, PALE, BLUE, RED } from './babylon/lines.js';

const { GX, GZ, PL, FF, TE, RF, POSE } = B;
const BX = 4.6, BZ = -24; // where the drawn house stands: south front faces the visitor
const END = -84; // the last eye position: the hall is 3 x 3 for 5 m beyond it
const HALL = END - 5, CORE = HALL - 12;

export default {
  key: 'technical',
  async build(ctx) {
    const { THREE, kit, look: L } = ctx;
    const { smooth, lerp, rand } = kit;
    const R = rand(8);
    const group = new THREE.Group();

    let font = 'Jost, Futura, sans-serif';
    try { const f = new FontFace('JostWalk', 'url(assets/fonts/Jost-300.woff2)'); await f.load(); document.fonts.add(f); font = 'JostWalk, ' + font; } catch { /* system face */ }
    // drawing annotation: thin and small
    const label = (text, x, y, z, h = 0.22, color = '#d9d5ca', align = 0.5) => {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      const px = 64, f = `300 ${px}px ${font}`;
      g.font = f; c.width = Math.ceil(g.measureText(text).width) + 16; c.height = px + 24;
      g.font = f; g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 8, c.height / 2);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
      s.scale.set((h * c.width) / px, (h * c.height) / px, 1); s.position.set(x, y, z); s.center.set(align, 0.5); s.renderOrder = 5;
      return s;
    };
    // faint washes that give the outlines a body
    const washMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });

    /* ---------------- floor ---------------- */
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 170), new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.93 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.004, -45); floor.receiveShadow = true; group.add(floor);

    /* ---------------- the house in line ---------------- */
    const grid = new Pen(), house = new Pen(), fine = new Pen();
    const fills = [];
    const bx = (x) => BX + x, bz = (z) => BZ + z;
    // when each part is laid down: left to right, bottom to top
    const tAt = (x, y = 0) => Math.max(0, Math.min(0.9, (x - GX[6]) / 30 + y / 24 + R() * 0.04));
    const hb = (x0, y0, z0, x1, y1, z1, o) => house.box(bx(x0), y0, bz(z0), bx(x1), y1, bz(z1), { t: tAt(x0, y0), dt: 0.18, ...o });

    for (const w of B.WALLS) {
      B.wallRuns(w, (a, b, y0, y1) => {
        const h = w.t / 2;
        const [x0, x1, z0, z1] = w.axis === 'x' ? [a, b, w.at - h, w.at + h] : [w.at - h, w.at + h, a, b];
        hb(x0, y0, z0, x1, y1, z1, { w: 0.8, c: WHITE });
        if (y0 <= w.base + 0.01) house.poly([[bx(x0), y0 + 0.01, bz(z0)], [bx(x1), y0 + 0.01, bz(z0)], [bx(x1), y0 + 0.01, bz(z1)], [bx(x0), y0 + 0.01, bz(z1)], [bx(x0), y0 + 0.01, bz(z0)]], { w: 1.9, t: tAt(x0, y0) });
        const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate(bx((x0 + x1) / 2), (y0 + y1) / 2, bz((z0 + z1) / 2)); fills.push(g);
        // brick hatching: 45 degree strokes on the face
        if (w.mat === 'plaster') return;
        const face = w.at + (w.at > 0 ? h : -h), step = 0.24, W = b - a, H = y1 - y0;
        for (let d = -H + step / 2; d < W; d += step) {
          const s0 = Math.max(0, -d), s1 = Math.min(H, W - d);
          if (s1 - s0 < 0.04) continue;
          const P = (s) => (w.axis === 'x' ? [bx(a + d + s), y0 + s, bz(face)] : [bx(face), y0 + s, bz(a + d + s)]);
          fine.line(P(s0), P(s1), { w: 0.55, c: PALE, t: tAt(w.axis === 'x' ? a + d : w.at, y0) + 0.05 });
        }
      });
    }
    for (const w of B.WINDOWS) {
      const out = w.at > 0 ? 1 : -1, d = w.at + out * 0.17;
      const P = (u, y) => (w.axis === 'x' ? [bx(u), y, bz(d)] : [bx(d), y, bz(u)]);
      const t = tAt(w.axis === 'x' ? w.a : w.at, w.y0) + 0.06;
      house.poly([P(w.a, w.y0), P(w.b, w.y0), P(w.b, w.y1), P(w.a, w.y1), P(w.a, w.y0)], { w: 1.3, t });
      for (let i = 1; i < w.nx; i++) house.line(P(lerp(w.a, w.b, i / w.nx), w.y0), P(lerp(w.a, w.b, i / w.nx), w.y1), { w: 0.7, t });
      for (let i = 1; i < w.ny; i++) house.line(P(w.a, lerp(w.y0, w.y1, i / w.ny)), P(w.b, lerp(w.y0, w.y1, i / w.ny)), { w: 0.7, t });
    }
    for (const p of B.PIERS) { const h = p.s / 2; hb(p.x - h, p.y0, p.z - h, p.x + h, p.y1, p.z + h, { w: 1.4 }); hb(p.x - h - 0.05, p.y1, p.z - h - 0.05, p.x + h + 0.05, p.y1 + 0.09, p.z + h + 0.05, { w: 0.8 }); }
    for (const s of B.SLABS) hb(s.x0, s.y, s.z0, s.x1, s.y + s.h, s.z1, { w: s.stage === 'base' ? 1.6 : 0.9 });
    const rail = (a, b, y, h) => {
      const t = tAt(a[0], y) + 0.08, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (const yy of [y + h, y + h - 0.12]) house.line([bx(a[0]), yy, bz(a[1])], [bx(b[0]), yy, bz(b[1])], { w: 0.9, t });
      for (let i = 0, n = Math.round(len / 0.18); i <= n; i++) { const x = lerp(a[0], b[0], i / n), z = lerp(a[1], b[1], i / n); fine.line([bx(x), y, bz(z)], [bx(x), y + h - 0.12, bz(z)], { w: 0.55, t }); }
    };
    for (const r of B.RAILS) rail(r.a, r.b, r.y, r.h);
    // pergola, louvres, glass awning, as on the sections
    for (let z = GZ.A + 0.3; z <= GZ.C - 0.3; z += 0.62) hb(GX[6] - 0.1, RF + 0.24, z - 0.045, GX[3] + 0.3, RF + 0.4, z + 0.045, { w: 0.65 });
    for (const z of [GZ.A, GZ.C]) hb(GX[6] - 0.2, RF - 0.05, z - 0.2, GX[3] + 0.2, RF + 0.22, z + 0.2, { w: 1.2 });
    for (const x of [GX[6], GX[3]]) hb(x - 0.2, RF - 0.05, GZ.A, x + 0.2, RF + 0.22, GZ.C, { w: 1.2 });
    const lv = B.LOUVRE;
    for (let z = lv.z0; z <= lv.z1 + 0.01; z += lv.step) for (const dz of [-0.035, 0.035]) house.line([bx(lv.x), lv.y0, bz(z + dz)], [bx(lv.x), lv.y1, bz(z + dz)], { w: 0.75, t: tAt(lv.x, TE) });
    const aw = B.AWNING;
    for (const z of aw.zs) {
      const t = tAt(aw.x0, TE);
      house.poly([[bx(aw.x0), aw.y0 + 0.08, bz(z)], [bx(aw.x1), aw.y1, bz(z)], [bx(aw.x0), aw.y0 - 0.08, bz(z)]], { w: 1.2, c: OCHRE, t });
      fine.line([bx(aw.x0), TE + 0.9, bz(z)], [bx(aw.x1 - 1.4), TE + 0.08, bz(z)], { w: 0.6, c: OCHRE, t });
    }
    house.line([bx(aw.x1), aw.y1, bz(GZ.A)], [bx(aw.x1), aw.y1, bz(GZ.C)], { w: 1, c: OCHRE, t: 0.6 });
    // door swings and the dog-leg stair inside
    for (const [x, z, r, a0, sweep] of B.DOORS) {
      const pts = [[bx(x), PL + 0.02, bz(z)]];
      for (let i = 0; i <= 14; i++) pts.push([bx(x + Math.cos(a0 + (sweep * i) / 14) * r), PL + 0.02, bz(z + Math.sin(a0 + (sweep * i) / 14) * r)]);
      house.poly(pts, { w: 0.8, c: OCHRE, t: tAt(x) });
    }
    for (const [y0, y1] of [[PL, FF], [FF, TE]]) {
      const n = 9, mid = (y0 + y1) / 2, rise = (mid - y0) / n;
      for (let i = 0; i < n; i++) {
        hb(GX[6] + 0.25, y0 + i * rise, 3.0 - i * 0.3, GX[6] + 1.7, y0 + (i + 1) * rise, 3.3 - i * 0.3, { w: 0.6 });
        hb(GX[6] + 1.85, mid + i * rise, 0.6 + i * 0.3, GX[6] + 3.3, mid + (i + 1) * rise, 0.9 + i * 0.3, { w: 0.6 });
      }
    }
    for (const x of [-4.6, -2.2, 0.2]) for (const z of [1.3, 3.4]) { house.circle(bx(x), PL + 0.74, bz(z), 0.43, 'y', { w: 0.8, t: tAt(x, 1) }, 18); house.line([bx(x), PL, bz(z)], [bx(x), PL + 0.74, bz(z)], { w: 0.7, t: tAt(x, 1) }); }

    /* ---------------- grid, bubbles, dimensions, section marks ---------------- */
    const glyph = (ch, cx, cy, cz, s, flat, o) => GLYPH[ch].forEach((st) => grid.poly(st.map(([u, v]) => (flat ? [cx + u * s, cy, cz - v * s] : [cx + u * s, cy + v * s, cz])), o));
    const bubble = (ch, cx, cy, cz, flat, t) => {
      grid.circle(cx, cy, cz, 0.46, flat ? 'y' : 'z', { w: 1.1, c: WHITE, t }, 30);
      glyph(ch, cx, cy, cz, 0.5, flat, { w: 1.1, c: OCHRE, t });
    };
    const notes = new THREE.Group(); group.add(notes);
    const gO = { w: 0.7, c: OCHRE };
    for (const n of [6, 5, 4, 3, 2, 1]) {
      const x = bx(GX[n]), t = tAt(GX[n]) * 0.6;
      grid.dashDot([x, 0.012, bz(GZ.C + 3.6)], [x, 0.012, bz(GZ.A - 2.4)], { ...gO, t });
      grid.dashDot([x, RF + 0.3, bz(GZ.C)], [x, 10.55, bz(GZ.C)], { ...gO, t });
      bubble(n, x, 11.0, bz(GZ.C), false, t);
      bubble(n, x, 0.02, bz(GZ.C + 4.1), true, t);
    }
    for (const r of ['A', 'B', 'C']) {
      const z = bz(GZ[r]), t = 0.1;
      grid.dashDot([bx(GX[6] - 3.1), 0.012, z], [bx(GX[1] + 2.4), 0.012, z], { ...gO, t });
      bubble(r, bx(GX[6] - 3.6), 0.02, z, true, t);
      bubble(r, bx(GX[6] - 1.6), RF + 1.3, z, false, t);
      grid.dashDot([bx(GX[6] - 1.1), RF + 1.3, z], [bx(GX[6]), RF + 1.3, z], { ...gO, t });
    }
    // bay dimensions on the floor and in the air, with the architect's tick
    const dim = (a, b, tick, t) => {
      grid.line(a, b, { w: 0.6, c: WHITE, t });
      for (const p of [a, b]) grid.line([p[0] - tick[0], p[1] - tick[1], p[2] - tick[2]], [p[0] + tick[0], p[1] + tick[1], p[2] + tick[2]], { w: 1.5, t });
    };
    const ns = [6, 5, 4, 3, 2, 1];
    for (let i = 0; i < 5; i++) {
      const a = bx(GX[ns[i]]), b = bx(GX[ns[i + 1]]), t = 0.2 + i * 0.05;
      dim([a, 10.0, bz(GZ.C)], [b, 10.0, bz(GZ.C)], [0.11, 0.11, 0], t);
      notes.add(label('3550', (a + b) / 2, 10.3, bz(GZ.C), 0.42));
      dim([a, 0.015, bz(GZ.C + 2.6)], [b, 0.015, bz(GZ.C + 2.6)], [0.13, 0, -0.13], t);
    }
    // levels at the east end, as on the elevations
    const lx = bx(GX[1] + 1.5);
    for (const [name, y] of [['G LEVEL  0', 0.02], ['PLINTH  450', PL], ['FIRST FLOOR  3450', FF], ['TERRACE  6450', TE]]) {
      grid.line([bx(GX[1] + 0.2), y, bz(GZ.C)], [lx + 1.0, y, bz(GZ.C)], { w: 0.6, t: 0.5 });
      grid.circle(lx + 1.15, y, bz(GZ.C), 0.13, 'z', { w: 1, c: OCHRE, t: 0.55 }, 16);
      grid.line([lx + 1.02, y, bz(GZ.C)], [lx + 1.28, y, bz(GZ.C)], { w: 1, c: OCHRE, t: 0.55 });
      notes.add(label(name, lx + 1.45, y + 0.02, bz(GZ.C), 0.36, '#cfae76', 0));
    }
    // section cuts AA' and CC'
    for (const [name, z] of [['A', -3.6], ['C', 2.3]]) for (const [x, prime] of [[GX[6] - 2.2, ''], [GX[1] + 1.8, '\u2032']]) {
      grid.poly([[bx(x), 0.02, bz(z)], [bx(x + 0.6), 0.02, bz(z)], [bx(x + 0.3), 0.02, bz(z - 0.45)], [bx(x), 0.02, bz(z)]], { w: 1.2, t: 0.35 });
      notes.add(label(name + prime, bx(x + 0.3), 0.55, bz(z), 0.45));
    }

    const houseM = house.build({ near: 18, far: 62 }), fineM = fine.build({ near: 14, far: 40 }), gridM = grid.build({ near: 22, far: 76 });
    // the neighbours of the site in outline, so the sweep meets the same street
    for (const [x0, x1, z0, z1, h] of [[-48, -36, -26, -19, 8], [-36, -24, -26, -19, 6.5], [-24, -13, -26, -19, 7.5], [-13, -2, -26, -19, 6], [-2, 9, -26, -19, 7], [9, 19, -26, -19, 5.8], [27, 34, -30, -18, 7], [27, 34, -18, -7, 6], [27, 34, -7, 5, 8], [27, 34, 5, 14, 6.5], [-29, -22, -16, -4, 7], [-29, -22, -4, 9, 6]]) {
      house.box(bx(x0), 0, bz(z0), bx(x1), h, bz(z1), { w: 0.7, c: PALE });
      for (let y = 1; y < h - 1.4; y += 2.45) {
        if (z1 <= -19) for (let x = x0 + 0.9; x < x1 - 0.9; x += 1.75) house.poly([[bx(x), y, bz(z1)], [bx(x + 0.8), y, bz(z1)], [bx(x + 0.8), y + 1.4, bz(z1)], [bx(x), y + 1.4, bz(z1)], [bx(x), y, bz(z1)]], { w: 0.5, c: PALE });
        else { const fx = x0 > 0 ? x0 : x1; for (let z = z0 + 0.9; z < z1 - 0.9; z += 1.75) house.poly([[bx(fx), y, bz(z)], [bx(fx), y, bz(z + 0.8)], [bx(fx), y + 1.4, bz(z + 0.8)], [bx(fx), y + 1.4, bz(z)], [bx(fx), y, bz(z)]], { w: 0.5, c: PALE }); }
      }
    }
    for (const z of [14.45, 21]) house.line([bx(-60), 0.02, bz(z)], [bx(60), 0.02, bz(z)], { w: 0.8, c: PALE });
    for (const x of [17.45, 24]) house.line([bx(x), 0.02, bz(-60)], [bx(x), 0.02, bz(14.45)], { w: 0.8, c: PALE });
    house.box(bx(-14.2), 0, bz(-8.9), bx(13.2), 1.5, bz(-8.65), { w: 0.8 });
    // the entrance gate and the UV tunnel behind it
    for (const gz of [1.5, 4.5]) house.box(bx(15.38), 0, bz(gz - 0.22), bx(15.82), 2.98, bz(gz + 0.22), { w: 1.1 });
    house.poly(Array.from({ length: 17 }, (_, i) => [bx(15.6), 2.98 + Math.sin((i / 16) * Math.PI) * 0.55, bz(1.5 + (3 * i) / 16)]), { w: 0.9 });
    for (let x = 9.6; x <= 13.9; x += 0.72) house.poly([[bx(x), 0, bz(2.18)], [bx(x), 2.62, bz(2.18)], [bx(x), 2.62, bz(3.82)], [bx(x), 0, bz(3.82)]], { w: 0.8, c: OCHRE });

    for (const p of B.PIERS) { const g = new THREE.BoxGeometry(p.s, p.y1 - p.y0, p.s); g.translate(bx(p.x), (p.y0 + p.y1) / 2, bz(p.z)); fills.push(g); }
    for (const s of B.SLABS) { const g = new THREE.BoxGeometry(s.x1 - s.x0, s.h, s.z1 - s.z0); g.translate(bx((s.x0 + s.x1) / 2), s.y + s.h / 2, bz((s.z0 + s.z1) / 2)); fills.push(g); }
    const houseFill = new THREE.Mesh(kit.merge(fills), new THREE.MeshBasicMaterial({ color: 0x26282c, transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }));
    houseFill.renderOrder = 2; fills.forEach((g) => g.dispose());
    group.add(houseM, fineM, gridM, houseFill);

    /* ---------------- the staircase of m30, at large scale ---------------- */
    const N = 12, GO = 1.1, RISE = 0.55, X0 = 1.5, X1 = 4.7, Z0 = -36;
    const zi = (i) => Z0 - i * GO;
    const pitch = (z) => ((Z0 - z) / GO) * RISE;
    const stair = new THREE.Group(); group.add(stair);
    const profile = (off) => {
      const pts = [[off, Z0 + off * 0.6]];
      for (let i = 0; i < N; i++) pts.push([(i + 1) * RISE + off, zi(i) + off * 0.6], [(i + 1) * RISE + off, zi(i + 1) + off * 0.6]);
      return pts; // [y, z]
    };
    const layer = (off, o, fill, opacity, cross = true) => {
      const pen = new Pen(), g = new THREE.Group(), pts = profile(off);
      for (const x of [X0, X1]) pen.poly(pts.map(([y, z]) => [x, y, z]), o);
      if (cross) pts.forEach(([y, z]) => pen.line([X0, y, z], [X1, y, z], { ...o, w: o.w * 0.65 }));
      if (fill !== undefined) {
        const pos = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const [y0, z0] = pts[i], [y1, z1] = pts[i + 1];
          pos.push(X0, y0, z0, X1, y0, z0, X1, y1, z1, X0, y0, z0, X1, y1, z1, X0, y1, z1);
        }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.add(new THREE.Mesh(geo, washMat(fill, opacity)));
      }
      g.userData.pen = pen; stair.add(g);
      return g;
    };
    const base = layer(0, { w: 1.5 }, 0x8d8a84, 0.06);
    {
      const pen = base.userData.pen;
      for (const x of [X0, X1]) {
        pen.line([x, -0.45 + 0, Z0 - 0.9], [x, N * RISE - 0.45, zi(N) - 0.9], { w: 1.6 });
        pen.dashDot([x, -0.1, Z0 + 1.2], [x, N * RISE + 0.6, zi(N) - 1.4], { w: 0.6, c: OCHRE });
        // section hatch of the waist slab
        for (let s = 0.2; s < N * GO; s += 0.19) { const z = Z0 - s; pen.line([x, pitch(z) - 0.02, z], [x, pitch(z) - 0.38, z - 0.22], { w: 0.5, c: PALE }); }
      }
      // goings and risers dimensioned
      pen.line([X0 - 0.5, pitch(zi(2)) + RISE, zi(2)], [X0 - 0.5, pitch(zi(2)) + RISE, zi(3)], { w: 0.7 });
      pen.line([X0 - 0.5, pitch(zi(2)), zi(2)], [X0 - 0.5, pitch(zi(2)) + RISE, zi(2)], { w: 0.7 });
      base.add(label('300', X0 - 0.55, pitch(zi(2)) + RISE + 0.14, zi(2.5), 0.09), label('150', X0 - 0.62, pitch(zi(2)) + RISE / 2, zi(2) + 0.1, 0.09));
    }
    const mortar = layer(0.05, { w: 0.9, c: PALE }, 0xb4b0a6, 0.07);
    const marble = layer(0.1, { w: 1.2, c: OCHRE }, 0x6f9274, 0.17);
    {
      const pen = marble.userData.pen;
      for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) {
        let x = X0 + R() * 2.4, z = zi(i) - R() * 0.3; const y = (i + 1) * RISE + 0.105;
        for (let j = 0; j < 5; j++) { const nx = Math.min(X1, x + 0.1 + R() * 0.25), nz = Math.max(zi(i + 1), Math.min(zi(i), z + (R() - 0.6) * 0.4)); pen.line([x, y, z], [nx, y, nz], { w: 0.55, c: 0x9fbf9c }); x = nx; z = nz; }
      }
    }
    const anti = new THREE.Group(); stair.add(anti);
    {
      const pen = new Pen(); anti.userData.pen = pen;
      const geos = [];
      for (let i = 0; i < N; i++) {
        const y = (i + 1) * RISE + 0.16, z = zi(i) + 0.06;
        pen.box(X0 + 0.05, y, z - 0.3, X1 - 0.05, y + 0.035, z, { w: 1, c: OCHRE });
        for (const o of [0.09, 0.15, 0.21]) pen.line([X0 + 0.05, y + 0.037, z - o], [X1 - 0.05, y + 0.037, z - o], { w: 0.6, c: OCHRE });
        const g = new THREE.BoxGeometry(X1 - X0 - 0.1, 0.035, 0.3); g.translate((X0 + X1) / 2, y + 0.018, z - 0.15); geos.push(g);
      }
      anti.add(new THREE.Mesh(kit.merge(geos), washMat(OCHRE, 0.2)));
    }
    const bal = new THREE.Group(); stair.add(bal);
    {
      const pen = new Pen(); bal.userData.pen = pen;
      const x = X0 + 0.14, yAt = (z, h) => pitch(z) + RISE + h;
      const za = Z0 - 0.2, zb = zi(N) + 0.3;
      // hollow section posts socketed into the steps
      for (let i = 0; i < N; i++) {
        const z = zi(i) - GO * 0.55, tread = (i + 1) * RISE;
        for (const dz of [-0.025, 0.025]) pen.line([x, tread - 0.16, z + dz], [x, yAt(z, 1.05), z + dz], { w: 1.2 });
        pen.box(x - 0.08, tread + 0.14, z - 0.08, x + 0.08, tread + 0.18, z + 0.08, { w: 0.8 });
      }
      for (const [h, w] of [[1.1, 1.8], [1.02, 1.8], [0.82, 0.9], [0.24, 0.9]]) pen.line([x, yAt(za, h), za], [x, yAt(zb, h), zb], { w });
      // crossed 20 x 6 flats between the lower rails
      const P = (s, h) => [x, yAt(Z0 - s, h), Z0 - s];
      for (let s = 0.2; s + 1.1 < N * GO; s += 0.82) { pen.line(P(s, 0.24), P(s + 1.1, 0.82), { w: 0.9 }); pen.line(P(s, 0.82), P(s + 1.1, 0.24), { w: 0.9 }); }
    }
    // part names with leaders, as written on the sheet
    const named = [[bal, 'Balustrade, 30 x 30 x 6 hollow section', 5.3, 1.1], [anti, 'Anti skid finish', 4.2, 0.2], [marble, '20mm thick Baroda green marble', 3.2, 0.12], [mortar, '10 to 12mm cement mortar 1:4', 2.2, 0.06]];
    const tags = [];
    named.forEach(([g, text, i, h], k) => {
      const z = zi(i) - 0.15, y = (Math.floor(i) + 1) * RISE + h;
      const to = [X0 - 1.5, y + 0.5 + (3 - k) * 0.14, z + 0.9];
      g.userData.pen.line([X0 + 0.14, y, z], to, { w: 0.6, c: PALE });
      g.userData.pen.line(to, [to[0] - 0.35, to[1], to[2] + 0.12], { w: 0.6, c: PALE });
      g.userData.pen.circle(X0 + 0.14, y, z, 0.035, 'x', { w: 1.2, c: OCHRE }, 10);
      const s = label(text, to[0] - 0.4, to[1], to[2] + 0.14, 0.1, '#e4e0d5', 1); g.add(s); tags.push(s);
    });
    const stairLines = [];
    for (const g of [base, mortar, marble, anti, bal]) { const m = g.userData.pen.build({ near: 14, far: 48 }); g.add(m); stairLines.push(m); }

    /* ---------------- services (m31) ---------------- */
    const plan = new Pen();
    const SZ = -63, px = (x) => x - 0.4, pz = (z) => SZ + z * 1.35;
    for (const l of B.groundPlan()) plan.poly(l.map(([x, z]) => [px(x), 0.02, pz(z)]), { w: 0.8, c: PALE, t: Math.max(0, (l[0][0] + 9) / 30) });
    for (const w of B.WALLS) if (w.stage === 'g') B.wallRuns(w, (a, b, y0, y1) => {
      const [x0, x1, z0, z1] = w.axis === 'x' ? [a, b, w.at, w.at] : [w.at, w.at, a, b];
      plan.poly([[px(x0), y1, pz(z0)], [px(x1), y1, pz(z1)]], { w: 0.6, c: PALE, t: 0.3 });
      for (const [x, z] of [[x0, z0], [x1, z1]]) plan.line([px(x), y0, pz(z)], [px(x), y1, pz(z)], { w: 0.5, c: PALE, t: 0.3 });
    });
    for (const n of [6, 5, 4, 3, 2, 1]) plan.dashDot([px(GX[n]), 0.015, pz(GZ.C + 1.2)], [px(GX[n]), 0.015, pz(GZ.A - 1.2)], { w: 0.55, c: OCHRE });
    const tubes = { [BLUE]: [], [RED]: [] };
    const up = new THREE.Vector3(0, 1, 0), va = new THREE.Vector3(), vb = new THREE.Vector3(), q = new THREE.Quaternion();
    // a run along pts, revealed from its first point between t0 and t1
    const run = (pts, color, r, t0, t1) => {
      let len = 0; const L2 = pts.slice(1).map((p, i) => { const d = Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]); len += d; return d; });
      let at = 0;
      L2.forEach((d, i) => {
        if (d < 0.02) return;
        va.set(...pts[i]); vb.set(...pts[i + 1]);
        const g = new THREE.CylinderGeometry(r, r, d, 8, Math.max(1, Math.ceil(d / 0.6)), true);
        const pos = g.attributes.position, T = new Float32Array(pos.count);
        for (let k = 0; k < pos.count; k++) T[k] = lerp(t0, t1, (at + pos.getY(k) + d / 2) / len);
        g.setAttribute('aT', new THREE.BufferAttribute(T, 1));
        q.setFromUnitVectors(up, vb.clone().sub(va).normalize()); g.applyQuaternion(q);
        g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2);
        tubes[color].push(g); at += d;
        const s = new THREE.SphereGeometry(r * 1.45, 8, 6); s.translate(vb.x, vb.y, vb.z);
        s.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(s.attributes.position.count).fill(lerp(t0, t1, at / len)), 1));
        tubes[color].push(s);
      });
    };
    const Y = 2.75, MOUTH = -72; // runs stop just past the hall
    // the four overhead runs of the corridor: two blue (water), two red (power)
    [[-0.75, BLUE], [-0.25, BLUE], [0.25, RED], [0.75, RED]].forEach(([x, c], i) => run([[x, Y, -58 - i * 0.6], [x, Y, HALL - 0.5]], c, 0.06, 0.28 + i * 0.04, 0.98));
    // electrical: down lights of both floors looped back to the distribution board
    const elec = [[-5, 1.2], [-2.6, 1.2], [-0.2, 1.2], [2.2, 1.2], [-5, 3.6], [-2.6, 3.6], [-0.2, 3.6], [2.2, 3.6], [-6.8, -4.1], [-4, -1.4], [0.4, -4.1], [4, -3.6], [7.6, 1.2], [6.4, 3.6]];
    elec.forEach(([x, z], i) => {
      const X = px(x), Zp = pz(z), main = i % 2 ? 0.25 : 0.75, y = 2.95 + (i % 3) * 0.16, t0 = 0.02 + i * 0.018;
      run([[X, 0.03, Zp], [X, y, Zp], [main, y, Zp], [main, Y, Zp - 0.5]], RED, 0.016, t0, t0 + 0.5);
      plan.circle(X, 0.03, Zp, 0.2, 'y', { w: 1, c: RED }, 14); plan.line([X - 0.28, 0.03, Zp], [X + 0.28, 0.03, Zp], { w: 0.7, c: RED }); plan.line([X, 0.03, Zp - 0.28], [X, 0.03, Zp + 0.28], { w: 0.7, c: RED });
      plan.circle(X, y, Zp, 0.14, 'y', { w: 0.8 }, 12);
      plan.line([px(2.4), 0.03, pz(1.9)], [X, 0.03, Zp], { w: 0.6, c: RED, t: t0 });
    });
    // plumbing: the toilet block and the kitchen, soil pipes low, supply high
    const wet = [[6.2, -4.5], [7.1, -4.5], [8.0, -4.5], [8.9, -4.5], [-7.7, -1.0], [-3.6, -4.5], [-1.0, -4.5]];
    wet.forEach(([x, z], i) => {
      const X = px(x), Zp = pz(z), main = i % 2 ? -0.25 : -0.75, y = 2.2 + (i % 4) * 0.13, t0 = 0.08 + i * 0.03;
      run([[X, 0.6, Zp], [X, y, Zp], [X, y, Zp - 0.7 - i * 0.12], [main, y, Zp - 0.7 - i * 0.12], [main, Y, Zp - 1.2 - i * 0.12]], BLUE, 0.035, t0, t0 + 0.55);
      run([[X, 0.6, Zp], [X, 0.1, Zp], [X, 0.1, pz(-5.8)]], BLUE, 0.055, t0, t0 + 0.2);
      plan.circle(X, 0.62, Zp, 0.18, 'y', { w: 0.9 }, 14); plan.circle(X, 0.03, Zp, 0.26, 'y', { w: 0.9, c: BLUE }, 16);
    });
    run([[px(-7.7), 0.1, pz(-5.8)], [px(10.4), 0.1, pz(-5.8)], [px(10.4), 0.1, pz(4)]], BLUE, 0.075, 0.2, 0.7);
    const svc = new THREE.Group(); group.add(svc);
    svc.add(label('Distribution board', px(2.4) + 0.4, 1.5, pz(1.9), 0.36, '#e3b9ae', 0), label('110 soil pipe', px(10.4) + 0.2, 0.55, pz(0), 0.36, '#b4cbe0', 0), label('25 cold water supply', px(6.2), 3.5, pz(-4.5), 0.36, '#b4cbe0', 0), label('12W LED down light', px(2.6), 3.5, pz(3.6), 0.36, '#e3b9ae', 0));
    plan.box(px(2.4) - 0.3, 1.1, pz(1.9) - 0.09, px(2.4) + 0.3, 1.9, pz(1.9) + 0.09, { w: 1.2, c: OCHRE });
    run([[px(2.4), 1.9, pz(1.9)], [px(2.4), 3.1, pz(1.9)], [0.75, 3.1, pz(1.9)], [0.75, Y, pz(1.9) - 0.5]], RED, 0.04, 0, 0.35);

    const uRun = { value: 0 };
    const runs = new THREE.Group(); group.add(runs);
    for (const color of [BLUE, RED]) {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25, emissive: color, emissiveIntensity: 0.62 });
      mat.onBeforeCompile = (s) => {
        s.uniforms.uRun = uRun;
        s.vertexShader = 'attribute float aT; varying float vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT;');
        s.fragmentShader = 'uniform float uRun; varying float vT;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vT > uRun) discard;');
      };
      mat.customProgramCacheKey = () => 'tech-run';
      const m = new THREE.Mesh(kit.merge(tubes[color]), mat); tubes[color].forEach((g) => g.dispose()); runs.add(m);
    }
    const planM = plan.build({ near: 14, far: 52 });
    group.add(planM);

    /* ---------------- the hospital hall drawn in white, the healing core open beyond ---------------- */
    const cor = new Pen();
    for (const x of [-1.5, 1.5]) for (const y of [0.012, 3]) cor.line([x, y, MOUTH], [x, y, HALL], { w: 1.9 });
    for (let z = MOUTH; z >= HALL - 0.01; z -= 1.7) {
      cor.poly([[-1.5, 0.012, z], [-1.5, 3, z], [1.5, 3, z], [1.5, 0.012, z]], { w: 0.8 });
      for (const x of [-0.75, -0.25, 0.25, 0.75]) cor.circle(x, Y, z + 0.02, 0.09, 'z', { w: 0.8, c: PALE }, 14);
      cor.line([-0.9, 3, z], [-0.9, Y - 0.06, z], { w: 0.6, c: PALE }); cor.line([0.9, 3, z], [0.9, Y - 0.06, z], { w: 0.6, c: PALE });
      cor.line([-0.9, Y - 0.08, z], [0.9, Y - 0.08, z], { w: 0.8, c: PALE });
    }
    for (const x of [-1.5, 1.5]) for (const y of [0.9, 1.1, 2.15]) cor.line([x, y, MOUTH], [x, y, HALL], { w: 0.6, c: PALE });
    for (let x = -0.9; x < 1.5; x += 0.6) cor.line([x, 0.012, MOUTH], [x, 0.012, HALL], { w: 0.5, c: PALE });
    // the core: 14 m wide, 11 m high, galleries at two levels round a planted court
    cor.poly([[-7, 0.012, HALL], [-7, 11, HALL], [7, 11, HALL], [7, 0.012, HALL], [1.5, 0.012, HALL], [1.5, 3, HALL], [-1.5, 3, HALL], [-1.5, 0.012, HALL], [-7, 0.012, HALL]], { w: 1.8 });
    cor.poly([[-7, 0.012, CORE], [-7, 11, CORE], [7, 11, CORE], [7, 0.012, CORE], [-7, 0.012, CORE]], { w: 1.4 });
    for (const x of [-7, 7]) for (const y of [0.012, 11]) cor.line([x, y, HALL], [x, y, CORE], { w: 1.4 });
    for (const y of [3.6, 7.3]) {
      for (const d of [0, -0.25]) {
        cor.poly([[-5, y + d, HALL], [-5, y + d, CORE + 2], [5, y + d, CORE + 2], [5, y + d, HALL]], { w: 1.1, c: d ? OCHRE : WHITE });
      }
      for (let z = HALL; z > CORE + 2; z -= 0.45) for (const x of [-5, 5]) cor.line([x, y, z], [x, y + 1.1, z], { w: 0.45, c: PALE });
      for (let x = -5; x <= 5; x += 0.45) cor.line([x, y, CORE + 2], [x, y + 1.1, CORE + 2], { w: 0.45, c: PALE });
      for (const x of [-5, 5]) cor.line([x, y + 1.1, HALL], [x, y + 1.1, CORE + 2], { w: 0.9 });
      cor.line([-5, y + 1.1, CORE + 2], [5, y + 1.1, CORE + 2], { w: 0.9 });
    }
    for (const x of [-5, -2.5, 2.5, 5]) cor.line([x, 0, CORE + 2], [x, 11, CORE + 2], { w: 0.9 });
    for (let x = -5; x <= 5; x += 1.25) cor.line([x, 11, HALL], [x, 11, CORE], { w: 0.6, c: PALE });
    for (let z = HALL; z > CORE; z -= 1.5) cor.line([-5, 11, z], [5, 11, z], { w: 0.6, c: PALE });
    // the planted heart: a round bed and a tree, drawn as on his sections
    const GREEN = 0x8fbf86;
    for (const r of [2.2, 2.45]) cor.circle(0, 0.3, HALL - 6, r, 'y', { w: 1, c: GREEN }, 40);
    cor.line([0, 0.3, HALL - 6], [0, 3.6, HALL - 6], { w: 1.6, c: GREEN });
    for (let i = 0; i < 150; i++) {
      const a = R() * 6.283, b = Math.acos(R() * 2 - 1), r = 0.55 + R() * 0.45;
      const x = Math.sin(b) * Math.cos(a) * 2 * r, y = 4.4 + Math.cos(b) * 1.6 * r, z = HALL - 6 + Math.sin(b) * Math.sin(a) * 2 * r;
      cor.circle(x, y, z, 0.13 + R() * 0.2, 'z', { w: 0.55, c: GREEN }, 9);
      if (i % 6 === 0) cor.line([0, 2.6 + R(), HALL - 6], [x, y, z], { w: 0.6, c: GREEN });
    }
    for (let i = 0; i < 60; i++) { const a = R() * 6.283, d = R() * 2.1, x = Math.cos(a) * d, z = HALL - 6 + Math.sin(a) * d; cor.line([x, 0.3, z], [x + (R() - 0.5) * 0.3, 0.55 + R() * 0.5, z], { w: 0.6, c: GREEN }); }
    const corM = cor.build({ near: 12, far: 40 });
    group.add(corM);

    /* ---------------- the stair cut through, drawn behind the detail (m30) ---------------- */
    const back = new Pen();
    {
      const X = 7.2;
      for (const y of [0.02, 3.35, 6.7]) { back.line([X, y, -33], [X, y, -52], { w: 1.4 }); back.line([X, y - 0.22, -33], [X, y - 0.22, -52], { w: 0.8 }); back.dashDot([X, y, -31], [X, y, -54], { w: 0.6, c: OCHRE }); }
      for (const z of [-35, -42.5, -50]) { back.box(X - 0.15, 0, z - 0.17, X + 0.15, 9, z + 0.17, { w: 0.9 }); for (let y = 0.2; y < 9; y += 0.3) back.line([X - 0.15, y, z - 0.17], [X - 0.15, y + 0.22, z + 0.17], { w: 0.45, c: PALE }); }
      for (const [y0, z0, dz] of [[0, -36, -1], [3.35, -48.6, 1]]) {
        const pts = [[X, y0, z0]];
        for (let i = 0; i < 12; i++) pts.push([X, y0 + (i + 1) * 0.279, z0 + dz * i * 0.9], [X, y0 + (i + 1) * 0.279, z0 + dz * (i + 1) * 0.9]);
        back.poly(pts, { w: 1 });
        back.line([X, y0 - 0.25, z0 + dz * 0.3], [X, y0 + 3.1, z0 + dz * 11.1], { w: 1 });
        back.line([X, y0 + 1.0, z0], [X, y0 + 4.35, z0 + dz * 10.8], { w: 0.8 });
        for (let i = 0; i < 12; i++) back.line([X, y0 + (i + 1) * 0.279, z0 + dz * (i + 0.5) * 0.9], [X, y0 + (i + 1) * 0.279 + 0.9, z0 + dz * (i + 0.5) * 0.9], { w: 0.55 });
      }
      for (let z = -35; z >= -50; z -= 2.5) { back.line([X, 9.3, z], [X, 9.3, z - 2.5], { w: 0.6 }); back.line([X, 9.15, z + 0.15], [X, 9.45, z - 0.15], { w: 1.2 }); }
      back.circle(X - 0.05, 2.0, -38.7, 1.25, 'x', { w: 0.9, c: OCHRE }, 44);
    }
    const backM = back.build({ near: 14, far: 44 });
    group.add(backM);

    // drafting dust hanging in the air
    const dustG = new THREE.BufferGeometry(), dust = [];
    for (let i = 0; i < 1400; i++) dust.push((R() - 0.5) * 30, R() * 9, -2 - R() * 90);
    dustG.setAttribute('position', new THREE.Float32BufferAttribute(dust, 3));
    group.add(new THREE.Points(dustG, new THREE.PointsMaterial({ color: 0xd8d2c4, size: 0.018, transparent: true, opacity: 0.55, depthWrite: false })));

    group.add(kit.redLine([[BX + 11.6, BZ + 3], [BX + 4, BZ + 9], [1, -30], [-2.6, -38], [-2.6, -54], [-1.2, -64], [0, -72], [0, HALL]]));

    /* ---------------- camera ---------------- */
    // REV3, 300vh: GA .2, stair .5, services .8. p = 0 is the shared pose, over Babylon's last frame.
    // [p, x,y,z, lx,ly,lz, fov, shift-left]
    const P = POSE.pos, Q = POSE.look;
    const rest = [BX + P[0], P[1], BZ + P[2], BX + Q[0], Q[1], BZ + Q[2], POSE.fov, POSE.shift];
    const K = [
      [0, ...rest],
      [0.07, ...rest],
      [0.19, 16.5, 11.5, -5.5, 4.4, 3.6, -24.5, 46, 0.2],
      [0.26, 15.2, 11.2, -6.5, 4.4, 3.5, -24.8, 46, 0.2],
      [0.38, -2.4, 4.6, -32, 3.6, 2.6, -42, 52, 0.15],
      [0.48, -4.0, 4.7, -36.2, 2.8, 3.4, -43.6, 53, 0.19],
      [0.57, -3.7, 5.3, -38.0, 3.0, 3.8, -45.8, 53, 0.19],
      [0.7, -3.0, 5.6, -53, 1.0, 0.2, -66, 56, 0.15],
      [0.82, -2.6, 4.6, -57, 0.6, 0.9, -69, 56, 0.19],
      [0.93, 0, 1.9, -76, 0, 2.0, -92, 55, 0],
      [1, 0, 1.65, END, 0, 1.65, END - 16, 55, 0],
    ];
    const posPath = kit.path(K.map((k) => [k[0], k[1], k[2], k[3]]), { start: 0, end: 40 });
    const lookPath = kit.path(K.map((k) => [k[0], k[4], k[5], k[6]]), { start: 0, end: 40 });
    const scalar = (i, p) => { let j = 0; while (j < K.length - 2 && p > K[j + 1][0]) j++; return lerp(K[j][i], K[j + 1][i], smooth(K[j][0], K[j + 1][0], p)); };
    const dir = new THREE.Vector3(), Yaxis = new THREE.Vector3(0, 1, 0);
    const cam = (p, out, narrow) => {
      posPath(p, out.pos); lookPath(p, out.look);
      dir.copy(out.look).sub(out.pos);
      const open = 1 - smooth(0.92, 0.99, p);
      if (!narrow) dir.applyAxisAngle(Yaxis, scalar(8, p)); else dir.y -= dir.length() * POSE.tilt * open;
      out.look.copy(out.pos).add(dir);
      out.fov = scalar(7, p) + (narrow ? POSE.wide * open : 0);
    };

    // same exposure as the night it is swept over
    const deep = { ...L.presets.charcoal, cloudAmt: 0.1, fogDensity: 0.008, mist: 0.004, bloom: 0.14, grain: 0.035, exposure: 1.15 };
    const last = { ...L.presets.lines, fogDensity: 0.012, exposure: 1.1 };
    const state = (p) => L.mix(deep, last, smooth(0.72, 0.95, p));

    const update = (p) => {
      houseM.visible = fineM.visible = gridM.visible = houseFill.visible = notes.visible = p < 0.44;
      const ga = 1 - smooth(0.32, 0.43, p);
      houseM.material.uniforms.uAlpha.value = ga;
      fineM.material.uniforms.uAlpha.value = ga * 0.5;
      gridM.material.uniforms.uAlpha.value = ga;
      // the pure elevation first; grid, bubbles and dimensions are laid on as the eye moves off
      gridM.material.uniforms.uDraw.value = smooth(0.02, 0.17, p);
      for (const s of notes.children) { s.material.opacity = ga * smooth(0.08, 0.16, p); }
      houseFill.material.opacity = 0.92 * ga; houseFill.material.depthWrite = ga > 0.6;
      const draw = smooth(0.24, 0.42, p), ex = smooth(0.4, 0.52, p) * (1 - 0.2 * smooth(0.6, 0.7, p));
      for (const m of stairLines) m.material.uniforms.uDraw.value = draw;
      stair.visible = backM.visible = p > 0.25 && p < 0.88;
      backM.material.uniforms.uDraw.value = smooth(0.28, 0.5, p);
      backM.material.uniforms.uAlpha.value = 0.75 * (1 - smooth(0.68, 0.8, p));
      mortar.position.set(0, ex * 0.42, ex * 0.2);
      marble.position.set(0, ex * 0.95, ex * 0.45);
      anti.position.set(0, ex * 1.5, ex * 0.7);
      bal.position.set(-ex * 0.55, ex * 2.15, 0);
      const tagA = smooth(0.42, 0.48, p) * (1 - smooth(0.6, 0.66, p));
      for (const s of tags) { s.material.opacity = tagA; s.visible = tagA > 0.01; }
      planM.material.uniforms.uDraw.value = smooth(0.52, 0.7, p);
      planM.visible = runs.visible = p > 0.5;
      const sv = smooth(0.66, 0.74, p) * (1 - smooth(0.86, 0.9, p));
      svc.visible = sv > 0.01; for (const s of svc.children) s.material.opacity = sv;
      uRun.value = smooth(0.56, 0.84, p);
      corM.material.uniforms.uDraw.value = smooth(0.6, 0.8, p);
      corM.visible = p > 0.58;
    };
    update(0);

    return {
      group,
      cam: (p, out) => cam(p, out, false),
      camNarrow: (p, out) => cam(p, out, true),
      look: state,
      update,
      exit: { pos: [0, END], heading: 0 },
      life: [{ type: 'linebird', chance: 0.2, p: [0.06, 0.6], from: [-10, 7, -20], to: [12, 10, -40], area: [4, 2, 6], count: 1, every: [14, 30] }],
    };
  },
};
