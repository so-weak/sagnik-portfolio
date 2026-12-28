// The Digital Twin: the steel pedestrian footbridge near Cardiff University Students' Union
// (sheets b07, b08, b09). Deck spans the railway along x, with a straight flight and landing
// running to +z at the east end and a dog-leg flight returning at the west end (-z), which is
// the "Z" read of his exploded axonometric.

const DECK_Y = 5.6; // walking surface
const HALF = 1.1; // half width of the deck
const DECK_X = 7.5; // deck runs -DECK_X..DECK_X, platforms beyond
const EAST = [7.5, 9.7]; // east platform x range
const WEST = [-10.6, -7.5]; // west platform x range

// East flight (going +z): top, landing, ground.
const E_Z0 = HALF;
const E_Z1 = E_Z0 + 3.6;
const E_Z2 = E_Z1 + 1.4;
const E_Z3 = E_Z2 + 3.6;
const MID_Y = DECK_Y / 2;
// West dog-leg (going -z, half landing, back to +z).
const W_Z0 = -HALF;
const W_Z1 = W_Z0 - 3.6;
const W_Z2 = W_Z1 - 1.4;
const W_A = [-9.0, -7.6]; // upper flight x range
const W_B = [-10.5, -9.1]; // lower flight x range

export default function build(kit) {
  const { THREE, smooth, clamp, lerp } = kit;
  const group = new THREE.Group();
  const parts = {};
  const make = (name, opts) => {
    const part = kit.part(name, opts);
    parts[name] = part;
    return part;
  };

  // ---------- context: two rail tracks under the deck, fencing ----------
  const tracks = make('tracks', { width: 1.0 });
  for (const cx of [-2.7, 2.7]) {
    tracks.line([[cx - 1.5, 0.02, -11], [cx - 1.5, 0.02, 11]]);
    tracks.line([[cx + 1.5, 0.02, -11], [cx + 1.5, 0.02, 11]]);
    for (let z = -10.7; z <= 10.8; z += 0.62) tracks.box(2.3, 0.09, 0.22, cx, 0, z, { tone: 2 });
    for (const rx of [-0.72, 0.72]) {
      tracks.box(0.16, 0.04, 22, cx + rx, 0.09, 0, { tone: 1 });
      tracks.box(0.05, 0.1, 22, cx + rx, 0.13, 0, { tone: 1 });
      tracks.box(0.09, 0.05, 22, cx + rx, 0.23, 0, { tone: 0 });
    }
  }
  // lineside fence with mesh, outside the tracks
  for (const fx of [-5.3, 5.3]) {
    for (let z = -10.8; z <= 10.81; z += 1.35) tracks.box(0.07, 1.25, 0.07, fx, 0, z, { tone: 2 });
    for (const y of [0.2, 0.75, 1.2]) tracks.line([[fx, y, -10.8], [fx, y, 10.8]]);
    for (let z = -10.8; z < 10.7; z += 0.45) tracks.line([[fx, 0.2, z], [fx, 1.2, z + 0.45]]);
  }

  // ---------- substructure: excavation pads and blinding ----------
  const primaryAt = [
    [-7.25, -0.82], [-7.25, 0.82], [7.25, -0.82], [7.25, 0.82],
  ];
  const secondaryAt = [
    [9.45, 0.85, DECK_Y], // east platform outer support
    [9.45, -0.85, DECK_Y],
    [9.55, E_Z1 + 0.7, MID_Y], // east landing
    [7.65, E_Z1 + 0.7, MID_Y],
    [-10.35, -0.8, DECK_Y], // west platform
    [-10.35, W_Z2 + 0.2, MID_Y], // west half landing
    [-7.75, W_Z2 + 0.2, MID_Y],
  ];
  const allFeet = [...primaryAt, ...secondaryAt];

  const sub = make('substructure', { width: 1.0 });
  for (const [x, z] of allFeet) {
    sub.box(1.25, 0.08, 1.25, x, 0, z, { tone: 1 });
    // setting-out cross
    sub.line([[x - 0.95, 0.09, z], [x + 0.95, 0.09, z]]);
    sub.line([[x, 0.09, z - 0.95], [x, 0.09, z + 0.95]]);
  }
  // stair base slabs
  sub.box(2.6, 0.1, 1.1, (EAST[0] + EAST[1]) / 2, 0, E_Z3 + 0.3, { tone: 1 });
  sub.box(1.8, 0.1, 1.0, (W_B[0] + W_B[1]) / 2, 0, W_Z0 + 0.3, { tone: 1 });

  // ---------- foundations ----------
  const found = make('foundation', { width: 1.3 });
  for (const [x, z] of allFeet) {
    found.box(0.95, 0.26, 0.95, x, 0.08, z, { tone: 1 });
    found.cyl(0.28, 0.34, 0.2, 10, x, 0.34, z, { tone: 2 });
    for (const dx of [-0.17, 0.17]) {
      for (const dz of [-0.17, 0.17]) found.box(0.05, 0.13, 0.05, x + dx, 0.54, z + dz, { tone: 2 });
    }
  }

  // ---------- primary columns (paired, at both ends of the span) ----------
  const primary = make('primary', { width: 1.5 });
  const girderBottom = DECK_Y - 0.8;
  for (const [x, z] of primaryAt) {
    primary.box(0.56, 0.06, 0.56, x, 0.54, z, { tone: 2 });
    primary.box(0.3, girderBottom - 0.82, 0.3, x, 0.6, z, { tone: 2 });
    primary.box(0.52, 0.1, 0.52, x, girderBottom - 0.22, z, { tone: 1 });
  }
  for (const x of [-7.25, 7.25]) {
    // pier cap and portal bracing
    primary.box(0.42, 0.22, 2.3, x, girderBottom - 0.12, 0, { tone: 2 });
    primary.beam([x, 2.3, -0.82], [x, 2.3, 0.82], 0.14, 0.14, { tone: 2 });
    primary.beam([x, 2.35, -0.72], [x, girderBottom - 0.2, 0.72], 0.07, 0.07, { tone: 2 });
    primary.beam([x, 2.35, 0.72], [x, girderBottom - 0.2, -0.72], 0.07, 0.07, { tone: 2 });
  }

  // ---------- secondary supports (platforms and landings) ----------
  const secondary = make('secondary', { width: 1.3 });
  for (const [x, z, top] of secondaryAt) {
    secondary.box(0.4, 0.05, 0.4, x, 0.54, z, { tone: 2 });
    secondary.box(0.2, top - 0.84, 0.2, x, 0.56, z, { tone: 1 });
    secondary.box(0.34, 0.08, 0.34, x, top - 0.3, z, { tone: 1 });
  }
  secondary.beam([7.65, MID_Y - 0.36, E_Z1 + 0.7], [9.55, MID_Y - 0.36, E_Z1 + 0.7], 0.16, 0.16, { tone: 1 });
  secondary.beam([-10.35, MID_Y - 0.36, W_Z2 + 0.2], [-7.75, MID_Y - 0.36, W_Z2 + 0.2], 0.16, 0.16, { tone: 1 });
  secondary.beam([9.45, DECK_Y - 0.4, -0.85], [9.45, DECK_Y - 0.4, 0.85], 0.16, 0.18, { tone: 1 });

  // ---------- superstructure: two trussed main girders + lower bracing ----------
  const girders = make('girders', { width: 1.4 });
  const topY = DECK_Y - 0.16;
  const botY = DECK_Y - 0.78;
  const bays = 16;
  const x0 = -DECK_X;
  const bay = (DECK_X * 2) / bays;
  for (const z of [-HALF + 0.04, HALF - 0.04]) {
    girders.beam([x0, topY, z], [DECK_X, topY, z], 0.13, 0.2, { tone: 2 });
    girders.beam([x0, botY, z], [DECK_X, botY, z], 0.13, 0.16, { tone: 2 });
    for (let i = 0; i <= bays; i++) {
      const x = x0 + i * bay;
      girders.beam([x, botY, z], [x, topY, z], 0.08, 0.08, { tone: 2 });
      if (i < bays) {
        const down = i < bays / 2;
        girders.beam([x, down ? topY : botY, z], [x + bay, down ? botY : topY, z], 0.07, 0.07, { tone: 2 });
        // gusset plates
        girders.box(0.22, 0.14, 0.15, x + (down ? bay - 0.04 : 0.04), botY - 0.02, z, { tone: 2 });
      }
    }
  }
  for (let i = 0; i < bays; i += 1) {
    const x = x0 + i * bay;
    girders.line([[x, botY, -HALF], [x + bay, botY, HALF]]);
    girders.line([[x, botY, HALF], [x + bay, botY, -HALF]]);
  }

  // ---------- cross beams (with platform and landing framing) ----------
  const cross = make('crossbeams', { width: 1.2 });
  for (let i = 0; i <= 30; i++) {
    const x = x0 + (i * DECK_X * 2) / 30;
    cross.box(0.1, 0.16, HALF * 2 + 0.2, x, DECK_Y - 0.24, 0, { tone: 1 });
  }
  const frame = (part, xa, xb, za, zb, y, n, tone = 1) => {
    for (const z of [za, zb]) part.beam([xa, y, z], [xb, y, z], 0.12, 0.2, { tone });
    for (let i = 0; i <= n; i++) {
      const x = lerp(xa, xb, i / n);
      part.beam([x, y, za], [x, y, zb], 0.09, 0.15, { tone });
    }
  };
  frame(cross, EAST[0], EAST[1], -HALF, HALF, DECK_Y - 0.18, 5);
  frame(cross, WEST[0], WEST[1], -HALF, HALF, DECK_Y - 0.18, 7);
  frame(cross, EAST[0], EAST[1], E_Z1, E_Z2, MID_Y - 0.18, 5);
  frame(cross, W_B[0], W_A[1], W_Z2, W_Z1, MID_Y - 0.18, 6);

  // ---------- steel deck: chequer plate panels ----------
  const deck = make('deck', { width: 1.3 });
  const plate = (xa, xb, za, zb, y) => {
    deck.box(xb - xa, 0.08, zb - za, (xa + xb) / 2, y - 0.08, (za + zb) / 2, { tone: 1 });
  };
  for (let i = 0; i < 10; i++) {
    plate(-DECK_X + i * 1.5 + 0.015, -DECK_X + (i + 1) * 1.5 - 0.015, -HALF, HALF, DECK_Y);
  }
  plate(EAST[0], EAST[1], -HALF, HALF, DECK_Y);
  plate(WEST[0], WEST[1], -HALF, HALF, DECK_Y);
  // kerb upstands
  for (const z of [-HALF, HALF]) deck.box(DECK_X * 2, 0.12, 0.07, 0, DECK_Y - 0.02, z, { tone: 2 });

  // ---------- stairs: open treads on plate stringers ----------
  const stairs = make('stairs', { width: 1.3 });
  const flight = (xa, xb, za, ya, zb, yb, n = 14) => {
    const rise = (yb - ya) / n;
    const go = (zb - za) / n;
    for (let i = 1; i <= n; i++) {
      const y = ya + rise * i;
      const z = za + go * (i - 0.5);
      // the last riser is the landing itself
      if (Math.abs(y - yb) < 1e-3 && yb > ya) continue;
      if (y < 0.05) continue;
      stairs.box(xb - xa - 0.12, 0.06, Math.abs(go) * 0.86, (xa + xb) / 2, y - 0.06, z, { tone: 1 });
    }
    for (const x of [xa + 0.04, xb - 0.04]) {
      stairs.beam([x, ya - 0.1, za], [x, yb - 0.1, zb], 0.09, 0.34, { tone: 2 });
    }
  };
  // east: a straight flight, landing, straight flight
  flight(EAST[0], EAST[1], E_Z0, DECK_Y, E_Z1, MID_Y);
  stairs.box(2.2, 0.1, 1.4, 8.6, MID_Y - 0.1, (E_Z1 + E_Z2) / 2, { tone: 1 });
  flight(EAST[0], EAST[1], E_Z2, MID_Y, E_Z3, 0.1);
  // west: dog-leg
  flight(W_A[0], W_A[1], W_Z0, DECK_Y, W_Z1, MID_Y);
  stairs.box(W_A[1] - W_B[0], 0.1, 1.4, (W_A[1] + W_B[0]) / 2, MID_Y - 0.1, (W_Z1 + W_Z2) / 2, { tone: 1 });
  flight(W_B[0], W_B[1], W_Z1, MID_Y, W_Z0, 0.1);

  // ---------- guard rails: posts, handrail, close vertical bars ----------
  const rails = make('rails', { width: 1.0 });
  const H = 1.15;
  const run = (a, b) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const at = (t, dy) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + dy, lerp(a[2], b[2], t)];
    rails.beam(at(0, H), at(1, H), 0.09, 0.07, { tone: 2 });
    rails.line([at(0, H - 0.17), at(1, H - 0.17)]);
    rails.line([at(0, 0.14), at(1, 0.14)]);
    const posts = Math.max(1, Math.round(len / 1.5));
    for (let i = 0; i <= posts; i++) {
      const p = at(i / posts, 0);
      rails.box(0.08, H, 0.08, p[0], p[1], p[2], { tone: 2 });
    }
    const bars = Math.round(len / 0.17);
    for (let i = 1; i < bars; i++) {
      const t = i / bars;
      rails.line([at(t, 0.14), at(t, H - 0.17)]);
    }
  };
  const Y = DECK_Y;
  // deck parapets, open where the stairs leave
  run([WEST[0], Y, HALF], [EAST[0], Y, HALF]);
  run([W_A[1], Y, -HALF], [EAST[1], Y, -HALF]);
  run([EAST[1], Y, -HALF], [EAST[1], Y, HALF]);
  run([WEST[0], Y, -HALF], [WEST[0], Y, HALF]);
  run([WEST[0], Y, -HALF], [W_B[0], Y, -HALF]);
  run([W_B[0], Y, -HALF], [W_A[0], Y, -HALF]);
  // east flights
  for (const x of [EAST[0] + 0.04, EAST[1] - 0.04]) {
    run([x, Y, E_Z0], [x, MID_Y, E_Z1]);
    run([x, MID_Y, E_Z1], [x, MID_Y, E_Z2]);
    run([x, MID_Y, E_Z2], [x, 0.1, E_Z3]);
  }
  // west dog-leg
  for (const x of W_A) run([x, Y, W_Z0], [x, MID_Y, W_Z1]);
  for (const x of W_B) run([x, MID_Y, W_Z1], [x, 0.1, W_Z0]);
  run([W_B[0], MID_Y, W_Z1], [W_B[0], MID_Y, W_Z2]);
  run([W_B[0], MID_Y, W_Z2], [W_A[1], MID_Y, W_Z2]);
  run([W_A[1], MID_Y, W_Z2], [W_A[1], MID_Y, W_Z1]);

  // ---------- people on the bridge, for scale ----------
  const people = make('people', { width: 1.0 });
  const person = (x, y, z, tone) => {
    people.box(0.09, 0.5, 0.11, x - 0.08, y, z, { tone: 2 });
    people.box(0.09, 0.5, 0.11, x + 0.08, y, z, { tone: 2 });
    people.cyl(0.17, 0.12, 0.6, 7, x, y + 0.5, z, { tone });
    people.cyl(0.11, 0.11, 0.22, 8, x, y + 1.14, z, { tone: 1 });
  };
  person(-4.6, DECK_Y, 0.4, 6);
  person(-1.3, DECK_Y, -0.3, 0);
  person(-0.8, DECK_Y, -0.3, 8);
  person(3.9, DECK_Y, 0.2, 5);
  person(8.7, MID_Y + 0.0, E_Z1 + 0.7, 4);
  person(8.2, 0.1, 10.1, 3);

  for (const part of Object.values(parts)) {
    part.build();
    group.add(part.group);
  }

  // ---------- choreography ----------
  // order = arrival order; lift = height in the exploded axonometric; step = TimeLiner task
  const plan = {
    tracks: { order: 0, lift: 0 },
    substructure: { order: 1, lift: 0, step: 0 },
    foundation: { order: 2, lift: 0, step: 1 },
    secondary: { order: 3, lift: 1.1, step: 2 },
    primary: { order: 3, lift: 1.7, step: 2 },
    girders: { order: 4, lift: 3.9, step: 3 },
    crossbeams: { order: 5, lift: 4.7, step: 4 },
    deck: { order: 6, lift: 5.6, step: 5 },
    stairs: { order: 7, lift: 7.3, step: 6 },
    rails: { order: 8, lift: 9.6, step: 7 },
    people: { order: 9, lift: 5.6 },
  };

  const STEP0 = 0.39;
  const STEP = 0.061;

  function update({ p = 0, enter = 1 }) {
    const explode = smooth(0.04, 0.28, p) * (1 - smooth(0.36, 0.43, p));
    const planned = smooth(0.37, 0.41, p);
    for (const [name, c] of Object.entries(plan)) {
      const part = parts[name];
      let draw = smooth(c.order * 0.05, c.order * 0.05 + 0.42, enter);
      let fill = smooth(0.34 + c.order * 0.045, 0.6 + c.order * 0.045, enter);
      let ghost = 0;
      let tint = 0;
      let y = c.lift * explode;
      if (c.step !== undefined) {
        const s = clamp((p - (STEP0 + c.step * STEP)) / STEP, 0, 1);
        const built = smooth(0.25, 0.85, s);
        fill *= lerp(1, built, planned);
        ghost = planned * (1 - smooth(0, 0.3, s)) * 0.72;
        tint = planned * smooth(0.02, 0.2, s) * (1 - smooth(0.93, 1, s));
        // the piece is lowered into place
        y += planned * (s > 0 ? (1 - smooth(0, 0.8, s)) * 0.9 : 0);
      } else if (name === 'people') {
        // nobody on site until the bridge opens
        const away = planned * (1 - smooth(0.9, 0.96, p));
        draw *= 1 - Math.max(away, smooth(0.04, 0.12, p) * (1 - planned));
        fill *= 1 - Math.max(away, smooth(0.04, 0.12, p) * (1 - planned));
      }
      part.draw = draw;
      part.fill = fill;
      part.ghost = ghost;
      part.tint = tint;
      part.group.position.y = y;
    }
  }

  const X = [0.19, 0.42];
  const labels = [
    { text: 'Guard rail', part: 'rails', at: [2.5, DECK_Y + H, HALF], show: X, side: 'right' },
    { text: 'Straight flight', part: 'stairs', at: [9.7, MID_Y, E_Z1 + 0.7], show: X, side: 'right' },
    { text: 'Deck system', part: 'deck', at: [4.5, DECK_Y, HALF], show: X, side: 'right' },
    { text: 'Primary column', part: 'primary', at: [-7.25, 3.0, 0.82], show: X, side: 'left' },
    { text: 'Secondary support', part: 'secondary', at: [9.55, 1.6, E_Z1 + 0.7], show: X, side: 'right' },
    { text: 'Foundation', part: 'foundation', at: [-7.25, 0.35, 0.82], show: X, side: 'left' },
  ];
  const tasks = [
    ['Substructure', 'substructure', [7.25, 0.1, 0.82]],
    ['Foundation', 'foundation', [7.25, 0.45, 0.82]],
    ['Columns', 'primary', [7.25, 3.0, 0.82]],
    ['Superstructure', 'girders', [1.9, botY, HALF]],
    ['Cross beams', 'crossbeams', [1.5, DECK_Y - 0.2, HALF]],
    ['Steel deck', 'deck', [2.2, DECK_Y, HALF]],
    ['Stairs', 'stairs', [9.7, MID_Y, E_Z1 + 0.7]],
    ['Railings', 'rails', [3.5, DECK_Y + H, HALF]],
  ];
  tasks.forEach(([text, part, at], i) => {
    const a = STEP0 + i * STEP;
    const end = i === tasks.length - 1 ? 0.92 : a + STEP;
    labels.push({ text, part, at, show: [a + 0.004, end], side: 'right' });
  });

  const cams = [
    { p: 0, pos: [22, 14, 31], look: [-0.3, 3.3, 1.2], fov: 32 },
    { p: 0.333, pos: [27, 18.5, 40], look: [-0.3, 8.0, 0.8], fov: 32 },
    { p: 0.667, pos: [15, 12.5, 34], look: [-0.3, 3.3, 1.2], fov: 32 },
    { p: 1, pos: [13, 30, 25], look: [-0.3, 2.0, 1.2], fov: 32 },
  ];

  return { group, cams, labels, update };
}
