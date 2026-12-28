// Scroll to chapter mapping (ENGINE). Heights are measured from the DOM; this table only says
// which section drives which p range, and where the camera rests under reduced motion.
export const KEYS = ['opening', 'parkview', 'babylon', 'technical', 'hiraeth', 'visual', 'twin', 'about', 'contact'];
// vh is used only without a DOM and for mist stand-ins; beats are the text beats at q
const tri = [0.18, 0.5, 0.82];
export const TABLE = [
  { id: 'top', key: 'opening', p0: 0, p1: 0.2, vh: 160, beats: [0.3] },
  { id: 'projects', key: 'opening', p0: 0.2, p1: 0.38, vh: 170, beats: [0.5] },
  { id: 'project-bahaus', key: 'opening', p0: 0.38, p1: 1, vh: 380, beats: [0.3, 0.6, 0.86] },
  { id: 'project-parkview', key: 'parkview', p0: 0, p1: 1, vh: 380, beats: tri },
  { id: 'project-babylon', key: 'babylon', p0: 0, p1: 1, vh: 380, beats: tri },
  { id: 'technical', key: 'technical', p0: 0, p1: 1, vh: 300, beats: [0.2, 0.5, 0.8] },
  { id: 'project-hiraeth', key: 'hiraeth', p0: 0, p1: 1, vh: 380, beats: [0.18, 0.5, 0.8] },
  { id: 'visual', key: 'visual', p0: 0, p1: 1, vh: 480, beats: [0.1, 0.26, 0.42, 0.58, 0.74, 0.9] },
  { id: 'project-twin', key: 'twin', p0: 0, p1: 1, vh: 460, beats: [0.15, 0.38, 0.62, 0.85] },
  { id: 'about', key: 'about', p0: 0, p1: 1, vh: 420, beats: [0.16, 0.4, 0.64, 0.86] },
  { id: 'contact', key: 'contact', p0: 0, p1: 1, vh: 200, beats: [0.4, 1] },
];
export const OVERLAP = 0.6; // of the screen height, centred on each chapter border
const BLEND = { 'babylon>technical': 'sweep', 'technical>hiraeth': 'radial' };

const clamp01 = (t) => Math.min(1, Math.max(0, t));
// piecewise linear through [c, p] points
function along(pts, x, from = 0, to = 1) {
  if (x <= pts[0][from]) return pts[0][to];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (x <= b[from]) return a[to] + (b[to] - a[to]) * (x - a[from]) / (b[from] - a[from] || 1);
  }
  return pts[pts.length - 1][to];
}

export function createTimeline(keys = KEYS) {
  const rows = TABLE.filter((r) => keys.includes(r.key));
  let secs = [], chapters = [];
  const root = document.documentElement;
  const cut = { from: '', to: '', u: 0, pFrom: 1, pTo: 0, type: 'fade' };
  const tl = {
    maxC: 1,
    minC: 0,
    measure() {
      const V = innerHeight, half = OVERLAP * V / 2;
      secs = [];
      rows.forEach((r, n) => {
        const el = document.getElementById(r.id);
        if (!el || !el.offsetHeight) return;
        secs.push({ ...r, index: n, el, T: el.getBoundingClientRect().top + scrollY, H: el.offsetHeight });
      });
      secs.sort((a, b) => a.T - b.T);
      tl.maxC = Math.max(V / 2 + 1, root.scrollHeight - V / 2);
      tl.minC = V / 2;
      chapters = [];
      for (const s of secs) {
        let c = chapters[chapters.length - 1];
        if (!c || c.key !== s.key) chapters.push(c = { key: s.key, list: [] });
        c.list.push(s);
      }
      // each chapter runs from 0 at the start of its overlap to 1 at the end of the next one;
      // section boundaries and the first and last text beat stay exactly at p = q
      chapters.forEach((c, i) => {
        const first = c.list[0], last = c.list[c.list.length - 1];
        const start = i ? first.T - half : first.T;
        const end = i < chapters.length - 1 ? last.T + last.H + half : Math.min(last.T + last.H, tl.maxC);
        const at = (s, q) => [s.T + s.H * q, s.p0 + (s.p1 - s.p0) * q];
        const pts = [[start, 0], at(first, first.beats[0])];
        for (const s of c.list.slice(1)) pts.push(at(s, 0));
        const lastBeat = [...last.beats].reverse().find((q) => last.T + last.H * q < end - 1);
        if (lastBeat !== undefined) pts.push(at(last, lastBeat));
        pts.push([end, 1]);
        c.pts = pts.sort((a, b) => a[0] - b[0]).filter((x, n, all) => !n || (x[0] > all[n - 1][0] && x[1] >= all[n - 1][1]));
      });
    },
    get sections() { return secs; },
    get chapters() { return chapters; },
    centre: () => scrollY + innerHeight / 2,
    // c (document px at mid screen) -> { sec, q, key, p, cut }
    at(c, out = {}) {
      let s = secs[0];
      for (let i = 1; i < secs.length && c >= secs[i].T; i++) s = secs[i];
      const n = chapters.findIndex((x) => x.key === s.key), ch = chapters[n];
      out.sec = s; out.q = clamp01((c - s.T) / s.H); out.key = s.key; out.p = along(ch.pts, c);
      out.cut = null;
      const half = OVERLAP * innerHeight / 2;
      for (let i = Math.max(1, n); i <= n + 1 && i < chapters.length; i++) {
        const border = chapters[i].list[0].T;
        if (Math.abs(c - border) >= half) continue;
        const a = chapters[i - 1], b = chapters[i];
        cut.from = a.key; cut.to = b.key; cut.u = (c - border + half) / (2 * half);
        cut.pFrom = along(a.pts, c); cut.pTo = along(b.pts, c);
        cut.type = BLEND[`${a.key}>${b.key}`] || 'fade';
        out.cut = cut;
      }
      return out;
    },
    // where to scroll for chapter p
    cFor(key, p) {
      const ch = chapters.find((x) => x.key === key);
      return ch ? along(ch.pts, p, 1, 0) : 0;
    },
    // the scroll position u of the way through the cut into chapter `key`
    cForCut(key, u) {
      const ch = chapters.find((x) => x.key === key);
      return ch.list[0].T + (u - 0.5) * OVERLAP * innerHeight;
    },
    // nearest resting point, for reduced motion
    beat(c) {
      let best = c, d = Infinity;
      for (const s of secs) for (const q of s.beats) {
        const b = Math.min(s.T + s.H * q, tl.maxC);
        if (Math.abs(b - c) < d) { d = Math.abs(b - c); best = b; }
      }
      return best;
    },
  };
  return tl;
}

export const vhOf = (key) => TABLE.filter((r) => r.key === key).reduce((s, r) => s + r.vh, 0) || 400;
