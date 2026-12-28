// Working drawings: the two storey eating house of sheets m29 (GA), m30
// (staircase detail) and m31 (electrical and plumbing). Grid 6 to 1 runs left
// to right, grid A (back) to C (front), as on the plans.

const GX = { 6: -8.4, 5: -4.85, 4: -1.3, 3: 2.25, 2: 5.8, 1: 9.35 };
const GZ = { A: -5.0, B: -0.25, C: 5.0 };
const PL = 0.45; // plinth
const FF = 3.35; // first floor
const TE = 6.2; // terrace
const RF = 8.6; // roof over the upper terrace

// Stroke letters for the grid bubbles, in a unit box centred on the origin.
const GLYPH = {
  A: [[[-0.3, -0.45], [0, 0.45], [0.3, -0.45]], [[-0.18, -0.1], [0.18, -0.1]]],
  B: [[[-0.25, -0.45], [-0.25, 0.45], [0.12, 0.45], [0.27, 0.25], [0.12, 0.03], [-0.25, 0.03]], [[0.12, 0.03], [0.3, -0.2], [0.14, -0.45], [-0.25, -0.45]]],
  C: [[[0.28, 0.3], [0.08, 0.45], [-0.16, 0.4], [-0.3, 0.12], [-0.3, -0.15], [-0.15, -0.4], [0.1, -0.45], [0.28, -0.3]]],
  1: [[[-0.18, 0.25], [0.04, 0.45], [0.04, -0.45]], [[-0.18, -0.45], [0.25, -0.45]]],
  2: [[[-0.26, 0.25], [-0.1, 0.45], [0.16, 0.43], [0.27, 0.23], [0.18, 0.02], [-0.28, -0.45], [0.3, -0.45]]],
  3: [[[-0.26, 0.45], [0.26, 0.45], [-0.02, 0.08], [0.22, 0.0], [0.28, -0.22], [0.12, -0.43], [-0.12, -0.45], [-0.28, -0.32]]],
  4: [[[0.14, -0.45], [0.14, 0.45], [-0.3, -0.16], [0.3, -0.16]]],
  5: [[[0.24, 0.45], [-0.2, 0.45], [-0.24, 0.04], [0.08, 0.1], [0.27, -0.07], [0.25, -0.3], [0.06, -0.45], [-0.25, -0.38]]],
  6: [[[0.2, 0.45], [-0.08, 0.28], [-0.25, -0.02], [-0.27, -0.25], [-0.1, -0.45], [0.14, -0.45], [0.28, -0.26], [0.22, -0.05], [0.0, 0.05], [-0.24, -0.08]]],
};

// the enlarged stair of the detail beat
const D = { n: 7, going: 1.3, rise: 0.74, x0: -4.55, z: 8.6, w: 2.5, waist: 0.75, rail: 3.5 };

