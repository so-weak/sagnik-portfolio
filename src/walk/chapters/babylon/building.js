// The Babylon / the eating house of the working drawings (m04-m06, m29-m31).
// One description, two tellings: babylon.js builds it in brick, technical.js draws it.
// Building space: x east, z south (front), metres. Grid 6..1 west to east, A (back) to C (front).

export const GX = { 6: -8.4, 5: -4.85, 4: -1.3, 3: 2.25, 2: 5.8, 1: 9.35 };
export const GZ = { A: -5.0, B: -0.25, C: 5.0 };
export const PL = 0.45, FF = 3.35, TE = 6.2, RF = 8.6;
export const T = 0.3;

const sq = [6, 5, 4].map((n) => [GX[n] + 0.85, GX[n] + 2.75, 0.95, 2.75]);
const up = [6, 5, 4].map((n) => [GX[n] + 0.35, GX[n] + 3.2, FF + 0.62, TE - 0.62]);

// wall: axis 'x' runs along x at z=at; axis 'z' runs along z at x=at
const W = (stage, axis, at, from, to, base, top, openings = [], mat = 'brick', t = T) =>
  ({ stage, axis, at, from, to, base, top, openings, mat, t });

export const WALLS = [
  // ground floor
  W('g', 'x', GZ.C, GX[6], GX[3], PL, FF - 0.24, sq),
  W('g', 'x', GZ.C, GX[3], GX[2], PL, FF - 0.24, [[GX[3] + 1.05, GX[3] + 2.55, 1.35, 2.45]], 'herring'),
  W('g', 'x', GZ.A, GX[6], GX[1], PL, FF - 0.24, [[-4.2, -3.35, 2.0, 2.65], [-2.6, -1.75, 2.0, 2.65], [-0.6, 0.25, 2.0, 2.65], [1.0, 1.85, 2.0, 2.65], [2.75, 5.2, PL, 2.5]]),
  W('g', 'z', GX[6], GZ.A, GZ.C, PL, FF - 0.24, [[-3.3, -2.2, 1.5, 2.6]]),
  W('g', 'z', GX[1], GZ.A, GZ.C, PL, FF - 0.24, [[1.7, 4.3, PL, 2.75]]),
  W('g', 'x', GZ.B, GX[6], GX[2], PL, FF - 0.24, [[2.6, 4.2, PL, 2.6]], 'plaster', 0.18),
  W('g', 'z', GX[3], GZ.A, -2.2, PL, FF - 0.24, [], 'plaster', 0.18),
  W('g', 'z', GX[2], GZ.A, GZ.B, PL, FF - 0.24, [[-1.6, -0.7, PL, 2.5]], 'plaster', 0.18),
  W('g', 'x', -2.2, GX[3], GX[2], PL, FF - 0.24, [[2.7, 3.6, PL, 2.5]], 'plaster', 0.18),
  W('g', 'z', -6.35, GZ.B, 3.4, PL, FF - 0.24, [[0.3, 1.2, PL, 2.5]], 'plaster', 0.18),
  // first floor
  W('f', 'x', GZ.C, GX[6], GX[3], FF, TE - 0.24, up),
  W('f', 'x', GZ.A, GX[6], GX[3], FF, TE - 0.24, [[-7.4, -5.6, FF + 1, TE - 0.65], [-4.2, -2.4, FF + 1, TE - 0.65], [-0.6, 1.4, FF + 1, TE - 0.65]]),
  W('f', 'z', GX[6], GZ.A, GZ.C, FF, TE - 0.24, [[-3.3, -2.2, FF + 1.1, FF + 2.2]]),
  W('f', 'z', GX[3], GZ.A, GZ.C, FF, TE - 0.24, [[-3.9, -2.3, FF, FF + 2.15], [-1.4, 4.4, FF + 0.6, TE - 0.6]]),
  // stair head on the terrace
  W('r', 'x', GZ.B, GX[6], GX[5], TE, RF - 0.1, [[-6.4, -5.4, TE, TE + 1.9]]),
  W('r', 'z', GX[5], GZ.B, 4.1, TE, RF - 0.1),
  W('r', 'x', 4.1, GX[6], GX[5], TE, RF - 0.1, [[-7.5, -6.1, TE + 0.9, TE + 1.8]]),
  W('r', 'z', GX[6], GZ.B, 4.1, TE, RF - 0.1),
];

