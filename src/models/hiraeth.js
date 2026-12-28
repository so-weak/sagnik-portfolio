// Hiraeth Health: the folded orthopaedic hospital (sheets b04, b05, b06).
// North (back) is -z. Two storeys on a Z shaped plan: the back-left wing, a diagonal
// link holding the healing core, and the front-right wing. Single storey wings with
// roof terraces complete the double bend. The front (+z) wall is cut away, as in the
// sectional elevation on b04.

const G = 1.2; // ground floor level (raised on piles)
const F = 3.4; // first floor level
const R = 5.6; // roof level
const WALL = 2.0;
const D = 3.4; // depth of every wing

// A wing is a sheared rectangle: u runs along it, v from its back face to its front face.
const BARS = {
  A: { x0: -11.5, x1: -3, z0: -4.2, z1: -4.2 },
  L: { x0: -3, x1: 3, z0: -4.2, z1: 0.8 }, // diagonal link
  B: { x0: 3, x1: 11.5, z0: 0.8, z1: 0.8 },
};
const pt = (bar, u, v) => [bar.x0 + (bar.x1 - bar.x0) * u, bar.z0 + (bar.z1 - bar.z0) * u + D * v];
const quad = (bar, u0, u1, v0 = 0, v1 = 1) => [pt(bar, u0, v0), pt(bar, u1, v0), pt(bar, u1, v1), pt(bar, u0, v1)];

const WING_FRONT = [[-11.5, 0.8], [-1.5, 0.8], [2.55, 4.2], [-11.5, 4.2]];
const WING_BACK = [[-2.55, -4.2], [11.5, -4.2], [11.5, -0.8], [1.5, -0.8]];