export default function build(kit) {
  const { THREE, lerp, smooth } = kit;
  const group = new THREE.Group();
  const parts = {};
  const make = (name, opts) => (parts[name] = kit.part(name, opts));

  /* ---------- ground: grid, bubbles, section marks, parked cars ---------- */
  const grid = make('grid', { width: 0.95, shadow: false });
  const dashDot = (a, b) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const unit = 1.5;
    const pt = (s) => [lerp(a[0], b[0], s / len), 0.02, lerp(a[1], b[1], s / len)];
    for (let s = 0; s < len; s += unit) {
      grid.line([pt(s), pt(Math.min(len, s + 1.02))]);
      if (s + 1.3 < len) grid.line([pt(s + 1.22), pt(s + 1.32)]);
    }
  };
  const glyph = (ch, cx, cz, s) => GLYPH[ch].forEach((stroke) =>
    grid.line(stroke.map(([x, y]) => [cx + x * s, 0.04, cz - y * s])));
  const bubble = (ch, cx, cz) => {
    grid.circle(0.62, cx, 0.03, cz, { axis: 'y' });
    glyph(ch, cx, cz, 0.78);
  };
  [1, 2, 3, 4, 5, 6].forEach((n) => {
    dashDot([GX[n], -7.5], [GX[n], 6.9]);
    bubble(n, GX[n], -8.15);
  });
  ['A', 'B', 'C'].forEach((n) => {
    dashDot([-9.55, GZ[n]], [10.9, GZ[n]]);
    bubble(n, -10.2, GZ[n]);
  });
  // bay dimension strings with architect's ticks
  const dim = (a, b) => {
    grid.line([[a[0], 0.02, a[1]], [b[0], 0.02, b[1]]]);
    [a, b].forEach(([x, z]) => grid.line([[x - 0.16, 0.02, z + 0.16], [x + 0.16, 0.02, z - 0.16]]));
  };
  for (let n = 1; n < 6; n++) dim([GX[n + 1], -6.7], [GX[n], -6.7]);
  dim([GX[6], 7.2], [GX[1], 7.2]);
  // section cuts AA', CC' and BB'
  [['A', -3.6], ['C', 2.3]].forEach(([, z]) => [-9.6, 11.0].forEach((x) => {
    grid.line([[x, 0.03, z], [x + 0.5, 0.03, z]]);
    grid.line([[x, 0.03, z], [x + 0.25, 0.03, z - 0.42], [x + 0.5, 0.03, z]]);
  }));
  // nine parked cars west of grid 6, as on the setting out plan
  for (let i = 0; i < 9; i++) {
    const z = -6.0 + i * 1.5;
    const o = (x, dz) => [-12.0 + x, 0.03, z + dz];
    grid.line([o(0, -0.4), o(0.2, -0.52), o(1.0, -0.52), o(1.25, -0.35), o(1.25, 0.35), o(1.0, 0.52), o(0.2, 0.52), o(0, 0.4)], { closed: true });
    grid.line([o(0.34, -0.42), o(0.86, -0.42), o(0.95, 0), o(0.86, 0.42), o(0.34, 0.42), o(0.28, 0)], { closed: true });
  }

  /* ---------- plinth and slabs ---------- */
  const slabBox = (part, x0, x1, z0, z1, y, h, tone = 1) =>
    part.box(x1 - x0, h, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2, { tone });

  const plinth = make('plinth', { width: 1.1, shadow: true });
  slabBox(plinth, GX[6] - 0.3, GX[1] + 0.3, GZ.A - 0.3, GZ.C + 0.3, 0, PL, 1);
  for (let i = 0; i < 2; i++) slabBox(plinth, GX[2] - 0.2, GX[1] + 0.2, GZ.C + 0.3 + i * 0.4, GZ.C + 0.7 + i * 0.4, 0, PL - 0.15 * (i + 1), 0);

  /* ---------- columns on the grid ---------- */
  const columns = make('columns', { width: 1.15, shadow: true });
  [3, 4, 5, 6].forEach((n) => ['A', 'B', 'C'].forEach((r) =>
    columns.box(0.34, (r === 'B' ? TE : RF) - PL, 0.34, GX[n], PL, GZ[r], { tone: 2 })));
  [1, 2].forEach((n) => ['A', 'B', 'C'].forEach((r) => {
    columns.box(0.34, FF - PL, 0.34, GX[n], PL, GZ[r], { tone: 2 });
    if (r !== 'B') columns.box(0.34, 1.05, 0.34, GX[n], FF, GZ[r], { tone: 2 });
  }));

  /* ---------- walls ---------- */
  const T = 0.18;
  // wall along x (constant z) or along z (constant x), with [from, to, sill, head] openings
  const wall = (part, axis, at, from, to, base, top, openings = [], tone = 0) => {
    const seg = (a, b, y0, y1) => {
      if (b - a < 0.02 || y1 - y0 < 0.02) return;
      if (axis === 'x') part.box(b - a, y1 - y0, T, (a + b) / 2, y0, at, { tone });
      else part.box(T, y1 - y0, b - a, at, y0, (a + b) / 2, { tone });
    };
    let c = from;
    openings.forEach(([a, b, sill, head]) => {
      seg(c, a, base, top);
      seg(a, b, base, sill);
      seg(a, b, head, top);
      c = b;
    });
    seg(c, to, base, top);
  };
  // glazing: frame and mullion grid drawn in ink
  const glaze = (part, axis, at, a, b, y0, y1, nx, ny) => {
    const pt = (u, y) => (axis === 'x' ? [u, y, at] : [at, y, u]);
    part.line([pt(a, y0), pt(b, y0), pt(b, y1), pt(a, y1)], { closed: true });
    for (let i = 1; i < nx; i++) part.line([pt(lerp(a, b, i / nx), y0), pt(lerp(a, b, i / nx), y1)]);
    for (let i = 1; i < ny; i++) part.line([pt(a, lerp(y0, y1, i / ny)), pt(b, lerp(y0, y1, i / ny))]);
  };
  const doorSwing = (part, x, z, r, a0, sweep) => {
    const pts = [[x, PL + 0.02, z]];
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (sweep * i) / 8;
      pts.push([x + Math.cos(a) * r, PL + 0.02, z + Math.sin(a) * r]);
    }
    part.line(pts, { closed: true });
  };

  const gf = make('gfwalls', { width: 1.0, shadow: true });
  const gTop = FF - 0.24;
  // south front: three square grid windows, a small window, then the entrance
  const squares = [6, 5, 4].map((n) => [GX[n] + 0.85, GX[n] + 2.75, 0.95, 2.85]);
  wall(gf, 'x', GZ.C, GX[6], GX[2], PL, gTop, [...squares, [GX[3] + 1.1, GX[3] + 2.6, 1.6, 2.6]]);
  squares.forEach(([a, b, s, h]) => {
    glaze(gf, 'x', GZ.C + 0.1, a, b, s, h, 4, 4);
    glaze(gf, 'x', GZ.C + 0.13, a - 0.07, b + 0.07, s - 0.07, h + 0.07, 1, 1);
  });
  glaze(gf, 'x', GZ.C + 0.1, GX[3] + 1.1, GX[3] + 2.6, 1.6, 2.6, 2, 1);
  // entrance, set back under its own canopy
  glaze(gf, 'x', GZ.C - 1.1, GX[2] + 0.5, GX[1] - 0.6, PL, 2.65, 4, 1);
  slabBox(gf, GX[2], GX[1] + 0.45, GZ.C - 0.6, GZ.C + 0.7, 2.75, 0.16, 2);
  // north: small awning windows, the storage shutter, the toilet block
  const awnings = [-4.2, -2.6, -0.6, 1.0].map((x) => [x, x + 0.85, 2.0, 2.65]);
  wall(gf, 'x', GZ.A, GX[6], GX[1], PL, gTop, [...awnings, [GX[3] + 0.5, GX[2] - 0.6, PL, 2.5]]);
  awnings.forEach(([a, b]) => {
    glaze(gf, 'x', GZ.A - 0.1, a, b, 2.0, 2.65, 2, 1);
    gf.line([[a, 2.65, GZ.A - 0.1], [a, 2.1, GZ.A - 0.45], [b, 2.1, GZ.A - 0.45], [b, 2.65, GZ.A - 0.1]]);
  });
  for (let i = 1; i < 10; i++) gf.line([[GX[3] + 0.5, PL + i * 0.2, GZ.A], [GX[2] - 0.6, PL + i * 0.2, GZ.A]]);
  wall(gf, 'z', GX[6], GZ.A, GZ.C, PL, gTop, [[-3.3, -2.2, 1.6, 2.7]]);
  wall(gf, 'z', GX[1], GZ.A, GZ.C - 1.1, PL, gTop, [[1.0, 2.6, PL, 2.6]]);
  // kitchen and dining divided along grid B
  wall(gf, 'x', GZ.B, GX[6], GX[2], PL, gTop, [[2.6, 4.2, PL, 2.6]]);
  [[2.6, 1], [4.2, -1]].forEach(([x, s]) => doorSwing(gf, x, GZ.B, 0.8, s > 0 ? 0 : Math.PI, s * Math.PI * 0.5));
  wall(gf, 'z', GX[5] - 1.5, GZ.B, 3.4, PL, gTop, [[0.3, 1.2, PL, 2.5]]); // stair enclosure
  wall(gf, 'z', GX[3], GZ.A, -2.2, PL, gTop); // storage
  wall(gf, 'z', GX[2], GZ.A, GZ.B, PL, gTop, [[-1.6, -0.7, PL, 2.5]]);
  wall(gf, 'x', -2.2, GX[3], GX[2], PL, gTop, [[2.7, 3.6, PL, 2.5]]);
  doorSwing(gf, 2.7, -2.2, 0.9, 0, Math.PI / 2);
  // four toilet cubicles, grid 2 to 1
  wall(gf, 'x', -3.3, GX[2], GX[1], PL, 2.5, [0, 1, 2, 3].map((i) => [GX[2] + 0.12 + i * 0.89, GX[2] + 0.72 + i * 0.89, PL, 2.3]));
  for (let i = 1; i < 4; i++) wall(gf, 'z', GX[2] + i * 0.89, GZ.A, -3.3, PL, 2.5);
  for (let i = 0; i < 4; i++) {
    const x = GX[2] + 0.44 + i * 0.89;
    gf.cyl(0.17, 0.13, 0.36, 8, x, PL, GZ.A + 0.55, { tone: 7 });
    gf.box(0.42, 0.5, 0.14, x, PL, GZ.A + 0.22, { tone: 7 });
    doorSwing(gf, GX[2] + 0.12 + i * 0.89, -3.3, 0.6, 0, Math.PI / 2.6);
  }
  // kitchen counter, sink and hob under the back windows
  slabBox(gf, -4.4, 1.9, GZ.A + 0.12, GZ.A + 0.8, PL, 0.85, 1);
  gf.circle(0.2, -3.6, PL + 0.87, GZ.A + 0.46, { axis: 'y' });
  [0.1, 0.6].forEach((x) => gf.circle(0.16, x, PL + 0.87, GZ.A + 0.46, { axis: 'y' }));
  // waiting room and takeaway counter
  wall(gf, 'z', GX[2] - 0.9, 2.0, GZ.C, PL, 2.5, [[2.3, 3.3, PL, 2.3]], 7);
  wall(gf, 'x', 2.0, GX[2] - 0.9, GX[2] + 0.5, PL, 2.5, [], 7);
  slabBox(gf, 2.6, 4.4, GZ.C - 1.0, GZ.C - 0.6, PL, 0.9, 5);
  // dining tables
  [[-4.6, 1.4], [-2.2, 1.4], [0.2, 1.4], [-4.6, 3.6], [-2.2, 3.6], [0.2, 3.6]].forEach(([x, z]) => {
    gf.cyl(0.42, 0.42, 0.06, 10, x, PL + 0.62, z, { tone: 5 });
    gf.line([[x, PL, z], [x, PL + 0.62, z]]);
  });

  const slab1 = make('slab1', { width: 1.1, shadow: true });
  slabBox(slab1, GX[6] - 0.15, GX[1] + 0.15, GZ.A - 0.15, GZ.C + 0.15, gTop, FF - gTop, 2);

  const ff = make('ffwalls', { width: 1.0, shadow: true });
  const uTop = TE - 0.24;
  // curtain wall to the south, window band to the east at grid 3
  wall(ff, 'x', GZ.C, GX[6], GX[3], FF, uTop, [6, 5, 4].map((n) => [GX[n] + 0.22, GX[n] + 3.33, FF + 0.75, uTop - 0.35]));
  [6, 5, 4].forEach((n) => glaze(ff, 'x', GZ.C + 0.08, GX[n] + 0.22, GX[n] + 3.33, FF + 0.75, uTop - 0.35, 6, 2));
  wall(ff, 'z', GX[3], GZ.A, GZ.C, FF, uTop, [[-3.9, -2.3, FF, FF + 2.1], [-1.4, 4.4, FF + 0.8, uTop - 0.35]]);
  glaze(ff, 'z', GX[3] + 0.08, -1.4, 4.4, FF + 0.8, uTop - 0.35, 8, 2);
  glaze(ff, 'z', GX[3] + 0.08, -3.9, -2.3, FF, FF + 2.1, 2, 1);
  wall(ff, 'x', GZ.A, GX[6], GX[3], FF, uTop, [[-4.2, -2.4, FF + 1.0, uTop - 0.4], [-0.6, 1.4, FF + 1.0, uTop - 0.4]]);
  glaze(ff, 'x', GZ.A - 0.08, -4.2, -2.4, FF + 1.0, uTop - 0.4, 3, 1);
  glaze(ff, 'x', GZ.A - 0.08, -0.6, 1.4, FF + 1.0, uTop - 0.4, 3, 1);
  wall(ff, 'z', GX[6], GZ.A, GZ.C, FF, uTop, [[-3.3, -2.2, FF + 1.1, FF + 2.2]]);
  // toilet and stair at the grid 6 end
  wall(ff, 'x', -2.2, GX[6], GX[5] - 1.3, FF, uTop, [[-7.4, -6.6, FF, FF + 2.1]]);
  wall(ff, 'z', GX[5] - 1.3, -2.2, GZ.B, FF, uTop);
  wall(ff, 'x', GZ.B, GX[6], GX[5] - 1.3, FF, uTop);
  ff.cyl(0.17, 0.13, 0.36, 8, -7.7, FF, -1.0, { tone: 7 });

  // railings: top rail, mid rail and posts
  const railing = (part, a, b, y, h = 0.85, step = 0.42) => {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    const pt = (t, yy) => [lerp(a[0], b[0], t), yy, lerp(a[1], b[1], t)];
    part.line([pt(0, y + h), pt(1, y + h)]);
    part.line([pt(0, y + h - 0.1), pt(1, y + h - 0.1)]);
    for (let i = 0; i <= n; i++) part.line([pt(i / n, y), pt(i / n, y + h)]);
  };
  // lower terrace over grid 3 to 1
  railing(ff, [GX[3], GZ.C], [GX[1], GZ.C], FF);
  railing(ff, [GX[1], GZ.C], [GX[1], GZ.A], FF);
  railing(ff, [GX[1], GZ.A], [GX[3], GZ.A], FF);

  const slab2 = make('slab2', { width: 1.1, shadow: true });
  slabBox(slab2, GX[6] - 0.15, GX[3] + 0.15, GZ.A - 0.15, GZ.C + 0.15, uTop, TE - uTop, 2);
  railing(slab2, [GX[6], GZ.C], [GX[3], GZ.C], TE);
  railing(slab2, [GX[3], GZ.C], [GX[3], GZ.A], TE, 0.85, 0.3);
  railing(slab2, [GX[3], GZ.A], [GX[6], GZ.A], TE);

  /* ---------- upper roof, stair head, canopy with panels ---------- */
  const roof = make('roof', { width: 1.05, shadow: true });
  ['A', 'C'].forEach((r) => roof.beam([GX[6] - 0.2, RF, GZ[r]], [GX[3] + 0.2, RF, GZ[r]], 0.22, 0.24, { tone: 2 }));
  [3, 4, 5, 6].forEach((n) => roof.beam([GX[n], RF, GZ.A], [GX[n], RF, GZ.C], 0.2, 0.2, { tone: 2 }));
  // the battened screen seen on the east elevation and section BB
  for (let x = GX[6] + 0.5; x < GX[3]; x += 0.5) roof.line([[x, RF + 0.14, GZ.A], [x, RF + 0.14, GZ.C]]);
  for (let z = GZ.A + 0.45; z < GZ.C; z += 0.45) roof.line([[GX[6], TE + 0.9, z], [GX[6], RF, z]]);
  roof.beam([GX[6], TE + 0.9, GZ.A], [GX[6], TE + 0.9, GZ.C], 0.12, 0.12);
  // stair head room on the terrace
  wall(roof, 'x', GZ.B, GX[6], GX[5], TE, RF - 0.12, [[-6.4, -5.4, TE, TE + 1.9]]);
  wall(roof, 'z', GX[5], GZ.B, 4.1, TE, RF - 0.12);
  wall(roof, 'x', 4.1, GX[6], GX[5], TE, RF - 0.12, [[-7.5, -6.1, TE + 0.9, TE + 1.8]]);
  slabBox(roof, GX[6] - 0.1, GX[5] + 0.15, GZ.B - 0.15, 4.25, RF - 0.12, 0.2, 1);
  // tapering steel canopy from grid 3 out over the lower terrace
  const tip = GX[2] + 2.1;
  [GZ.A, -2.6, GZ.B, 2.4, GZ.C].forEach((z) => {
    roof.beam([GX[3], TE + 0.14, z], [tip, TE + 0.02, z], 0.08, 0.08, { tone: 2 });
    roof.line([[GX[3], TE - 0.45, z], [tip, TE, z]]);
    for (let i = 1; i < 5; i++) {
      const t = i / 5;
      roof.line([[lerp(GX[3], tip, t), lerp(TE - 0.45, TE, t), z], [lerp(GX[3], tip, t - 0.1), lerp(TE + 0.14, TE + 0.02, t - 0.1), z]]);
    }
  });
  [[-4.7, -0.55], [0.1, 4.7]].forEach(([z0, z1]) => {
    const x0 = GX[3] + 0.35, x1 = tip - 0.5;
    roof.beam([x0, TE + 0.2, (z0 + z1) / 2], [x1, TE + 0.1, (z0 + z1) / 2], z1 - z0, 0.06, { tone: 6 });
    for (let i = 1; i < 5; i++) {
      const z = lerp(z0, z1, i / 5);
      roof.line([[x0, TE + 0.25, z], [x1, TE + 0.15, z]]);
    }
    const xm = (x0 + x1) / 2;
    roof.line([[xm, TE + 0.21, z0], [xm, TE + 0.21, z1]]);
  });

  /* ---------- the house stair, dog leg in bay 6 to 5 ---------- */
  const stair = make('stair', { width: 0.9, shadow: false });
  [[PL, FF], [FF, TE]].forEach(([y0, y1]) => {
    const n = 9, mid = (y0 + y1) / 2, rise = (mid - y0) / n, run = 0.3;
    for (let i = 0; i < n; i++) {
      stair.box(1.45, rise, run, GX[6] + 0.95, y0 + i * rise, 3.3 - i * run, { tone: 1 });
      stair.box(1.45, rise, run, GX[6] + 2.55, mid + i * rise, 0.9 + i * run, { tone: 1 });
    }
    slabBox(stair, GX[6] + 0.2, GX[6] + 3.3, GZ.B + 0.2, 0.75, mid - 0.16, 0.16, 1);
    stair.beam([GX[6] + 1.72, y0 + 0.9, 3.4], [GX[6] + 1.72, mid + 0.9, 0.75], 0.07, 0.07, { tone: 2 });
    stair.beam([GX[6] + 1.8, mid + 0.9, 0.75], [GX[6] + 1.8, y1 + 0.9, 3.4], 0.07, 0.07, { tone: 2 });
  });

  /* ---------- staircase detail, pulled out large (m30) ---------- */
  const { n, going, rise, x0, z: dz, w, waist, rail } = D;
  const run = n * going;
  const slope = rise / going;
  const stepLine = () => {
    const pts = [[x0, 0]];
    for (let i = 0; i < n; i++) pts.push([x0 + i * going, (i + 1) * rise], [x0 + (i + 1) * going, (i + 1) * rise]);
    return pts;
  };
  // Stepped layer: the step profile pushed up and left by the thickness of the layers below it.
  const profileAt = (off) => stepLine().map(([x, y], i) => {
    if (i === 0) return [x - off, y];
    return [x - off + (i === 2 * n ? off : 0), y + off];
  });
  const prism = (part, outline, depth, zc, tone, opts = {}) => {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    part.geo(g, new THREE.Matrix4().makeTranslation(0, 0, zc - depth / 2), { tone, ...opts });
  };
  const ribbon = (part, from, to, tone) =>
    prism(part, [...profileAt(from), ...profileAt(to).reverse()], w, dz, tone);

  const dstair = make('dstair', { width: 1.35, shadow: true });
  prism(dstair, [...stepLine(), [x0 + run, n * rise - waist], [x0 + waist / slope, 0]], w, dz, 1);
  // break lines at either end, as drawn on the sheet
  dstair.line([[x0 - 0.9, -0.0, dz + w / 2], [x0 + run + 0.9, n * rise - waist + 0.9 * slope - 0.3, dz + w / 2]]);

  const mortar = make('mortar', { width: 1.2, shadow: false });
  ribbon(mortar, 0.01, 0.12, 2);
  const marble = make('marble', { width: 1.3, shadow: false });
  ribbon(marble, 0.13, 0.32, 4);
  for (let i = 0; i < n; i++) {
    // veins in the green marble
    const x = x0 + i * going, y = (i + 1) * rise + 0.33;
    marble.line([[x + 0.1, y, dz - 0.7], [x + 0.45, y, dz - 0.2], [x + 0.6, y, dz + 0.35], [x + 1.0, y, dz + 0.9]]);
  }
  const anti = make('antiskid', { width: 1.2, shadow: false });
  for (let i = 0; i < n; i++) {
    const x = x0 + i * going - 0.32, y = (i + 1) * rise + 0.34;
    anti.box(0.42, 0.07, w, x + 0.3, y, dz, { tone: 3 });
    [0.2, 0.3, 0.4].forEach((o) => anti.line([[x + o, y + 0.08, dz - w / 2], [x + o, y + 0.08, dz + w / 2]]));
  }

  const balustrade = make('balustrade', { width: 1.25, shadow: false });
  {
    const zb = dz - w / 2 + 0.22;
    // height h above the pitch line at distance s along the run
    const pt = (s, h) => [x0 + s, rise + s * slope + h, zb];
    for (let i = 0; i < n; i++) {
      const s = i * going + 0.72;
      const tread = (i + 1) * rise;
      // hollow section post, socketed into the step with filler
      balustrade.box(0.15, pt(s, rail)[1] - tread + 0.4, 0.15, x0 + s, tread - 0.4, zb, { tone: 0 });
      balustrade.box(0.32, 0.1, 0.32, x0 + s, tread + 0.32, zb, { tone: 5 });
    }
    const S0 = 0.2, S1 = run - 0.2, H0 = 0.95, H1 = rail - 0.35;
    balustrade.beam(pt(S0 - 0.2, rail), pt(S1 + 0.2, rail), 0.42, 0.17, { tone: 2 });
    balustrade.beam(pt(S0, H1), pt(S1, H1), 0.06, 0.09);
    balustrade.beam(pt(S0, H0), pt(S1, H0), 0.06, 0.09);
    // crossed 20 x 6 flats between the two rails
    const lean = 1.55, pitch = 1.55;
    const brace = (sa, ha, sb, hb) => {
      let a = [sa, ha], b = [sb, hb];
      if (a[0] > b[0]) [a, b] = [b, a];
      const cut = (s) => [s, lerp(a[1], b[1], (s - a[0]) / (b[0] - a[0]))];
      if (b[0] <= S0 || a[0] >= S1) return;
      const from = a[0] < S0 ? cut(S0) : a;
      const to = b[0] > S1 ? cut(S1) : b;
      balustrade.beam(pt(...from), pt(...to), 0.05, 0.08);
    };
    for (let s = S0 - lean; s < S1; s += pitch) {
      brace(s, H0, s + lean, H1);
      brace(s + lean, H0, s, H1);
    }
    // the detail callout ring round one step
    balustrade.circle(1.25, x0 + 4 * going + 0.55, 5 * rise + 0.15, dz + w / 2 + 0.05, { axis: 'z' });
  }

  /* ---------- services (m31) ---------- */
  const run3 = (part, pts, tone, t = 0.09) => {
    for (let i = 0; i < pts.length - 1; i++) part.beam(pts[i], pts[i + 1], t, t, { tone });
  };
  const elec = make('electrical', { width: 1.2, shadow: false });
  {
    const DB = [GX[2] + 0.2, 1.9, 2.1];
    const c1 = gTop - 0.1, c2 = uTop - 0.1;
    elec.box(0.5, 0.7, 0.18, DB[0], DB[1] - 0.35, DB[2], { tone: 5 });
    run3(elec, [DB, [DB[0], c1, DB[2]], [DB[0], c2, DB[2]], [GX[3] - 0.4, c2, DB[2]]], 5, 0.12);
    const lamp = (x, y, z) => {
      elec.cyl(0.2, 0.26, 0.12, 8, x, y - 0.12, z, { tone: 5 });
      elec.circle(0.4, x, y - 0.13, z, { axis: 'y' });
    };
    // dining: two ranks of down lights looped back to the board
    [1.2, 3.6].forEach((z) => {
      const xs = [-5.0, -2.6, -0.2, 2.2];
      run3(elec, [[DB[0], c1, DB[2]], [2.2, c1, z], [-5.0, c1, z]], 5);
      xs.forEach((x) => lamp(x, c1, z));
    });
    // kitchen: fan of runs from one point, as drawn
    const hub = [-1.3, c1, -2.4];
    run3(elec, [[DB[0], c1, DB[2]], [2.4, c1, -1.2], hub], 5);
    [[-6.8, -4.1], [-4.0, -1.4], [-3.6, -4.1], [0.4, -4.1], [1.4, -1.4], [4.0, -3.6], [7.6, -4.1], [7.6, 1.2]].forEach(([x, z]) => {
      elec.beam(hub, [x, c1, z], 0.06, 0.06, { tone: 5 });
      lamp(x, c1, z);
    });
    // first floor loop
    run3(elec, [[GX[3] - 0.4, c2, 2.1], [GX[3] - 0.4, c2, -3.4], [-5.2, c2, -3.4], [-5.2, c2, 3.4], [GX[3] - 0.4, c2, 3.4], [GX[3] - 0.4, c2, 2.1]], 5);
    [[-5.2, -3.4], [-5.2, 0], [-5.2, 3.4], [-1.6, -3.4], [-1.6, 3.4], [1.85, -3.4], [1.85, 3.4]].forEach(([x, z]) => lamp(x, c2, z));
    // switch drops
    [[-5.9, 3.6, 0], [2.4, -0.1, 0], [-5.2, -3.4, 1]].forEach(([x, z, f]) => {
      const top = f ? c2 : c1, y = f ? FF + 1.3 : PL + 1.3;
      run3(elec, [[x, top, z], [x, y, z]], 5, 0.05);
      elec.box(0.24, 0.3, 0.1, x, y - 0.3, z, { tone: 5 });
    });
  }
  const plumb = make('plumbing', { width: 1.2, shadow: false });
  {
    // overhead tank on the stair head, cold water down to toilets and kitchen
    plumb.cyl(0.8, 0.8, 1.15, 14, -6.7, RF + 0.3, 1.9, { tone: 6 });
    plumb.circle(0.82, -6.7, RF + 0.9, 1.9, { axis: 'y' });
    [-0.5, 0.5].forEach((o) => plumb.box(0.12, 0.25, 1.4, -6.7 + o, RF + 0.08, 1.9, { tone: 2 }));
    run3(plumb, [[-6.7, RF + 0.35, 1.0], [-6.7, TE + 0.35, -1.0], [-8.1, TE + 0.35, -1.0], [-8.1, 1.0, -1.0]], 6, 0.13);
    run3(plumb, [[-8.1, FF + 0.7, -1.0], [-7.6, FF + 0.7, -1.0]], 6);
    run3(plumb, [[-6.7, TE + 0.35, -1.0], [-6.7, TE + 0.35, -4.75], [8.9, TE + 0.35, -4.75], [8.9, 1.5, -4.75]], 6, 0.11);
    for (let i = 0; i < 4; i++) {
      const x = GX[2] + 0.44 + i * 0.89;
      run3(plumb, [[x, 1.5, -4.75], [x, 1.0, -4.55]], 6, 0.07);
      // soil pipe from each pan to the drain
      run3(plumb, [[x, 0.7, -4.4], [x, 0.14, -4.4], [x, 0.14, -5.7]], 3, 0.17);
    }
    run3(plumb, [[-3.6, TE + 0.35, -4.75], [-3.6, 1.6, -4.75]], 6);
    // soil and waste drains to the inspection chamber
    run3(plumb, [[-8.1, FF + 0.1, -1.0], [-8.1, 0.14, -1.0], [-8.1, 0.14, -5.7], [10.4, 0.14, -5.7], [10.4, 0.14, 6.2]], 3, 0.2);
    run3(plumb, [[-3.6, 1.1, -4.55], [-3.6, 0.14, -5.0], [-3.6, 0.14, -5.7]], 3, 0.13);
    // vent stack up past the terrace
    run3(plumb, [[GX[2] + 0.1, 0.14, -5.7], [GX[2] + 0.1, TE + 1.2, -5.7]], 3, 0.14);
    [[-8.1, -5.7], [GX[2] + 0.1, -5.7], [10.4, -5.7], [10.4, 6.2]].forEach(([x, z]) => plumb.box(0.7, 0.28, 0.7, x, 0, z, { tone: 3 }));
  }

  Object.values(parts).forEach((part) => {
    part.build();
    group.add(part.group);
  });

  /* ---------- motion ---------- */
  const HOUSE = ['plinth', 'columns', 'gfwalls', 'stair', 'slab1', 'ffwalls', 'slab2', 'roof'];
  const DETAIL = ['dstair', 'mortar', 'marble', 'antiskid', 'balustrade'];
  const LAYERS = { mortar: 0.75, marble: 1.6, antiskid: 2.5 };

  function update({ p = 0, enter = 1 }) {
    const g = smooth(0, 0.3, enter);
    parts.grid.draw = g;
    parts.grid.fill = g;

    // how much the detail holds the stage, and how much the services do
    const detail = smooth(0.14, 0.4, p) * (1 - smooth(0.62, 0.78, p));
    const services = smooth(0.68, 0.9, p);

    HOUSE.forEach((name, i) => {
      const part = parts[name];
      const a = 0.14 + i * 0.075;
      const up = smooth(a, a + 0.3, enter);
      part.group.scale.y = Math.max(0.02, up);
      part.group.visible = enter > a - 0.02;
      part.draw = smooth(a - 0.02, a + 0.22, enter);
      let fill = smooth(a + 0.1, a + 0.34, enter);
      fill *= 1 - detail * 0.92;
      // the upper floors open up so the runs inside can be read
      fill *= 1 - services * (name === 'plinth' ? 0.55 : 1);
      part.fill = fill;
      part.ghost = Math.max(detail * 0.72, services * (name === 'plinth' || name === 'columns' ? 0.15 : 0.38));
    });
    parts.grid.ghost = detail * 0.7;

    const draw = smooth(0.16, 0.36, p);
    const explode = smooth(0.3, 0.48, p) * (1 - smooth(0.64, 0.74, p));
    const shown = detail > 0.002;
    DETAIL.forEach((name) => {
      const part = parts[name];
      part.group.visible = shown;
      part.draw = draw * (1 - smooth(0.68, 0.78, p));
      part.fill = smooth(0.24, 0.42, p) * (1 - smooth(0.62, 0.72, p));
    });
    Object.entries(LAYERS).forEach(([name, lift]) => {
      parts[name].group.position.set(0, explode * lift, explode * lift * 0.45);
    });
    const callout = smooth(0.4, 0.5, p) * (1 - smooth(0.6, 0.7, p));
    parts.antiskid.tint = callout * 0.35;

    const sDraw = smooth(0.7, 0.93, p);
    ['electrical', 'plumbing'].forEach((name) => {
      parts[name].group.visible = sDraw > 0.002;
      parts[name].draw = sDraw;
      parts[name].fill = smooth(0.78, 0.96, p);
    });
  }
  update({ p: 0, enter: 1 });

  const railAt = (s) => [x0 + s, rise + s * slope + rail + 0.1, dz - w / 2 + 0.22];
  const layerAt = (i, off) => [x0 + i * going + 0.45, (i + 1) * rise + off, dz + w / 2];
  return {
    group,
    cams: [
      { p: 0, pos: [19, 24, 32], look: [-0.4, 2.6, 0], fov: 33 },
      { p: 0.5, pos: [-3.5, 10.5, 39], look: [0.1, 5.0, dz], fov: 27 },
      { p: 1, pos: [-19, 23, 30], look: [0, 3.6, 0], fov: 33 },
    ],
    labels: [
      { text: 'Balustrade', part: 'balustrade', at: railAt(5.6), show: [0.36, 0.66], side: 'left' },
      { text: 'Anti skid finish', part: 'antiskid', at: layerAt(5, 0.4), show: [0.42, 0.66], side: 'right' },
      { text: '20mm thick marble', part: 'marble', at: layerAt(3, 0.3), show: [0.42, 0.66], side: 'right' },
      { text: 'Cement mortar', part: 'mortar', at: layerAt(1, 0.08), show: [0.42, 0.66], side: 'left' },
      { text: 'Electrical', part: 'electrical', at: [-5.0, FF - 0.35, 3.6], show: [0.86, 1], side: 'left' },
      { text: 'Plumbing', part: 'plumbing', at: [8.9, TE + 0.35, -4.75], show: [0.86, 1], side: 'right' },
    ],
    update,
  };
}