// steel windows: plane, extent, mullion counts
export const WINDOWS = [
  ...sq.map(([a, b, y0, y1]) => ({ stage: 'g', axis: 'x', at: GZ.C, a, b, y0, y1, nx: 5, ny: 5, arch: true })),
  { stage: 'g', axis: 'x', at: GZ.C, a: GX[3] + 1.05, b: GX[3] + 2.55, y0: 1.35, y1: 2.45, nx: 3, ny: 2 },
  ...[-4.2, -2.6, -0.6, 1.0].map((x) => ({ stage: 'g', axis: 'x', at: GZ.A, a: x, b: x + 0.85, y0: 2.0, y1: 2.65, nx: 2, ny: 1 })),
  { stage: 'g', axis: 'z', at: GX[6], a: -3.3, b: -2.2, y0: 1.5, y1: 2.6, nx: 2, ny: 2 },
  ...up.map(([a, b, y0, y1]) => ({ stage: 'f', axis: 'x', at: GZ.C, a, b, y0, y1, nx: 6, ny: 2 })),
  ...[[-7.4, -5.6], [-4.2, -2.4], [-0.6, 1.4]].map(([a, b]) => ({ stage: 'f', axis: 'x', at: GZ.A, a, b, y0: FF + 1, y1: TE - 0.65, nx: 3, ny: 2 })),
  { stage: 'f', axis: 'z', at: GX[3], a: -1.4, b: 4.4, y0: FF + 0.6, y1: TE - 0.6, nx: 8, ny: 2 },
  { stage: 'f', axis: 'z', at: GX[3], a: -3.9, b: -2.3, y0: FF, y1: FF + 2.15, nx: 2, ny: 1 },
  { stage: 'r', axis: 'x', at: 4.1, a: -7.5, b: -6.1, y0: TE + 0.9, y1: TE + 1.8, nx: 2, ny: 1 },
];

// brick piers on the grid: [x, z, y0, y1, stage]
export const PIERS = [];
for (const n of [6, 5, 4, 3]) {
  PIERS.push({ x: GX[n], z: GZ.C, y0: 0, y1: RF + 0.25, stage: 'p', s: 0.56 });
  PIERS.push({ x: GX[n], z: GZ.A, y0: 0, y1: RF + 0.25, stage: 'p', s: 0.56 });
  PIERS.push({ x: GX[n], z: GZ.B, y0: PL, y1: TE - 0.2, stage: 'p', s: 0.34 });
}
for (const n of [2, 1]) for (const r of ['A', 'C']) PIERS.push({ x: GX[n], z: GZ[r], y0: 0, y1: FF + 1.15, stage: 'p', s: 0.5 });

// slabs [x0,x1,z0,z1,y,h]; the lower terrace slab is split round the stair well
export const WELL = { x0: 3.5, x1: 8.85, z0: 2.2, z1: 3.9 };
export const SLABS = [
  { stage: 'base', x0: GX[6] - 0.3, x1: GX[1] + 0.3, z0: GZ.A - 0.3, z1: GZ.C + 0.3, y: 0.0, h: PL, mat: 'concrete' },
  { stage: 's1', x0: GX[6] - 0.2, x1: GX[3], z0: GZ.A - 0.2, z1: GZ.C + 0.35, y: FF - 0.24, h: 0.24 },
  { stage: 's1', x0: GX[3], x1: WELL.x0, z0: GZ.A - 0.2, z1: GZ.C + 0.35, y: FF - 0.24, h: 0.24 },
  { stage: 's1', x0: WELL.x0, x1: WELL.x1, z0: GZ.A - 0.2, z1: WELL.z0, y: FF - 0.24, h: 0.24 },
  { stage: 's1', x0: WELL.x0, x1: WELL.x1, z0: WELL.z1, z1: GZ.C + 0.35, y: FF - 0.24, h: 0.24 },
  { stage: 's1', x0: WELL.x1, x1: GX[1] + 0.3, z0: GZ.A - 0.2, z1: GZ.C + 0.35, y: FF - 0.24, h: 0.24 },
  { stage: 's2', x0: GX[6] - 0.2, x1: GX[3] + 0.2, z0: GZ.A - 0.2, z1: GZ.C + 0.35, y: TE - 0.24, h: 0.24 },
  { stage: 'r', x0: GX[6] - 0.1, x1: GX[5] + 0.15, z0: GZ.B - 0.15, z1: 4.25, y: RF - 0.1, h: 0.18 },
];

