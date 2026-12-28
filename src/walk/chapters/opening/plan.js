// The Bahaus drawings from sheet m17, retraced as vectors: the exhibition block ground floor under the
// nave, then the academic block and the triangular site on the campus. Points are [x, z] in walk space.

// Exhibition block: a long hall, two rows of columns, a stair core at the far end (sheet pixels, 4x).
export function hallPlan() {
  const X = (px) => (px - 167) * 0.047, Z = (py) => -4.5 - (py - 25) * 0.11;
  const lines = [];
  const L = (...p) => lines.push(p.map(([x, y]) => [X(x), Z(y)]));
  const sq = (x, y, r = 3.4) => L([x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r], [x - r, y - r]);
  for (const y of [30, 78, 125, 172, 215, 262, 310]) { sq(95, y); sq(239, y); }
  L([78, 25], [78, 390]); L([256, 25], [256, 390]); L([82, 29], [82, 386]); L([252, 29], [252, 386]);
  for (const y of [54, 101, 148, 238, 286]) { L([92, y], [98, y]); L([236, y], [242, y]); }
  L([150, 186], [196, 186]);
  L([135, 335], [210, 335], [210, 388], [135, 388], [135, 335]);
  L([155, 345], [190, 345], [190, 378], [155, 378], [155, 345]);
  L([78, 390], [113, 390]); L([135, 390], [205, 390]); L([227, 390], [256, 390]);
  return lines.sort((a, b) => Math.max(...b.map((q) => q[1])) - Math.max(...a.map((q) => q[1])));
}

// Academic block ground floor (sheet crop pixels, 5x), turned so its length runs across the view.
export function academicPlan() {
  const X = (px, py) => -15 + (py - 480) * 0.0185, Z = (px) => -58.5 + (px - 345) * 0.019;
  const lines = [];
  const L = (...p) => lines.push(p.map(([x, y]) => [X(x, y), Z(x)]));
  const R = (x0, y0, x1, y1) => L([x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]);
  R(215, 14, 372, 165); R(372, 14, 478, 165); R(165, 115, 268, 218); R(165, 220, 268, 322); R(165, 325, 268, 395);
  R(322, 222, 372, 340); R(330, 340, 362, 378); R(424, 172, 532, 270); R(424, 272, 532, 378); R(424, 380, 532, 532);
  R(320, 425, 378, 535); R(112, 425, 222, 532); L([112, 478], [222, 478]); L([168, 425], [168, 532]);
  R(112, 540, 215, 640); L([112, 590], [215, 590]); R(216, 582, 336, 638); R(336, 590, 366, 630);
  R(5, 685, 165, 945); R(165, 690, 268, 795); R(268, 690, 372, 795); R(372, 690, 532, 795);
  R(5, 840, 165, 945); L([532, 440], [635, 480], [635, 640], [532, 690]);
  return lines;
}

// The triangular site of m17 with its row of trees and the drive.
export function sitePlan() {
  const tri = [[[-3, -112], [-38, -52], [15, -52], [-3, -112]], [[-4.5, -108], [-35, -53.5]]];
  for (let i = 1; i < 16; i++) {
    const t = i / 16, x = -3 - 31 * t, z = -110 + 57 * t;
    tri.push(Array.from({ length: 9 }, (_, k) => [x + Math.cos(k / 8 * 6.283) * 0.7, z + Math.sin(k / 8 * 6.283) * 0.7]));
  }
  tri.push([[1.5, -52], [1.5, -66], [4, -72], [15, -74]], [[-1.5, -52], [-1.5, -68], [2, -76], [14, -77]]);
  return tri;
}