export default function build(kit) {
  const { THREE, smooth, lerp } = kit;
  const group = new THREE.Group();
  const rand = kit.rand(23);
  const parts = {};
  const make = (name, opts) => {
    const part = kit.part(name, opts);
    parts[name] = part;
    return part;
  };

  // ---------- helpers ----------
  const slab = (part, poly, top, t = 0.14, tone = 0) => part.extrude(poly, t, 0, top - t, 0, { tone });
  // horizontal bar between two plan points, its underside at y
  const bar3 = (part, a, b, y, w, h, tone) =>
    part.beam([a[0], y + h / 2, a[1]], [b[0], y + h / 2, b[1]], w, h, { tone });
  const fascia = (part, poly, top, tone = 8) => {
    for (let i = 0; i < poly.length; i++) {
      bar3(part, poly[i], poly[(i + 1) % poly.length], top - 0.2, 0.12, 0.22, tone);
    }
  };
  // wall with a row of punched windows, on the face a to b
  const windowWall = (part, a, b, y, h, n, out) => {
    bar3(part, a, b, y, 0.1, h, 0);
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const nx = (-dz / len) * out;
    const nz = (dx / len) * out;
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n;
      const half = 0.36 / len;
      const at = (q, off) => [a[0] + dx * q + nx * off, a[1] + dz * q + nz * off];
      // glazing on both faces so it reads from inside the cut and from outside
      for (const off of [0.065, -0.065]) {
        bar3(part, at(s - half, off), at(s + half, off), y + 0.65, 0.03, 0.95, 7);
        const m = at(s, off * 1.4);
        part.line([[m[0], y + 0.65, m[1]], [m[0], y + 1.6, m[1]]]);
      }
      bar3(part, at(s - half - 0.02, 0), at(s + half + 0.02, 0), y + 0.58, 0.22, 0.06, 1);
    }
  };

  // ---------- foundations: pile caps, piles, ground beams ----------
  const found = make('found', { width: 1.2 });
  const piles = (xa, xb, z, n) => {
    for (let i = 0; i < n; i++) {
      const x = lerp(xa, xb, n === 1 ? 0.5 : i / (n - 1));
      found.box(0.62, 0.22, 0.62, x, 0, z, { tone: 8 });
      found.cyl(0.11, 0.11, G - 0.36, 8, x, 0.22, z, { tone: 1 });
    }
  };
  for (const z of [-3.95, -1.1]) piles(-11.25, -3.3, z, 6);
  for (const z of [1.05, 3.95]) piles(3.3, 11.25, z, 6);
  piles(-11.25, -3.3, 3.95, 6);
  piles(3.3, 11.25, -3.95, 6);
  for (const u of [0.2, 0.5, 0.8]) {
    for (const v of [0.08, 0.92]) {
      const [x, z] = pt(BARS.L, u, v);
      piles(x, x, z, 1);
    }
  }
  for (const poly of [quad(BARS.A, 0.02, 1), quad(BARS.L, 0, 1), quad(BARS.B, 0, 0.98)]) {
    for (const [i, j] of [[0, 1], [2, 3]]) bar3(found, poly[i], poly[j], 0.02, 0.14, 0.16, 1);
  }
  // recessed undercroft wall with its row of lit windows
  windowWall(found, [-10.6, -3.1], [-3.2, -3.1], 0.1, 0.86 + 0.0, 0, 1);
  windowWall(found, [3.2, 1.9], [10.8, 1.9], 0.1, 0.86, 0, 1);
  for (const [xa, z] of [[-10.3, -3.04], [3.5, 1.96]]) {
    for (let i = 0; i < 8; i++) found.box(0.56, 0.5, 0.03, xa + i * 0.92, 0.34, z, { tone: i % 3 ? 7 : 5 });
  }

  // ---------- ground and first floors ----------
  const ground = make('ground', { width: 1.2 });
  const first = make('first', { width: 1.2 });
  const furnG = make('furnG', { width: 0.9 });
  const furn1 = make('furn1', { width: 0.9 });

  // furniture and people, drawn standing on the floor at (x, z)
  const bed = (f, x, y, z) => {
    f.box(1.0, 0.16, 0.56, x, y + 0.18, z, { tone: 1 });
    f.box(0.94, 0.12, 0.5, x, y + 0.34, z, { tone: 7 });
    f.box(0.22, 0.08, 0.42, x - 0.33, y + 0.46, z, { tone: 0 });
    f.box(0.07, 0.72, 0.6, x - 0.54, y, z, { tone: 5 });
    f.box(0.05, 0.5, 0.56, x + 0.52, y, z, { tone: 5 });
    for (const dx of [-0.42, 0.42]) f.box(0.05, 0.18, 0.4, x + dx, y, z, { tone: 2 });
  };
  const chair = (f, x, y, z, turn = 1) => {
    f.box(0.3, 0.07, 0.3, x, y + 0.3, z, { tone: 5 });
    f.box(0.06, 0.34, 0.3, x - 0.14 * turn, y + 0.36, z, { tone: 5 });
    f.box(0.04, 0.3, 0.04, x, y, z, { tone: 2 });
  };
  const desk = (f, x, y, z) => {
    f.box(0.75, 0.05, 0.4, x, y + 0.52, z, { tone: 5 });
    for (const dx of [-0.32, 0.32]) f.box(0.05, 0.52, 0.34, x + dx, y, z, { tone: 1 });
    f.box(0.26, 0.2, 0.04, x, y + 0.6, z - 0.08, { tone: 2 });
  };
  const shelf = (f, x, y, z) => {
    f.box(0.62, 1.15, 0.24, x, y, z, { tone: 1 });
    for (const h of [0.3, 0.6, 0.88]) f.line([[x - 0.31, y + h, z + 0.125], [x + 0.31, y + h, z + 0.125]]);
    f.line([[x, y, z + 0.125], [x, y + 1.15, z + 0.125]]);
  };
  const person = (f, x, y, z) => {
    f.box(0.07, 0.42, 0.09, x - 0.06, y, z, { tone: 2 });
    f.box(0.07, 0.42, 0.09, x + 0.06, y, z, { tone: 2 });
    f.cyl(0.13, 0.09, 0.46, 6, x, y + 0.42, z, { tone: rand() > 0.5 ? 6 : 0 });
    f.cyl(0.085, 0.085, 0.17, 7, x, y + 0.9, z, { tone: 1 });
  };
  const pot = (f, x, y, z) => {
    f.cyl(0.17, 0.12, 0.3, 7, x, y, z, { tone: 1 });
    f.geo(new THREE.IcosahedronGeometry(0.28, 0), new THREE.Matrix4().makeTranslation(x, y + 0.56, z), {
      tone: 4,
      angle: 20,
    });
  };

  // One floor of one two storey wing: party walls, corridor wall with doors, glazed back.
  const floor = (part, furn, bar, y, rooms, opts = {}) => {
    const { from = 0, to = 1, kinds } = opts;
    for (let i = 0; i <= rooms; i++) {
      const u = lerp(from, to, i / rooms);
      const a = pt(bar, u, 0.03);
      const mid = pt(bar, u, 0.5);
      const front = pt(bar, u, 0.985);
      bar3(part, a, front, y, 0.09, WALL, 0);
      // the cut edge of the wall, orange-brown as on the sheet
      part.box(0.13, WALL, 0.09, front[0], y, front[1], { tone: 8 });
      part.line([[mid[0], y + WALL, mid[1]], [front[0], y + WALL, front[1]]]);
    }
    for (let i = 0; i < rooms; i++) {
      const u0 = lerp(from, to, i / rooms);
      const u1 = lerp(from, to, (i + 1) / rooms);
      const uc = (u0 + u1) / 2;
      // corridor wall, mid depth
      bar3(part, pt(bar, u0, 0.4), pt(bar, u1, 0.4), y, 0.08, WALL, 0);
      const du = (0.3 / Math.abs(bar.x1 - bar.x0)) * 1;
      const ud = i % 2 ? u1 - du * 1.3 : u0 + du * 1.3;
      bar3(part, pt(bar, ud - du * 0.8, 0.418), pt(bar, ud + du * 0.8, 0.418), y, 0.05, 1.5, 5);
      const h = pt(bar, ud + du * 0.5, 0.43);
      part.line([[h[0], y + 0.65, h[1]], [h[0], y + 0.85, h[1]]]);
      // vision panel / internal window on the other side of the room
      const uw = i % 2 ? u0 + du * 2 : u1 - du * 2;
      bar3(part, pt(bar, uw - du * 1.2, 0.416), pt(bar, uw + du * 1.2, 0.416), y + 0.9, 0.03, 0.62, 7);
      // ceiling light
      bar3(part, pt(bar, uc - du, 0.72), pt(bar, uc + du, 0.72), y + WALL - 0.07, 0.14, 0.05, 7);

      const [x, z] = pt(bar, uc, 0.68);
      const kind = kinds ? kinds[i % kinds.length] : i % 4;
      if (kind === 0) {
        bed(furn, x + 0.05, y, z - 0.1);
        person(furn, x + 0.45, y, z + 0.45);
        chair(furn, x - 0.55, y, z + 0.4);
      } else if (kind === 1) {
        desk(furn, x - 0.2, y, z - 0.2);
        chair(furn, x + 0.25, y, z, -1);
        shelf(furn, x + 0.45, y, z - 0.55);
        person(furn, x - 0.5, y, z + 0.35);
      } else if (kind === 2) {
        person(furn, x - 0.35, y, z + 0.3);
        person(furn, x, y, z + 0.15);
        person(furn, x + 0.35, y, z + 0.35);
        shelf(furn, x, y, z - 0.6);
      } else {
        for (const dx of [-0.4, 0, 0.4]) chair(furn, x + dx, y, z - 0.25);
        pot(furn, x + 0.55, y, z + 0.5);
        person(furn, x - 0.4, y, z + 0.4);
      }
      // glazed balustrade at the cut face
      bar3(part, pt(bar, u0 + du * 0.3, 0.97), pt(bar, u1 - du * 0.3, 0.97), y + 0.5, 0.05, 0.05, 1);
      for (let k = 1; k < 4; k++) {
        const q = pt(bar, lerp(u0, u1, k / 4), 0.97);
        part.line([[q[0], y, q[1]], [q[0], y + 0.5, q[1]]]);
      }
    }
  };

  // a straight stair seen side on, running in x at depth z
  const stair = (part, xa, ya, xb, yb, z, w = 0.8) => {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n;
      part.box((Math.abs(xb - xa) / n) * 1.02, 0.07, w, lerp(xa, xb, s), lerp(ya, yb, s + 0.5 / n) - 0.07, z, { tone: 1 });
    }
    for (const dz of [-w / 2, w / 2]) {
      part.beam([xa, ya - 0.06, z + dz], [xb, yb - 0.06, z + dz], 0.07, 0.2, { tone: 8 });
      part.line([[xa, ya + 0.75, z + dz], [xb, yb + 0.75, z + dz]]);
      part.line([[xa, ya + 0.45, z + dz], [xb, yb + 0.45, z + dz]]);
      for (let i = 0; i <= 5; i++) {
        const x = lerp(xa, xb, i / 5);
        const y = lerp(ya, yb, i / 5);
        part.line([[x, y, z + dz], [x, y + 0.75, z + dz]]);
      }
    }
  };

  // ground floor plates
  for (const [bar, u0, u1] of [[BARS.A, 0, 1], [BARS.L, 0, 1], [BARS.B, 0, 1]]) {
    const poly = quad(bar, u0, u1);
    slab(ground, poly, G, 0.16);
    for (const [i, j] of [[0, 1], [2, 3]]) bar3(ground, poly[i], poly[j], G - 0.2, 0.14, 0.22, 8);
  }
  for (const [bar, u] of [[BARS.A, 0], [BARS.B, 1]]) bar3(ground, pt(bar, u, 0), pt(bar, u, 1), G - 0.2, 0.14, 0.22, 8);

  // back walls and gable ends of both floors
  for (const [part, y] of [[ground, G], [first, F]]) {
    windowWall(part, pt(BARS.A, 0, 0), pt(BARS.A, 1, 0), y, WALL, 8, 1);
    windowWall(part, pt(BARS.L, 0, 0), pt(BARS.L, 1, 0), y, WALL, 6, 1);
    windowWall(part, pt(BARS.B, 0, 0), pt(BARS.B, 1, 0), y, WALL, 8, 1);
    windowWall(part, pt(BARS.A, 0, 0), pt(BARS.A, 0, 1), y, WALL, 2, -1);
    windowWall(part, pt(BARS.B, 1, 0), pt(BARS.B, 1, 1), y, WALL, 2, 1);
  }

  // first floor plates, with the two storey void of the healing core in the link
  const firstPolys = [
    quad(BARS.A, 0, 1),
    quad(BARS.L, 0, 0.3),
    quad(BARS.L, 0.3, 0.72, 0, 0.3),
    quad(BARS.L, 0.72, 1),
    quad(BARS.B, 0, 1),
  ];
  for (const poly of firstPolys) slab(first, poly, F, 0.16);
  for (const [a, b] of [
    [pt(BARS.A, 0, 1), pt(BARS.A, 1, 1)],
    [pt(BARS.A, 0, 0), pt(BARS.A, 1, 0)],
    [pt(BARS.L, 0, 1), pt(BARS.L, 0.3, 1)],
    [pt(BARS.L, 0.72, 1), pt(BARS.L, 1, 1)],
    [pt(BARS.L, 0.3, 0.3), pt(BARS.L, 0.72, 0.3)],
    [pt(BARS.L, 0.3, 0.3), pt(BARS.L, 0.3, 1)],
    [pt(BARS.L, 0.72, 0.3), pt(BARS.L, 0.72, 1)],
    [pt(BARS.L, 0, 0), pt(BARS.L, 1, 0)],
    [pt(BARS.B, 0, 1), pt(BARS.B, 1, 1)],
    [pt(BARS.B, 0, 0), pt(BARS.B, 1, 0)],
    [pt(BARS.A, 0, 0), pt(BARS.A, 0, 1)],
    [pt(BARS.B, 1, 0), pt(BARS.B, 1, 1)],
  ]) bar3(first, a, b, F - 0.22, 0.14, 0.24, 8);
  // guarding round the void
  for (const [a, b] of [
    [pt(BARS.L, 0.3, 0.3), pt(BARS.L, 0.72, 0.3)],
    [pt(BARS.L, 0.3, 0.3), pt(BARS.L, 0.3, 0.98)],
    [pt(BARS.L, 0.72, 0.3), pt(BARS.L, 0.72, 0.98)],
  ]) {
    bar3(first, a, b, F + 0.55, 0.05, 0.05, 2);
    for (let k = 0; k <= 9; k++) {
      const x = lerp(a[0], b[0], k / 9);
      const z = lerp(a[1], b[1], k / 9);
      first.line([[x, F, z], [x, F + 0.55, z]]);
    }
  }

  // rooms
  floor(ground, furnG, BARS.A, G, 4, { from: 0.2, to: 1, kinds: [2, 0, 1, 3] });
  floor(first, furn1, BARS.A, F, 4, { from: 0.2, to: 1, kinds: [2, 3, 0, 1] });
  floor(ground, furnG, BARS.B, G, 5, { kinds: [2, 0, 0, 1, 0] });
  floor(first, furn1, BARS.B, F, 5, { kinds: [0, 1, 0, 3, 0] });
  floor(ground, furnG, BARS.L, G, 1, { from: 0.74, to: 1, kinds: [3] });
  floor(first, furn1, BARS.L, F, 1, { from: 0.74, to: 1, kinds: [0] });
  floor(first, furn1, BARS.L, F, 1, { from: 0, to: 0.28, kinds: [1] });

  // stair bay at the west end: two flights zig-zagging, as at the left of b04
  stair(ground, -9.9, G, -11.25, (G + F) / 2, -1.2);
  stair(ground, -11.25, (G + F) / 2, -9.9, F, -2.15);
  stair(first, -9.9, F, -11.25, (F + R) / 2, -1.2);
  stair(first, -11.25, (F + R) / 2, -9.9, R - 0.05, -2.15);
  for (const [part, y] of [[ground, G], [first, F]]) {
    part.box(0.6, 0.08, 1.8, -11.1, y + 1.02, -1.68, { tone: 1 });
    // stair and lift core walls, picked out in ochre as on the plans
    for (const [x, z] of [[-9.75, -2.9], [11.0, 2.2]]) {
      part.box(0.9, WALL, 0.09, x, y, z - 0.55, { tone: 5 });
      part.box(0.09, WALL, 0.8, x - 0.45, y, z - 0.15, { tone: 5 });
      part.box(0.09, WALL, 0.8, x + 0.45, y, z - 0.15, { tone: 5 });
    }
  }
  // the long stair climbing through the healing core
  {
    const a = pt(BARS.L, 0.04, 0.82);
    const b = pt(BARS.L, 0.5, 0.82);
    ground.beam([a[0], F - 0.1, a[1]], [b[0], G, b[1]], 0.75, 0.14, { tone: 1 });
    for (const dz of [-0.4, 0.4]) {
      ground.beam([a[0], F - 0.05, a[1] + dz], [b[0], G + 0.05, b[1] + dz], 0.08, 0.2, { tone: 8 });
      ground.line([[a[0], F + 0.7, a[1] + dz], [b[0], G + 0.8, b[1] + dz]]);
      for (let k = 0; k <= 10; k++) {
        const s = k / 10;
        const x = lerp(a[0], b[0], s);
        const y = lerp(F - 0.05, G + 0.05, s);
        const z = lerp(a[1], b[1], s) + dz;
        ground.line([[x, y, z], [x, y + 0.75, z]]);
      }
    }
  }
  // reception in the core
  {
    const [x, z] = pt(BARS.L, 0.58, 0.55);
    furnG.cyl(0.55, 0.55, 0.5, 12, x + 0.35, G, z + 0.2, { tone: 5 });
    person(furnG, x + 0.35, G, z + 0.2);
    person(furnG, x - 0.2, G, z + 1.0);
    person(furnG, x + 1.0, G, z + 1.1);
  }

  // single storey wings at the back go with the main floors
  slab(ground, WING_BACK, G, 0.16);
  fascia(ground, WING_BACK, G);
  windowWall(ground, [-2.55, -4.2], [11.5, -4.2], G, WALL, 11, 1);
  windowWall(ground, [11.5, -4.2], [11.5, -0.8], G, WALL, 2, 1);
  windowWall(ground, [11.5, -0.8], [1.5, -0.8], G, WALL, 8, 1);
  windowWall(ground, [1.5, -0.8], [-2.55, -4.2], G, WALL, 3, 1);
  for (let x = 2; x < 11; x += 1.7) ground.box(0.08, WALL, 2.2, x, G, -3.1, { tone: 0 });

  // the front single storey wing lies in front of the section cut
  const wing = make('wing', { width: 1.0 });
  slab(wing, WING_FRONT, G, 0.16);
  fascia(wing, WING_FRONT, G);
  windowWall(wing, [-11.5, 4.2], [2.55, 4.2], G, WALL, 11, 1);
  windowWall(wing, [-11.5, 0.8], [-11.5, 4.2], G, WALL, 2, -1);
  windowWall(wing, [-1.5, 0.8], [-11.5, 0.8], G, WALL, 8, 1);
  windowWall(wing, [2.55, 4.2], [-1.5, 0.8], G, WALL, 3, 1);
  for (let x = -9.6; x < -1.5; x += 1.9) wing.box(0.08, WALL, 2.0, x, G, 2.5, { tone: 0 });

  // roof terraces of the single storey wings (at first floor level)
  const terrace = (part, poly, gx0, gx1, gz) => {
    slab(part, poly, F, 0.16);
    fascia(part, poly, F);
    for (let i = 0; i < poly.length; i++) bar3(part, poly[i], poly[(i + 1) % poly.length], F + 0.34, 0.05, 0.05, 1);
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8));
      for (let k = 0; k < n; k++) {
        const x = lerp(a[0], b[0], k / n);
        const z = lerp(a[1], b[1], k / n);
        part.line([[x, F, z], [x, F + 0.34, z]]);
      }
    }
    for (let x = gx0; x < gx1; x += 2.3) part.box(1.6, 0.14, 0.9, x, F, gz, { tone: 4 });
  };
  const wingRoof = make('wingRoof', { width: 1.0 });
  terrace(wingRoof, WING_FRONT, -10.2, -2.4, 2.5);
  const backRoof = make('backRoof', { width: 1.1 });
  terrace(backRoof, WING_BACK, 2.6, 11, -2.5);

  // ---------- services: supply (blue) and return (red) in each ceiling ----------
  const hvacG = make('hvacG', { width: 1.0 });
  const hvac1 = make('hvac1', { width: 1.0 });
  const services = (part, y) => {
    for (const [v, tone, off] of [[0.2, 6, 0], [0.62, 3, 0.04]]) {
      const run = [pt(BARS.A, 0.06, v), pt(BARS.A, 0.95, v), pt(BARS.L, 0.14, v), pt(BARS.L, 0.86, v), pt(BARS.B, 0.05, v), pt(BARS.B, 0.95, v)];
      for (let i = 0; i < run.length - 1; i++) {
        part.beam([run[i][0], y + off, run[i][1]], [run[i + 1][0], y + off, run[i + 1][1]], 0.26, 0.18, { tone });
      }
      // branches and diffusers
      const branch = (bar, u) => {
        const a = pt(bar, u, v);
        const b = pt(bar, u, v + 0.28);
        part.beam([a[0], y + off, a[1]], [b[0], y + off, b[1]], 0.13, 0.11, { tone });
        part.box(0.3, 0.07, 0.3, b[0], y + off - 0.12, b[1], { tone });
        part.line([[b[0], y + off - 0.12, b[1]], [b[0], y + off - 0.4, b[1]]]);
      };
      for (let i = 0; i < 7; i++) branch(BARS.A, 0.12 + i * 0.13);
      for (let i = 0; i < 7; i++) branch(BARS.B, 0.1 + i * 0.13);
      for (const u of [0.22, 0.85]) branch(BARS.L, u);
    }
    // the air handling unit feeding them
    part.box(1.0, 0.36, 0.6, -10.3, y - 0.18, -2.8, { tone: 1 });
    part.box(1.0, 0.36, 0.6, 10.3, y - 0.18, 2.4, { tone: 1 });
  };
  services(hvacG, F - 0.45);
  services(hvac1, R - 0.42);

  // ---------- roof ----------
  const roof = make('roof', { width: 1.2 });
  const roofPolys = [quad(BARS.A, 0, 1), quad(BARS.L, 0, 0.22), quad(BARS.L, 0.78, 1), quad(BARS.B, 0, 1)];
  for (const poly of roofPolys) slab(roof, poly, R, 0.18);
  const edge = [
    pt(BARS.A, 0, 0), pt(BARS.A, 1, 0), pt(BARS.L, 1, 0), pt(BARS.B, 1, 0),
    pt(BARS.B, 1, 1), pt(BARS.B, 0, 1), pt(BARS.L, 0, 1), pt(BARS.A, 0, 1),
  ];
  for (let i = 0; i < edge.length; i++) {
    const a = edge[i];
    const b = edge[(i + 1) % edge.length];
    bar3(roof, a, b, R - 0.24, 0.16, 0.26, 8);
    bar3(roof, a, b, R + 0.02, 0.08, 0.2, 0);
  }
  // glazed grid roof over the healing core
  for (let i = 0; i <= 9; i++) {
    const u = lerp(0.22, 0.78, i / 9);
    bar3(roof, pt(BARS.L, u, 0), pt(BARS.L, u, 1), R - 0.04, 0.05, 0.12, 2);
  }
  for (let j = 0; j <= 5; j++) bar3(roof, pt(BARS.L, 0.22, j / 5), pt(BARS.L, 0.78, j / 5), R, 0.05, 0.1, 2);
  // structural cores standing above the roof
  const coreAt = [[-10.4, -3.1], [2.55, 2.5], [10.6, 1.9]];
  for (const [x, z] of coreAt) {
    roof.box(1.5, 0.95, 1.3, x, R, z, { tone: 0 });
    roof.box(1.62, 0.1, 1.42, x, R + 0.95, z, { tone: 5 });
    roof.box(0.42, 0.68, 0.04, x - 0.3, R, z + 0.66, { tone: 5 });
    for (const dx of [-0.75, 0.75]) {
      for (const dz of [-0.65, 0.65]) roof.box(0.07, 0.95, 0.07, x + dx, R, z + dz, { tone: 5 });
    }
  }
  // planted strips
  const tufts = (xa, xb, z) => {
    roof.box(xb - xa, 0.1, 0.42, (xa + xb) / 2, R, z, { tone: 4 });
    for (let x = xa + 0.2; x < xb; x += 0.42) {
      roof.geo(
        new THREE.IcosahedronGeometry(0.11 + rand() * 0.07, 0),
        new THREE.Matrix4().makeTranslation(x, R + 0.16, z + (rand() - 0.5) * 0.16),
        { tone: 4, angle: 40 },
      );
    }
  };
  tufts(-9.2, -4.0, -1.15);
  tufts(4.0, 9.4, 3.85);

  // ---------- roof plant ----------
  const plant = make('plant', { width: 1.1 });
  const ahu = (x, z, w, h, d) => {
    for (const dx of [-w / 2 + 0.15, w / 2 - 0.15]) plant.box(0.1, 0.16, d, x + dx, R, z, { tone: 2 });
    plant.box(w, h, d, x, R + 0.16, z, { tone: 1 });
    for (let k = 1; k < 5; k++) {
      const y = R + 0.16 + (h * k) / 5;
      plant.line([[x - w / 2 + 0.08, y, z + d / 2 + 0.01], [x - 0.04, y, z + d / 2 + 0.01]]);
    }
    plant.line([[x, R + 0.16, z + d / 2 + 0.01], [x, R + 0.16 + h, z + d / 2 + 0.01]]);
    plant.cyl(0.22, 0.22, 0.14, 12, x + w / 4, R + 0.16 + h, z, { tone: 2 });
  };
  const duct = (pts, r, tone) => {
    plant.tube(pts, r, { tone });
    for (const p of pts.slice(1, -1)) plant.circle(r * 1.25, p[0], p[1], p[2], { axis: 'x' });
  };
  ahu(-7.8, -2.5, 1.5, 0.85, 1.1);
  ahu(-5.4, -2.7, 0.9, 0.55, 0.9);
  ahu(6.2, 2.4, 1.7, 0.7, 1.2);
  ahu(8.6, 2.2, 0.9, 0.9, 0.9);
  duct([[-9.2, R + 0.3, -2.0], [-8.2, R + 0.34, -1.85], [-6.4, R + 0.34, -1.85], [-5.0, R + 0.34, -2.0], [-4.2, R + 0.3, -3.0]], 0.17, 1);
  duct([[-9.4, R + 0.25, -3.4], [-7.0, R + 0.25, -3.6], [-4.6, R + 0.25, -3.6], [-3.6, R + 0.25, -3.0]], 0.13, 0);
  duct([[4.0, R + 0.3, 2.9], [5.0, R + 0.34, 3.35], [7.4, R + 0.34, 3.35], [8.4, R + 0.34, 3.0], [9.4, R + 0.3, 2.9]], 0.17, 1);
  duct([[4.2, R + 0.25, 1.5], [6.0, R + 0.25, 1.35], [8.0, R + 0.25, 1.4], [9.7, R + 0.25, 1.2]], 0.13, 0);
  for (let i = 0; i < 5; i++) {
    const x = 4.2 + i * 1.6;
    plant.box(0.035, 1.05, 0.035, x, R, 1.0, { tone: 2 });
    plant.cyl(0.07, 0.07, 0.07, 6, x, R + 1.05, 1.0, { tone: 1 });
  }

  // ---------- site: courtyard gardens and the railway to the north ----------
  const site = make('site', { width: 0.9 });
  const court = (xa, xb, z, round) => {
    const cx = round > 0 ? xb : xa;
    const poly = [];
    poly.push([round > 0 ? xa : xb, z - 0.62]);
    for (let k = 0; k <= 8; k++) {
      const t = -Math.PI / 2 + (k / 8) * Math.PI;
      poly.push([cx + Math.cos(t) * 0.62 * round, z + Math.sin(t) * 0.62]);
    }
    poly.push([round > 0 ? xa : xb, z + 0.62]);
    site.extrude(poly, 0.06, 0, 0, 0, { tone: 4 });
  };
  court(-11.5, -2.6, 0, 1);
  court(2.6, 11.5, 0, -1);
  for (const z of [-5.45, -6.15]) {
    site.box(23.6, 0.06, 0.07, 0, 0.07, z, { tone: 2 });
  }
  for (let x = -11.6; x <= 11.7; x += 0.55) site.box(0.16, 0.06, 1.05, x, 0, -5.8, { tone: 1 });
  site.line([[-11.8, 0.01, 5.2], [11.8, 0.01, 5.2]]);
  for (let x = -11; x <= 11.1; x += 2.2) {
    const h = 0.3 + rand() * 0.14;
    site.geo(new THREE.IcosahedronGeometry(h, 0), new THREE.Matrix4().makeTranslation(x, h + 0.2, 5.2), { tone: 4, angle: 20 });
    site.box(0.05, 0.3, 0.05, x, 0, 5.2, { tone: 2 });
  }

  // ---------- the healing core trees (grow about the core's floor point) ----------
  const trees = make('trees', { width: 1.0 });
  const core = pt(BARS.L, 0.5, 0.62);
  const tree = (dx, dz, h, r) => {
    trees.cyl(0.04, 0.09, h * 0.62, 6, dx, 0, dz, { tone: 2 });
    trees.line([[dx, h * 0.36, dz], [dx - r * 0.7, h * 0.66, dz]]);
    trees.line([[dx, h * 0.42, dz], [dx + r * 0.6, h * 0.7, dz + 0.1]]);
    const blob = (x, y, z, s) =>
      trees.geo(new THREE.IcosahedronGeometry(s, 0), new THREE.Matrix4().makeTranslation(x, y, z), { tone: 4, angle: 15 });
    blob(dx, h * 0.82, dz, r);
    blob(dx - r * 0.75, h * 0.68, dz + 0.08, r * 0.68);
    blob(dx + r * 0.72, h * 0.72, dz + 0.12, r * 0.6);
  };
  trees.cyl(1.0, 1.0, 0.18, 14, 0, 0, 0, { tone: 1 });
  tree(-0.35, -0.1, 3.9, 0.52);
  tree(0.6, 0.25, 2.9, 0.4);
  tree(-0.95, 0.45, 1.9, 0.3);
  trees.group.position.set(core[0], G, core[1]);

  // ---------- projection lines of the exploded axonometric ----------
  const guides = make('guides', { width: 0.6, shadow: false });
  for (const [x, z] of [pt(BARS.A, 0, 0), pt(BARS.A, 0, 1), pt(BARS.B, 1, 0), pt(BARS.B, 1, 1)]) {
    for (let y = 1.2; y < 14.6; y += 0.5) guides.line([[x, y, z], [x, y + 0.28, z]]);
  }

  for (const part of Object.values(parts)) {
    part.build();
    group.add(part.group);
  }

  // ---------- choreography ----------
  const plan = {
    site: { order: 0, lift: 0 },
    found: { order: 1, lift: 0, shell: true },
    ground: { order: 2, lift: 1.7, shell: true },
    furnG: { order: 5, lift: 1.7 },
    hvacG: { order: 4, lift: 4.0, duct: true },
    first: { order: 3, lift: 5.6, shell: true },
    backRoof: { order: 4, lift: 5.6, shell: true },
    furn1: { order: 6, lift: 5.6 },
    trees: { order: 7, lift: 1.7 },
    hvac1: { order: 5, lift: 7.7, duct: true },
    roof: { order: 6, lift: 9.3, shell: true },
    plant: { order: 8, lift: 9.3, shell: true },
    wing: { order: 3, lift: 1.7, cut: true },
    wingRoof: { order: 4, lift: 5.6, cut: true },
  };

  function update({ p = 0, enter = 1 }) {
    const explode = smooth(0.06, 0.29, p) * (1 - smooth(0.4, 0.56, p));
    const open = smooth(0.46, 0.63, p) * (1 - smooth(0.74, 0.92, p));
    const cut = 1 - smooth(0.05, 0.2, p); // front wing removed for the section view
    for (const [name, c] of Object.entries(plan)) {
      const part = parts[name];
      part.draw = smooth(c.order * 0.05, c.order * 0.05 + 0.45, enter);
      let fill = smooth(0.34 + c.order * 0.045, 0.62 + c.order * 0.045, enter);
      let ghost = 0;
      if (c.shell) fill *= 1 - open * (name === 'found' ? 0.7 : 1);
      if (name === 'furnG' || name === 'furn1') {
        fill *= 1 - open;
        ghost = open * 0.45;
      }
      if (c.cut) {
        fill *= (1 - cut) * (1 - open);
        ghost = cut * 0.78;
      }
      part.fill = fill;
      part.ghost = ghost;
      part.tint = 0;
      part.group.position.y = (name === 'trees' ? G : 0) + c.lift * explode;
    }
    // lids are not needed to read the section, but the roof stays on until the model opens
    const grow = smooth(0.48, 0.68, p);
    const s = lerp(0.52, 1, grow) * lerp(1, 0.86, smooth(0.76, 0.96, p));
    trees.group.scale.set(lerp(0.8, 1.12, grow), s, lerp(0.8, 1.12, grow));
    guides.draw = explode;
    guides.fill = 0;
    guides.ghost = 0.45;
    guides.group.visible = explode > 0.001;
  }

  const X = [0.2, 0.43];
  const labels = [
    { text: 'Structural core', part: 'roof', at: [10.6, R + 1.05, 1.9], show: X, side: 'right' },
    { text: 'HVAC systems', part: 'hvac1', at: [pt(BARS.B, 0.6, 0.62)[0], R - 0.4, pt(BARS.B, 0.6, 0.62)[1]], show: X, side: 'right' },
    { text: 'Furniture systems', part: 'furn1', at: [pt(BARS.B, 0.9, 0.68)[0], F + 0.5, pt(BARS.B, 0.9, 0.68)[1]], show: X, side: 'right' },
    // trees are placed on the core, so this is relative to its floor point
    { text: 'Healing core', part: 'trees', at: [-0.35, 3.7, -0.1], show: [0.55, 0.78], side: 'left' },
  ];

  const cams = [
    { p: 0, pos: [5, 9.5, 46], look: [0, 3.2, 0], fov: 30 },
    { p: 0.333, pos: [30, 27, 41], look: [0, 8.6, 0], fov: 30 },
    { p: 0.667, pos: [13, 19, 37], look: [0, 2.6, 0], fov: 30 },
    { p: 1, pos: [0, 52, 7], look: [0, 3, -0.3], fov: 30 },
  ];

  return { group, cams, labels, update };
}