// railings {a:[x,z], b:[x,z], y}
const R = (stage, a, b, y) => ({ stage, a, b, y, h: 1.02 });
export const RAILS = [];
for (const n of [6, 5, 4]) {
  RAILS.push(R('s1', [GX[n] + 0.3, GZ.C + 0.22], [GX[n] + 3.25, GZ.C + 0.22], FF));
  RAILS.push(R('s2', [GX[n] + 0.3, GZ.C + 0.22], [GX[n] + 3.25, GZ.C + 0.22], TE));
  RAILS.push(R('s2', [GX[n] + 0.3, GZ.A], [GX[n] + 3.25, GZ.A], TE));
}
RAILS.push(R('s2', [GX[3] + 0.1, GZ.C], [GX[3] + 0.1, GZ.A], TE));
RAILS.push(R('s1', [GX[3] + 0.3, GZ.C + 0.2], [GX[2] - 0.25, GZ.C + 0.2], FF));
RAILS.push(R('s1', [GX[2] + 0.25, GZ.C + 0.2], [GX[1] - 0.25, GZ.C + 0.2], FF));
RAILS.push(R('s1', [GX[1] + 0.12, GZ.C - 0.3], [GX[1] + 0.12, GZ.A + 0.3], FF));
RAILS.push(R('s1', [GX[1] - 0.25, GZ.A], [GX[2] + 0.25, GZ.A], FF));
RAILS.push(R('s1', [GX[2] - 0.25, GZ.A], [GX[3] + 0.3, GZ.A], FF));

// glass awning beams from grid 3 out over the lower terrace
export const AWNING = { x0: GX[3], x1: GX[2] + 2.1, y0: TE + 0.12, y1: TE - 0.02, zs: [GZ.A + 0.1, -2.6, GZ.B, 2.4, GZ.C - 0.1] };

// louvre screen on the east face of the upper block
export const LOUVRE = { x: GX[3] + 0.14, z0: GZ.A + 0.45, z1: GZ.C - 0.45, y0: TE + 0.35, y1: RF + 0.45, step: 0.46 };

// door swings on the ground floor: [x, z, r, a0, sweep]
export const DOORS = [
  [2.6, GZ.B, 0.8, 0, Math.PI / 2], [4.2, GZ.B, 0.8, Math.PI, -Math.PI / 2],
  [2.7, -2.2, 0.9, 0, Math.PI / 2], [GX[1], 1.7, 1.3, Math.PI / 2, Math.PI / 2], [GX[1], 4.3, 1.3, -Math.PI / 2, -Math.PI / 2],
  [-6.35, 0.3, 0.9, Math.PI / 2, -Math.PI / 2],
];

// solid runs of a wall round its openings: calls fn(a, b, y0, y1)
export function wallRuns(w, fn) {
  const seg = (a, b, y0, y1) => { if (b - a > 0.02 && y1 - y0 > 0.02) fn(a, b, y0, y1); };
  let c = w.from;
  for (const [a, b, sill, head] of [...w.openings].sort((p, q) => p[0] - q[0])) {
    seg(c, a, w.base, w.top);
    seg(a, b, w.base, sill);
    seg(a, b, head, w.top);
    c = b;
  }
  seg(c, w.to, w.base, w.top);
}

// the ground plan of m05 as polylines [[x, z], ...]
export function groundPlan() {
  const lines = [];
  const rect = (x0, z0, x1, z1) => lines.push([[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]]);
  for (const w of WALLS.filter((v) => v.stage === 'g')) {
    wallRuns(w, (a, b, y0) => {
      if (y0 > w.base + 0.01) return;
      if (w.axis === 'x') rect(a, w.at - w.t / 2, b, w.at + w.t / 2);
      else rect(w.at - w.t / 2, a, w.at + w.t / 2, b);
    });
  }
  for (const p of PIERS) { const h = p.s / 2 + 0.04; rect(p.x - h, p.z - h, p.x + h, p.z + h); }
  for (const [x, z, r, a0, sweep] of DOORS) {
    const pts = [[x, z]];
    for (let i = 0; i <= 10; i++) pts.push([x + Math.cos(a0 + (sweep * i) / 10) * r, z + Math.sin(a0 + (sweep * i) / 10) * r]);
    pts.push([x, z]);
    lines.push(pts);
  }
  // stair flights
  for (let i = 0; i < 12; i++) lines.push([[GX[6] + 0.25, 3.3 - i * 0.27], [GX[6] + 1.9, 3.3 - i * 0.27]]);
  // tables of the dining floor
  for (const x of [-4.6, -2.2, 0.2]) for (const z of [1.3, 3.4]) {
    const pts = [];
    for (let i = 0; i <= 14; i++) pts.push([x + Math.cos(i / 14 * Math.PI * 2) * 0.45, z + Math.sin(i / 14 * Math.PI * 2) * 0.45]);
    lines.push(pts);
  }
  return lines;
}

// the view both chapters share at the cut: three-quarter from the south east, at rest (building space)
export const POSE = { pos: [15.2, 5.6, 14.4], look: [1.0, 3.9, 0], fov: 45, shift: 0.2, tilt: 0.14, wide: 16 };
