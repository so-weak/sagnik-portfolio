// Parkview Living, Sonarpur, Kolkata. Laid out from the site plan on sheet m08;
// HIG H plan from m11/m12, MIG Y cluster from m13/m14, row house from m09,
// clubhouse from m15.

// Sheet pixel coordinates (of the enlarged site plan) to model units.
const K = 0.0131;
const X = (px) => (px - 965) * K;
const Z = (py) => (py - 845) * K;
const P = (px, py) => [X(px), Z(py)];

const FH = 0.46; // floor to floor, a little taller than true scale so floors read
const STILT = 0.62;

export default function build(kit) {
  const { THREE, lerp, smooth, rand } = kit;
  const group = new THREE.Group();
  const rnd = rand(1946);
  const parts = {};
  const make = (name, opts) => {
    const part = kit.part(name, opts);
    parts[name] = part;
    return part;
  };

  /* ---------- small drawing helpers ---------- */
  const at = (y) => (p) => [p[0], y, p[1]];
  const ring = (part, poly, y) => part.line(poly.map(at(y)), { closed: true });
  const flat = (part, poly, h, y, tone, edges = false) => part.extrude(poly, h, 0, y, 0, { tone, edges });
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const prect = (px0, py0, px1, py1) => rect(X(px0), Z(py0), X(px1), Z(py1));
  const spin = (cx, cz, a) => (u, v) => [cx + u * Math.cos(a) - v * Math.sin(a), cz + u * Math.sin(a) + v * Math.cos(a)];

  // A facade cell drawn with lines only: balcony tray standing proud of the wall.
  const balcony = (part, a, b, n, y, d = 0.14) => {
    const o = [n[0] * d, n[1] * d];
    part.line([[a[0], y, a[1]], [a[0] + o[0], y, a[1] + o[1]], [b[0] + o[0], y, b[1] + o[1]], [b[0], y, b[1]]]);
  };
  const windowQuad = (part, a, b, n, y, h) => {
    const o = [n[0] * 0.035, n[1] * 0.035];
    const A = [a[0] + o[0], a[1] + o[1]];
    const B = [b[0] + o[0], b[1] + o[1]];
    part.line([[A[0], y, A[1]], [B[0], y, B[1]], [B[0], y + h, B[1]], [A[0], y + h, A[1]]], { closed: true });
  };
  const car = (part, x, z, ry, edges = true) => {
    part.box(0.34, 0.1, 0.17, x, 0.03, z, { tone: 2, ry, edges });
    part.box(0.17, 0.07, 0.15, x, 0.13, z, { tone: 7, ry, edges: false });
  };

  /* ---------- ground: boundary, roads, water, lawns ---------- */
  const ground = make('ground', { width: 1.0, shadow: false });
  const site = [
    P(755, 85), P(1515, 52), P(1545, 400), P(1845, 358), P(1850, 640), P(1520, 692),
    P(1562, 925), P(1842, 862), P(1878, 1642), P(1258, 1612), P(700, 1575), P(690, 1150),
    P(48, 1130), P(48, 995), P(108, 495), P(248, 505), P(250, 408), P(298, 408),
    P(312, 270), P(755, 242),
  ];
  ring(ground, site, 0.012);
  // water bodies
  flat(ground, [P(792, 88), P(1515, 54), P(1522, 130), P(792, 130)], 0.02, 0, 6, true);
  flat(ground, [P(702, 1510), P(1068, 1515), P(1068, 1598), P(704, 1575)], 0.02, 0, 6, true);
  flat(ground, [P(1270, 1522), P(1524, 1525), P(1524, 1615), P(1270, 1610)], 0.02, 0, 6, true);
  // canal and the road in front of it
  ground.line([[X(565), 0.01, Z(1650)], [X(1878), 0.01, Z(1698)]]);
  ground.line([[X(560), 0.01, Z(1722)], [X(1900), 0.01, Z(1768)]]);
  flat(ground, [P(558, 1726), P(1902, 1772), P(1902, 1860), P(556, 1815)], 0.012, 0, 6, true);
  for (let i = 0; i < 19; i++) {
    const x = 640 + i * 66;
    ground.line([[X(x), 0.02, Z(1765 + i * 2.2)], [X(x + 28), 0.02, Z(1766 + i * 2.2)]]);
  }
  // entry road and the loop round the MIG cluster
  const loop = [
    P(1072, 1600), P(1076, 1340), P(1000, 1335), P(905, 1350), P(858, 1270), P(815, 1145), P(690, 1070),
    P(668, 935), P(700, 800), P(720, 720), P(885, 645), P(985, 525), P(1040, 488), P(1140, 540), P(1235, 505),
    P(1300, 570), P(1365, 720), P(1470, 810), P(1525, 880), P(1505, 1030), P(1470, 1100), P(1300, 1150),
    P(1200, 1250), P(1128, 1350), P(1122, 1600),
  ];
  ground.line(loop.map(at(0.015)));
  const inner = [
    P(742, 730), P(890, 668), P(1000, 545), P(1042, 512), P(1140, 566), P(1225, 530), P(1285, 590),
    P(1340, 728), P(1450, 822), P(1492, 890), P(1478, 1020), P(1450, 1075), P(1290, 1125), P(1180, 1232),
    P(1090, 1315), P(935, 1325), P(885, 1255), P(842, 1130), P(715, 1052), P(696, 935), P(722, 805),
  ];
  ground.line(inner.map(at(0.015)), { closed: true });
  // western roads
  ground.line([P(700, 800), P(755, 590), P(865, 345), P(1500, 330), P(1545, 405), P(1845, 360)].map(at(0.015)));
  ground.line([P(668, 935), P(615, 1105), P(110, 1085), P(60, 1040), P(120, 520), P(320, 505), P(330, 540),
    P(690, 535), P(765, 300), P(760, 135), P(1500, 130), P(1522, 275), P(850, 275)].map(at(0.015)));
  // eastern roads between the LIG blocks
  ground.line([P(1545, 925), P(1575, 1520), P(1878, 1548)].map(at(0.015)));
  ground.line([P(1580, 1090), P(1842, 1085)].map(at(0.015)));
  ground.line([P(1580, 1372), P(1860, 1380)].map(at(0.015)));
  ground.line([P(1520, 690), P(1850, 600)].map(at(0.015)));
  // the wide road along the east edge
  ground.line([P(1885, 215), P(1915, 1900)].map(at(0.01)));

  const green = make('green', { width: 0.85, shadow: true });
  // lawns between the clusters
  [
    [P(885, 680), P(925, 645), P(1018, 750), P(1000, 795), P(915, 790)],
    [P(1195, 835), P(1210, 750), P(1300, 708), P(1362, 788), P(1275, 855)],
    [P(822, 1040), P(890, 962), P(990, 975), P(975, 1085), P(880, 1128)],
    [P(1145, 1060), P(1170, 1020), P(1270, 1035), P(1295, 1108), P(1205, 1185)],
    [P(400, 828), P(622, 862), P(612, 925), P(392, 915)],
    [P(840, 345), P(1000, 345), P(945, 515), P(880, 650), P(775, 660)],
    [P(1215, 1400), P(1270, 1345), P(1262, 1610), P(1228, 1610)],
  ].forEach((poly) => flat(green, poly, 0.018, 0, 4));
  const tree = (px, py, r) => {
    const x = X(px), z = Z(py), h = r * (1.25 + rnd() * 0.25);
    green.geo(new THREE.IcosahedronGeometry(r, 1), new THREE.Matrix4().makeTranslation(x, h, z), { tone: 4, edges: false });
    const crown = [];
    for (let i = 0; i <= 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3;
      const rr = r * (1.02 + 0.14 * (i % 2));
      crown.push([x + Math.cos(a) * rr, h + Math.sin(a) * rr * 0.92, z + r * 0.35]);
    }
    green.line(crown);
    green.line([[x, 0, z], [x, h - r * 0.7, z]]);
  };
  [[1160, 1560], [1165, 1480], [1160, 1400], [1190, 1320], [1240, 1255], [1305, 1195], [1380, 1160], [1455, 1135],
    [1515, 1095], [1515, 1025], [1505, 975], [1548, 940], [1240, 1475], [1235, 1525], [1310, 1250], [1270, 1300]]
    .forEach(([x, y], i) => tree(x, y, i < 11 ? 0.42 : 0.26));
  [[800, 175], [815, 215], [1478, 180], [1490, 225], [885, 390], [890, 450], [930, 490], [1145, 505], [1185, 505],
    [1335, 545], [1375, 575], [1425, 575], [1450, 550], [1478, 487], [700, 520], [680, 540], [790, 345], [795, 280],
    [720, 1180], [765, 1190], [1020, 1390], [1045, 1450], [705, 845], [700, 1045]]
    .forEach(([x, y]) => tree(x, y, 0.27));
  for (let i = 0; i < 10; i++) tree(116 - i * 5.6, 508 + i * 57, 0.2);
  [[75, 1112], [115, 1118], [155, 1122], [198, 1124], [308, 398]].forEach(([x, y]) => tree(x, y, 0.2));

  /* ---------- row housing, two terraces along the north (m09) ---------- */
  const row = make('row', { width: 0.95, shadow: true });
  const rowUnit = (px0, py0, px1, py1, i) => {
    const x0 = X(px0), x1 = X(px1), z0 = Z(py0), z1 = Z(py1);
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    row.box(w * 0.96, 0.8, d, cx, 0, cz, { tone: i % 2 ? 1 : 0 });
    // the dark projecting box with its balcony, and the glass house on the terrace
    row.box(w * 0.5, 0.36, 0.12, cx + (i % 2 ? -1 : 1) * w * 0.2, 0.42, z1 + 0.05, { tone: 2 });
    row.box(w * 0.7, 0.28, d * 0.5, cx, 0.8, cz - d * 0.05, { tone: 7 });
    ring(row, rect(x0 + 0.02, z0, x1 - 0.02, z1), 0.4);
    ring(row, rect(x0 + 0.02, z0, x1 - 0.02, z1), 0.93);
  };
  for (let i = 0; i < 11; i++) rowUnit(845 + i * 55, 152, 900 + i * 55, 270, i);
  for (let i = 0; i < 9; i++) rowUnit(953 + i * 55, 348, 1008 + i * 55, 462, i);

  /* ---------- EWS and LIG walk-up bars (east) ---------- */
  const bar = (part, px0, py0, px1, py1, floors, tone) => {
    const x0 = X(px0), x1 = X(px1), z0 = Z(py0), z1 = Z(py1);
    const h = floors * FH, w = x1 - x0, d = z1 - z0;
    const poly = rect(x0, z0, x1, z1);
    part.box(w, h, d, (x0 + x1) / 2, 0, (z0 + z1) / 2, { tone });
    for (let f = 1; f < floors; f++) ring(part, poly, f * FH);
    part.box(w + 0.08, 0.1, d + 0.08, (x0 + x1) / 2, h, (z0 + z1) / 2, { tone: 0 });
    const long = w > d;
    const L = long ? w : d;
    const n = Math.max(3, Math.round(L / 0.5));
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n;
      for (let f = 0; f < floors; f++) {
        const y = f * FH + 0.13;
        if (long) {
          const x = x0 + s * w;
          windowQuad(part, [x - 0.1, z1], [x + 0.1, z1], [0, 1], y, 0.22);
        } else {
          const z = z0 + s * d;
          windowQuad(part, [x1, z + 0.1], [x1, z - 0.1], [1, 0], y, 0.22);
        }
      }
    }
    // stair heads
    [0.25, 0.75].forEach((s) => part.box(0.36, 0.28, 0.36, long ? x0 + s * w : (x0 + x1) / 2,
      h + 0.1, long ? (z0 + z1) / 2 : z0 + s * d, { tone: 2 }));
  };
  const ews = make('ews', { width: 1.05, shadow: true });
  bar(ews, 1368, 1195, 1548, 1278, 4, 1);
  bar(ews, 1305, 1302, 1540, 1388, 4, 1);
  bar(ews, 1286, 1416, 1522, 1500, 4, 1);

  const lig = make('lig', { width: 1.05, shadow: true });
  bar(lig, 1546, 968, 1835, 1042, 5, 8);
  bar(lig, 1600, 1110, 1700, 1350, 5, 8);
  bar(lig, 1736, 1110, 1838, 1345, 5, 8);
  bar(lig, 1622, 1398, 1858, 1492, 5, 8);

  /* ---------- MIG: four Y clusters round the plaza (m13, m14) ---------- */
  const mig = make('mig', { width: 1.1, shadow: true });
  const MIG_FLOORS = 18;
  const HW = 0.6, LEN = 1.92, NOTCH = 0.13, DEEP = 0.46;
  const yCluster = (cx, cz, a0) => {
    const poly = [];
    const wings = [0, 1, 2].map((k) => spin(cx, cz, a0 + (k * Math.PI * 2) / 3));
    wings.forEach((t) => {
      const r = HW * 0.577;
      poly.push(t(r, -HW), t(LEN, -HW), t(LEN, -NOTCH), t(LEN - DEEP, -NOTCH),
        t(LEN - DEEP, NOTCH), t(LEN, NOTCH), t(LEN, HW));
    });
    const top = STILT + MIG_FLOORS * FH;
    const half = STILT + 9 * FH;
    // brick below the trim, pale above
    mig.extrude(poly, half - STILT, 0, STILT, 0, { tone: 8 });
    mig.extrude(poly, top - half, 0, half, 0, { tone: 0 });
    for (let f = 1; f < MIG_FLOORS; f++) if (f !== 9) ring(mig, poly, STILT + f * FH);
    wings.forEach((t) => {
      // trim band and roof parapet, wing by wing
      const out = [t(0.36, -HW - 0.07), t(LEN + 0.07, -HW - 0.07), t(LEN + 0.07, HW + 0.07), t(0.36, HW + 0.07)];
      mig.line(out.map(at(half)));
      mig.line(out.map(at(top + 0.14)));
      for (let f = 0; f < MIG_FLOORS; f++) {
        const y = STILT + f * FH;
        [-1, 1].forEach((s) => {
          const n = [t(0, s)[0] - cx, t(0, s)[1] - cz];
          // projecting window on the flank
          windowQuad(mig, t(1.12, s * HW), t(1.5, s * HW), n, y + 0.12, 0.24);
          // balcony on the end of each flat
          balcony(mig, t(LEN, s * 0.2), t(LEN, s * 0.54), [t(1, 0)[0] - cx, t(1, 0)[1] - cz], y + 0.14);
        });
      }
      // stilt columns and parked cars
      [-HW + 0.06, HW - 0.06].forEach((v) => [0.75, 1.35, LEN - 0.08].forEach((u) => {
        const p = t(u, v);
        mig.box(0.07, STILT, 0.07, p[0], 0, p[1], { tone: 2, edges: false });
        mig.line([[p[0], 0, p[1]], [p[0], STILT, p[1]]]);
      }));
      [1.05, 1.65].forEach((u) => {
        const p = t(u, 0);
        car(mig, p[0], p[1], -Math.atan2(p[1] - cz, p[0] - cx) + Math.PI / 2);
      });
    });
    // lift and stair core, rising above the roof
    mig.cyl(0.36, 0.36, STILT, 6, cx, 0, cz, { tone: 2 });
    mig.cyl(0.42, 0.42, 0.62, 6, cx, top, cz, { tone: 1 });
    mig.box(0.62, 0.07, 0.62, cx, top + 0.62, cz, { tone: 2 });
  };
  const MIG_AT = [
    { p: P(1125, 690), a: Math.PI * 0.55 },
    { p: P(868, 882), a: 0.07 },
    { p: P(1312, 968), a: Math.PI + 0.12 },
    { p: P(1060, 1142), a: -Math.PI * 0.48 },
  ];
  MIG_AT.forEach(({ p, a }) => yCluster(p[0], p[1], a));

  /* ---------- HIG: three H plan towers (west, m11, m12) ---------- */
  const hig = make('hig', { width: 1.15, shadow: true });
  const HIG_FLOORS = 24;
  const HIG_TOP = STILT + HIG_FLOORS * FH;
  const HIG_AT = [P(255, 692), P(532, 690), P(268, 955)];
  const hTower = ([cx, cz]) => {
    const local = [
      [-1.42, -1.36], [-0.4, -1.36], [-0.4, -0.4], [0.4, -0.4], [0.4, -1.36], [1.42, -1.36],
      [1.42, -0.26], [1.14, -0.26], [1.14, 0.26], [1.42, 0.26], [1.42, 1.36], [0.4, 1.36],
      [0.4, 0.4], [-0.4, 0.4], [-0.4, 1.36], [-1.42, 1.36], [-1.42, 0.26], [-1.14, 0.26],
      [-1.14, -0.26], [-1.42, -0.26],
    ];
    const poly = local.map(([x, z]) => [cx + x, cz + z]);
    hig.extrude(poly, HIG_TOP - STILT, 0, STILT, 0, { tone: 0 });
    for (let f = 1; f < HIG_FLOORS; f++) ring(hig, poly, STILT + f * FH);
    // the black bays that run the full height
    const h = HIG_TOP - STILT;
    [-1, 1].forEach((s) => {
      hig.box(0.26, h, 0.04, cx + s * 1.16, STILT, cz + 1.37, { tone: 2 });
      hig.box(0.26, h, 0.04, cx + s * 1.16, STILT, cz - 1.37, { tone: 2, edges: false });
      hig.box(0.04, h, 0.22, cx + s * 1.43, STILT, cz + 0.42, { tone: 2 });
      hig.box(0.04, h, 0.22, cx + s * 1.43, STILT, cz - 0.42, { tone: 2 });
      // tall window mullions
      [0.54, 0.72, 0.9].forEach((x) => hig.line([[cx + s * x, STILT, cz + 1.375], [cx + s * x, HIG_TOP, cz + 1.375]]));
      [0.72, 1.06].forEach((z) => hig.line([[cx + s * 1.425, STILT, cz + z], [cx + s * 1.425, HIG_TOP, cz + z]]));
    });
    hig.box(0.42, h, 0.04, cx, STILT, cz + 0.41, { tone: 7 });
    for (let f = 0; f < HIG_FLOORS; f++) {
      const y = STILT + f * FH + 0.15;
      [-1, 1].forEach((s) => {
        balcony(hig, [cx + s * 0.44, cz + 1.36], [cx + s * 1.02, cz + 1.36], [0, 1], y, 0.17);
        balcony(hig, [cx + s * 1.42, cz + 0.56], [cx + s * 1.42, cz + 1.24], [s, 0], y, 0.17);
      });
    }
    // roof slab, parapet rail and lift room
    [[-0.91, 0], [0.91, 0]].forEach(([x]) => hig.box(1.18, 0.12, 2.9, cx + x, HIG_TOP, cz, { tone: 0 }));
    hig.box(0.8, 0.12, 0.86, cx, HIG_TOP, cz, { tone: 0 });
    hig.box(0.86, 0.66, 0.66, cx, HIG_TOP + 0.12, cz, { tone: 1 });
    hig.box(1.02, 0.08, 0.82, cx, HIG_TOP + 0.78, cz, { tone: 2 });
    [-1, 1].forEach((s) => ring(hig, rect(cx + s * 0.91 - 0.56, cz - 1.42, cx + s * 0.91 + 0.56, cz + 1.42), HIG_TOP + 0.34));
    // stilt floor: columns, core and cars
    [-1.34, -0.48, 0.48, 1.34].forEach((x) => [-1.28, -0.34, 0.34, 1.28].forEach((z) => {
      hig.line([[cx + x, 0, cz + z], [cx + x, STILT, cz + z]]);
      hig.line([[cx + x + 0.05, 0, cz + z], [cx + x + 0.05, STILT, cz + z]]);
    }));
    hig.box(0.8, STILT, 0.8, cx, 0, cz, { tone: 2 });
    [-1, 1].forEach((s) => [-0.85, 0, 0.85].forEach((z) => car(hig, cx + s * 0.9, cz + z, 0)));
  };
  HIG_AT.forEach(hTower);

  /* ---------- clubhouse with its two angled roof planes and pool (m15) ---------- */
  const club = make('club', { width: 1.2, shadow: true });
  const CL = P(540, 998);
  {
    const [cx, cz] = CL;
    const W = 1.9, D = 2.2, H = 1.5;
    const poly = [[-W / 2, -D / 2], [W / 2 - 0.2, -D / 2], [W / 2, D / 2 - 0.3], [W / 2 - 0.1, D / 2], [-W / 2, D / 2]]
      .map(([x, z]) => [cx + x, cz + z]);
    club.extrude(poly, H, 0, 0, 0, { tone: 0 });
    ring(club, poly, H / 2);
    // dark blank slabs and the Club House pylon
    club.box(0.4, H + 0.5, 0.16, cx - 0.14, 0, cz + D / 2 + 0.02, { tone: 2 });
    club.box(0.16, H * 0.92, 0.7, cx - W / 2 - 0.03, 0, cz + 0.25, { tone: 2 });
    club.box(0.5, H * 0.45, 0.3, cx + W / 2 - 0.2, 0, cz - D / 2 - 0.05, { tone: 2 });
    // ochre portal round the entrance, leaning a touch
    club.beam([cx + 0.3, 0, cz + D / 2 + 0.16], [cx + 0.24, H + 0.28, cz + D / 2 + 0.16], 0.09, 0.3, { tone: 5 });
    club.beam([cx + 0.72, 0, cz + D / 2 + 0.16], [cx + 0.78, H + 0.28, cz + D / 2 + 0.16], 0.09, 0.3, { tone: 5 });
    club.beam([cx + 0.2, H + 0.3, cz + D / 2 + 0.16], [cx + 0.82, H + 0.3, cz + D / 2 + 0.16], 0.3, 0.07, { tone: 5 });
    [[-0.82, -0.44, 0.12, 0.5], [-0.82, -0.44, 0.88, 0.45], [0.4, 0.66, 0.02, 0.55], [0.4, 0.66, 0.9, 0.42]].forEach(([a, b, y, h]) => {
      windowQuad(club, [cx + a, cz + D / 2], [cx + b, cz + D / 2], [0, 1], y, h);
      windowQuad(club, [cx + a + 0.04, cz + D / 2], [cx + b - 0.04, cz + D / 2], [0, 1], y + 0.04, h - 0.08);
    });
    // terrace: deck, pool, baby pool, planting strip, rail
    club.box(W * 0.9, 0.05, D * 0.92, cx - 0.04, H, cz, { tone: 1 });
    club.box(0.62, 0.05, 1.25, cx + 0.04, H + 0.05, cz - 0.2, { tone: 6 });
    club.box(0.42, 0.05, 0.32, cx + 0.04, H + 0.05, cz + 0.66, { tone: 6 });
    club.box(0.2, 0.07, D * 0.8, cx - W / 2 + 0.22, H + 0.05, cz + 0.06, { tone: 4 });
    ring(club, poly, H + 0.27);
    poly.forEach((p) => club.line([[p[0], H, p[1]], [p[0], H + 0.27, p[1]]]));
    // the two roof planes: skewed in plan, tilted against each other
    const roof = (pts) => {
      const top = pts.map(([x, y, z]) => new THREE.Vector3(cx + x, y, cz + z));
      const v = top.concat(top.map((p) => p.clone().setY(p.y - 0.08)));
      const idx = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(idx.flatMap((i) => [v[i].x, v[i].y, v[i].z]), 3));
      g.computeVertexNormals();
      club.geo(g, null, { tone: 5 });
    };
    roof([[-1.48, 2.72, -1.2], [-0.34, 2.34, -1.5], [-0.3, 2.34, 0.82], [-1.34, 2.72, 1.12]]);
    roof([[0.22, 2.12, -0.9], [1.34, 2.56, -1.22], [1.42, 2.56, 1.3], [0.18, 2.12, 1.62]]);
    [[-1.0, -0.9, 2.5], [-0.92, -0.78, 2.47], [-1.0, 0.7, 2.5], [0.86, -0.7, 2.3], [0.9, 0.95, 2.3], [0.99, 1.02, 2.34]].forEach(([x, z, h]) =>
      club.line([[cx + x, H * 0.4, cz + z], [cx + x, h, cz + z]]));
    // basketball court beside it
    club.extrude(prect(372, 918, 468, 1078), 0.03, 0, 0, 0, { tone: 6 });
    club.line([[X(372), 0.05, Z(998)], [X(468), 0.05, Z(998)]]);
    club.circle(0.25, X(420), 0.05, Z(998), { axis: 'y' });
    [930, 1066].forEach((py) => {
      club.line([[X(420), 0, Z(py)], [X(420), 0.6, Z(py)]]);
      club.circle(0.1, X(420), 0.56, Z(py) + (py < 998 ? 0.12 : -0.12), { axis: 'y' });
    });
  }

  /* ---------- multi storey car park, banquet hall, services ---------- */
  const annex = make('annex', { width: 0.95, shadow: true });
  {
    const car6 = prect(336, 296, 690, 512);
    for (let f = 0; f < 6; f++) annex.extrude(car6, 0.07, 0, f * 0.34 + 0.3, 0, { tone: 0 });
    for (let i = 0; i <= 6; i++) [300, 508].forEach((py) =>
      annex.line([[X(340 + i * 58), 0, Z(py)], [X(340 + i * 58), 2.07, Z(py)]]));
    annex.cyl(0.62, 0.62, 2.07, 14, X(700), 0, Z(385), { tone: 1 });
    for (let f = 1; f < 6; f++) annex.circle(0.63, X(700), f * 0.34 + 0.02, Z(385), { axis: 'y' });
    // banquet hall wedge with its round tables drawn on the roof
    const hall = [P(708, 1250), P(772, 1250), P(905, 1432), P(1035, 1435), P(1035, 1495), P(708, 1492)];
    annex.extrude(hall, 0.52, 0, 0, 0, { tone: 8 });
    ring(annex, hall, 0.26);
    [[725, 1305], [752, 1332], [722, 1370], [765, 1380], [795, 1345], [722, 1415], [765, 1430], [805, 1418],
      [845, 1400], [785, 1470], [842, 1470], [890, 1468]].forEach(([x, y]) => annex.circle(0.11, X(x), 0.53, Z(y), { axis: 'y' }));
    annex.extrude(prect(1650, 478, 1810, 585), 0.6, 0, 0, 0, { tone: 8 }); // substation
    annex.extrude(prect(262, 415, 318, 505), 0.3, 0, 0, 0, { tone: 4 }); // STP
    [[668, 700], [712, 752]].forEach(([a, b]) => annex.extrude(prect(a, 282, b, 310), 0.5, 0, 0, 0, { tone: 8 }));
    // informal shopping stalls
    [[1540, 515, 0.45], [1450, 655, 0.3], [1545, 585, -0.2]].forEach(([x, y, r]) =>
      annex.box(0.75, 0.34, 0.45, X(x), 0, Z(y), { tone: 1, ry: r }));
  }

  /* ---------- central plaza, the gazebo from the courtyard view, gate ---------- */
  const plaza = make('plaza', { width: 1.0, shadow: true });
  const PZ = P(1085, 912);
  {
    const [cx, cz] = PZ;
    plaza.extrude(prect(1035, 866, 1135, 958), 0.03, 0, 0, 0, { tone: 4 });
    [0.34, 0.52, 0.68].forEach((r) => plaza.circle(r, cx, 0.045, cz, { axis: 'y' }));
    plaza.cyl(0.4, 0.44, 0.1, 10, cx, 0, cz, { tone: 0 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      plaza.cyl(0.028, 0.035, 0.56, 5, cx + Math.cos(a) * 0.31, 0.1, cz + Math.sin(a) * 0.31, { tone: 0 });
    }
    plaza.cyl(0.38, 0.38, 0.09, 10, cx, 0.66, cz, { tone: 0 });
    plaza.geo(new THREE.SphereGeometry(0.34, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.Matrix4().makeTranslation(cx, 0.75, cz), { tone: 7, angle: 30 });
    plaza.line([[cx, 1.08, cz], [cx, 1.24, cz]]);
    // entry gate and boundary wall on the canal road
    [1062, 1134].forEach((px) => plaza.box(0.22, 0.72, 0.22, X(px), 0, Z(1598), { tone: 1 }));
    for (let i = 0; i < 5; i++) plaza.line([[X(1062), 0.14 + i * 0.11, Z(1598)], [X(1134), 0.14 + i * 0.11, Z(1598)]]);
    plaza.beam([X(705), 0.14, Z(1600)], [X(1050), 0.14, Z(1603)], 0.08, 0.28, { tone: 0 });
    plaza.beam([X(1146), 0.14, Z(1603)], [X(1868), 0.14, Z(1630)], 0.08, 0.28, { tone: 0 });
  }

  /* ---------- the passer-by and the line his eye takes over the roofs ---------- */
  const EYE = [13.0, 0.95, 9.0];
  const walker = make('walker', { width: 1.5, shadow: true });
  {
    const [x, , z] = EYE;
    walker.cyl(0.11, 0.16, 0.52, 7, x, 0.26, z, { tone: 3 });
    walker.line([[x - 0.1, 0, z], [x, 0.3, z], [x + 0.1, 0, z]]);
    walker.geo(new THREE.IcosahedronGeometry(0.14, 1), new THREE.Matrix4().makeTranslation(x, 0.95, z), { tone: 3, edges: false });
    walker.circle(0.145, x, 0.95, z, { axis: 'z' });
  }
  // over the EWS roofs, then MIG, then HIG: the rising arrow of the concept sketch
  const route = [
    EYE,
    [X(1470), 3.0, Z(1340)],
    [X(1330), 3.1, Z(1300)],
    [X(1150), STILT + 18 * FH + 1.5, Z(1100)],
    [X(880), STILT + 18 * FH + 1.7, Z(900)],
    [X(540), HIG_TOP + 1.9, Z(720)],
    [X(170), HIG_TOP + 2.1, Z(690)],
  ];
  const legs = [];
  for (let i = 0; i < route.length - 1; i++) {
    const a = new THREE.Vector3(...route[i]);
    const b = new THREE.Vector3(...route[i + 1]);
    legs.push({ a, b });
  }
  const sight = make('sight', { width: 1.6, shadow: false });
  legs.forEach((l, i) => {
    sight.beam(l.a.toArray(), l.b.toArray(), 0.11, 0.11, { tone: 3 });
    if (i === legs.length - 1) {
      const d = l.b.clone().sub(l.a).normalize();
      const side = new THREE.Vector3(0, 1, 0).cross(d).normalize();
      const up = d.clone().cross(side).normalize();
      const base = l.b.clone().addScaledVector(d, -0.7);
      [side, up].forEach((v) => {
        sight.beam(l.b.toArray(), base.clone().addScaledVector(v, 0.36).toArray(), 0.1, 0.1, { tone: 3 });
        sight.beam(l.b.toArray(), base.clone().addScaledVector(v, -0.36).toArray(), 0.1, 0.1, { tone: 3 });
      });
    }
  });
  // thin sight rays from the eye to each roof step
  [[X(1548), 2.3, Z(1280)], [X(1312), STILT + 18 * FH, Z(968)], [X(532), HIG_TOP, Z(760)]].forEach((t) => {
    const along = (f) => [0, 1, 2].map((j) => lerp(EYE[j], t[j], f));
    for (let k = 0; k < 26; k += 2) sight.line([along(k / 26), along((k + 1) / 26)]);
  });

  Object.values(parts).forEach((part) => {
    part.build();
    group.add(part.group);
  });

  /* ---------- motion ---------- */
  // class order for the stepped rise: EWS, LIG, MIG, HIG
  const RISE = { ews: 0, row: 0, lig: 1, annex: 1, plaza: 1, green: 1, walker: 0, mig: 2, club: 2, hig: 3 };
  const BUILD_ORDER = ['ground', 'plaza', 'green', 'row', 'annex', 'ews', 'lig', 'club', 'mig', 'hig'];

  function update({ p = 0, enter = 1 }) {
    const squash = smooth(0.05, 0.15, p);
    const plan = smooth(0.74, 0.96, p);
    BUILD_ORDER.forEach((name, i) => {
      const part = parts[name];
      const a = i * 0.045;
      part.draw = smooth(a, a + 0.42, enter);
      part.fill = smooth(a + 0.3, a + 0.58, enter);
      let sy = 1;
      let tint = 0;
      if (name !== 'ground' && name !== 'green') {
        const k = RISE[name];
        const r = smooth(0.165 + k * 0.038, 0.215 + k * 0.038, p);
        sy = p < 0.155 ? 1 - 0.975 * squash : 0.025 + 0.975 * r;
        sy *= lerp(1, name === 'hig' || name === 'mig' ? 0.16 : 0.45, plan);
        if (name === 'ews' || name === 'lig' || name === 'mig' || name === 'hig') tint = Math.sin(Math.PI * r) * 0.55;
      }
      part.group.scale.y = Math.max(0.02, sy);
      part.tint = tint;
    });
    // central plaza and clubhouse are called out on the third beat
    const call = smooth(0.54, 0.64, p) * (1 - smooth(0.74, 0.82, p));
    parts.club.tint = Math.max(parts.club.tint, call * 0.5);
    parts.plaza.tint = call * 0.5;
    // open the MIG towers a little so the plaza behind can be read
    parts.mig.ghost = call * 0.25;

    const look = smooth(0.46, 0.64, p) * (1 - smooth(0.76, 0.86, p));
    parts.sight.draw = look;
    parts.sight.fill = smooth(0.25, 0.8, look);
    parts.sight.tint = 1;
    parts.sight.group.visible = look > 0.002;
    const w = smooth(0.42, 0.5, p) * (1 - smooth(0.78, 0.86, p));
    parts.walker.draw = w;
    parts.walker.fill = w;
    parts.walker.group.visible = w > 0.002;
  }
  update({ p: 0, enter: 1 });

  const roofY = (floors) => STILT + floors * FH;
  return {
    group,
    cams: [
      // street level, looking up
      { p: 0, pos: [8.5, 1.1, 31], look: [-0.6, 6.4, 0], fov: 38 },
      // the stepped skyline, seen as in the concept elevation
      { p: 0.33, pos: [13, 17, 45], look: [0, 4.4, 0], fov: 33 },
      // the passer-by's view from the eastern road
      { p: 0.67, pos: [23, 7.5, 38], look: [1.2, 6.2, 1], fov: 37 },
      // site plan, north up
      { p: 1, pos: [0, 72, 9], look: [0, 0, 0.9], fov: 23 },
    ],
    labels: [
      { text: 'EWS', part: 'ews', at: [X(1420), 4 * FH + 0.3, Z(1470)], show: [0.22, 0.42], side: 'right' },
      { text: 'LIG', part: 'lig', at: [X(1790), 5 * FH + 0.3, Z(1150)], show: [0.25, 0.42], side: 'right' },
      { text: 'MIG', part: 'mig', at: [X(1125), roofY(18) + 0.8, Z(690)], show: [0.28, 0.42], side: 'right' },
      { text: 'HIG', part: 'hig', at: [X(255), HIG_TOP + 0.9, Z(692)], show: [0.31, 0.42], side: 'left' },
      { text: 'Clubhouse', part: 'club', at: [CL[0] - 0.9, 2.7, CL[1] + 0.4], show: [0.57, 0.76], side: 'left' },
      { text: 'Central plaza', part: 'plaza', at: [PZ[0], 1.2, PZ[1]], show: [0.57, 0.76], side: 'right' },
    ],
    update,
  };
}
