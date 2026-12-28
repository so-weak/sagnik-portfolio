// PARKVIEW LIVING, Sonarpur, Kolkata (sheets m07 to m15). A steel pier slides off the stepped skyline
// seen from the street (m07), up past lived-in balconies, the clubhouse pool and the plaza, and down
// to the red brick base of a tower, which is the first picture of The Babylon.
import * as THREE from 'three';
import { FH, BAY, box, plane, paint, makeModules, railTexture, createMaterials } from './parkview/facade.js';
import * as S from './parkview/site.js';
import { pierMaterial } from '../pier.js';

const { X, Z, P, STILT, WING } = S;
const DEG = Math.PI / 180;

// the picture we end on: brick at the foot of the right-hand block, the south face of its west wing
const END = (() => {
  const c = S.MIG[3].p, a = S.MIG[3].a;
  const d = [Math.cos(a), Math.sin(a)], r = [-d[1], d[0]];
  const n = [-r[0], -r[1]];
  const at = (u, out, y) => [c[0] + d[0] * u + n[0] * (WING.HW + out), y, c[1] + d[1] * u + n[1] * (WING.HW + out)];
  return { c, d, n, at, u: 12 };
})();

const tick = () => new Promise((r) => setTimeout(r, 0));

export default {
  key: 'parkview',
  async build(ctx) {
    const { kit } = ctx;
    const { smooth, clamp, lerp, rand } = kit;
    const low = ctx.quality === 'low';
    const rnd = rand(946);
    const group = new THREE.Group(); group.name = 'parkview';
    const life = ctx.life || {};
    const lifeOn = (fn, ...a) => { if (life[fn]) life[fn](...a); };

    const F = createMaterials(ctx);
    const rail = railTexture();
    const mkSet = (clip) => ({
      red: F.surface({ map: 'brick_d', tint: 0xb07a68, size: 1.15, mean: 0.11, contrast: 0.55, clip }),
      beige: F.surface({ map: 'plaster_d', tint: 0xaca092, size: 3, mean: 0.27, contrast: 0.7, clip }),
      white: F.surface({ map: 'plaster_d', tint: 0xc9c5ba, size: 3, mean: 0.27, contrast: 0.5, clip, vary: 0.04 }),
      dwall: F.surface({ map: 'plaster_d', tint: 0x2c2b2b, size: 3, mean: 0.27, contrast: 0.6, clip }),
      trim: F.surface({ map: 'concrete_d', tint: 0xc4bdae, size: 2, mean: 0.11, contrast: 0.3, clip, vary: 0.03, gathers: true }),
      metal: F.flat({ color: 0x1d1c1c, rough: 0.45, metal: 0.5, clip }),
      glass: F.glass({ clip }),
      rail: F.flat({ color: 0x17181a, rough: 0.5, metal: 0.4, map: rail, double: true, clip }),
      ac: F.flat({ color: 0xaaa89f, rough: 0.55, clip }),
      cloth: F.flat({ color: 0xffffff, rough: 0.95, double: true, clip }),
      leaf: null,
    });
    const tower = mkSet(STILT - 0.12), lowSet = mkSet(-100);

    /* ---------- plants: a card of many small leaves ---------- */
    const leafTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d'), R = rand(3);
      for (let i = 0; i < 260; i++) {
        const a = R() * 6.283, rr = Math.sqrt(R()) * 112, x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr;
        const l = 120 + R() * 135;
        g.fillStyle = `rgb(${l * 0.86},${l},${l * 0.7})`;
        g.save(); g.translate(x, y); g.rotate(R() * 6.283);
        g.beginPath(); g.ellipse(0, 0, 13 + R() * 7, 4.5 + R() * 3, 0, 0, 6.283); g.fill(); g.restore();
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      return t;
    })();
    const leafMat = (color, sway) => {
      const m = new THREE.MeshStandardMaterial({ map: leafTex, color, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 });
      lifeOn('sway', m, sway);
      return m;
    };
    const treeLeaf = leafMat(0x66753f, { amount: 0.16, stiffness: 0.5, base: -3, scale: 5 });
    const potLeaf = leafMat(0x5f7238, { amount: 0.035, stiffness: 0.4, base: 0.15, scale: 0.8 });
    // a clump of crossed cards; normals point away from the middle so light rounds it
    const clump = (n, radius, card, seed, squash = 1) => {
      const R = rand(seed), list = [];
      for (let i = 0; i < n; i++) {
        const g = new THREE.PlaneGeometry(card, card);
        const th = R() * 6.283, ph = Math.acos(2 * R() - 1), rr = Math.cbrt(R()) * radius;
        const o = new THREE.Vector3(Math.sin(ph) * Math.cos(th) * rr, Math.cos(ph) * rr * squash, Math.sin(ph) * Math.sin(th) * rr);
        g.rotateX((R() - 0.5) * 2.4); g.rotateY(R() * 6.283); g.translate(o.x, o.y, o.z);
        const nv = o.clone().normalize().multiplyScalar(0.8); nv.y += 0.5; nv.normalize();
        const na = g.attributes.normal;
        for (let j = 0; j < na.count; j++) na.setXYZ(j, nv.x, nv.y, nv.z);
        list.push(g);
      }
      return kit.merge(list);
    };

    const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const mat4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(v.set(x, y, z), q.setFromAxisAngle(Y, ry), s.set(sx, sy, sz));
    const inst = (parent, geo, material, list, shadow = true) => {
      if (!list.length) return null;
      const m = kit.instances(geo, material, list);
      m.castShadow = shadow;
      parent.add(m);
      return m;
    };

    /* ---------- facade modules ---------- */
    const MOD = makeModules();
    const geo = {};
    for (const [name, parts] of Object.entries(MOD)) {
      geo[name] = {};
      for (const [part, list] of Object.entries(parts)) geo[name][part] = list.length > 1 ? kit.merge(list) : list[0];
    }
    const acGeo = kit.merge([box(0.8, 0.55, 0.3, 0, 0, 0.17, 1), plane(0.5, 0.42, -0.08, 0, 0.323, 0.35)]);
    const clothGeo = paint(new THREE.PlaneGeometry(1, 1, 3, 4).translate(0, -0.5, 0).toNonIndexed(), 1);
    const grilleGeo = kit.merge([
      ...Array.from({ length: 9 }, (_, i) => plane(0.022, 1.55, -0.76 + i * 0.19, 1.625, 0.03, 0.9)),
      ...[0.95, 1.62, 2.3].map((y) => plane(1.72, 0.03, 0, y, 0.035, 0.9)),
    ]);
    const potGeo = kit.merge([box(0.45, 0.3, 0.3, 0, 0.15, 0, 0.8)]);
    const bushGeo = clump(8, 0.3, 0.55, 11).translate(0, 0.55, 0);
    const potMat = F.flat({ color: 0x5d3a2c, rough: 0.9, clip: -100 });
    const CLOTH = [0x8c3f33, 0xd5cfc0, 0x3f5d66, 0xb7893c, 0x77807a, 0x9d9a94].map((c) => new THREE.Color(c));

    // A collection of modules for one building, turned into instanced meshes.
    function builder(set, wall, rich = 1) {
      const lists = new Map(), ac = [], cloth = [], clothCol = [], pots = [], grilles = [];
      const push = (mod, part, m) => {
        const k = mod + '/' + part;
        if (!lists.has(k)) lists.set(k, []);
        lists.get(k).push(m);
      };
      const local = new THREE.Matrix4();
      return {
        // one storey piece: centre of the module on the wall line, outward normal (nx, nz)
        put(mod, x, y, z, nx, nz, width, surf) {
          const ry = Math.atan2(nx, nz);
          const m = mat4(x, y, z, ry, width / BAY);
          for (const part of Object.keys(geo[mod])) push(mod, part === 'wall' ? 'wall:' + (surf || wall) : part, m);
          const r = rnd();
          const extra = (list, dx, dy, dz, sx = 1, sy = 1) => list.push(local.copy(m).multiply(mat4(dx * BAY / width, dy, dz, 0, sx * BAY / width, sy)).clone());
          if (mod === 'win' && rnd() < 0.14 * rich) extra(grilles, 0, 0, 0);
          if ((mod === 'win' || mod === 'tall') && r < 0.34) extra(ac, rnd() < 0.5 ? -1.22 : 1.22, 0.85 + rnd() * 0.3, 0.02, 0.9);
          if (mod === 'balc' || mod === 'hbalc') {
            if (r < (mod === 'balc' ? 0.5 : 0.35) * rich) {
              const n = 1 + (rnd() * 3 | 0);
              for (let i = 0; i < n; i++) extra(pots, -1.1 + i * 0.5 + rnd() * 0.3, mod === 'balc' ? 0.1 : 0.12, 0.72, 0.8 + rnd() * 0.4, 0.8 + rnd() * 0.7);
            }
            if (mod === 'balc' && rnd() < 0.3 * rich) {
              let at = -0.9 + rnd() * 0.3;
              const n = 2 + (rnd() * 3 | 0);
              for (let i = 0; i < n && at < 1.1; i++) {
                const w = 0.3 + rnd() * 0.4;
                extra(cloth, at + w / 2, 1.13, 1.1, w, 0.45 + rnd() * 0.6);
                clothCol.push(CLOTH[rnd() * CLOTH.length | 0]);
                at += w + 0.08;
              }
            }
          }
        },
        finish(parent, detail = true) {
          for (const [k, list] of lists) {
            const [mod, part] = k.split('/');
            const [p, surf] = part.split(':');
            const m = inst(parent, geo[mod][p], set[surf || p], list, p === 'trim' && rich > 1);
            if (m && p === 'rail') m.receiveShadow = false;
          }
          if (!detail) return;
          inst(parent, acGeo, set.ac, ac, false);
          inst(parent, grilleGeo, set.metal, grilles, false);
          const c = inst(parent, clothGeo, set.cloth, cloth, false);
          if (c) { clothCol.forEach((col, i) => c.setColorAt(i, col)); c.instanceColor.needsUpdate = true; }
          inst(parent, potGeo, potMat, pots, false);
          inst(parent, bushGeo, potLeaf, pots, false);
        },
      };
    }
    lifeOn('cloth', tower.cloth, { pin: 'top' });

    // fill a wall run from a to b (world xz) with modules, on every floor
    function run(B, a, b, n, floors, y0, mods, surfAt) {
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      let at = 0;
      const widths = [];
      const total = mods.reduce((t, m) => t + (m[1] || BAY), 0);
      for (const [mod, w] of mods) widths.push([mod, ((w || BAY) / total) * len]);
      for (const [mod, w] of widths) {
        const t = (at + w / 2) / len;
        for (let f = 0; f < floors; f++) B.put(mod, a[0] + dx * t, y0 + f * FH, a[1] + dz * t, n[0], n[1], w, surfAt && surfAt(f));
        at += w;
      }
    }
    // modules to fill a length with one kind
    const many = (mod, len, w = BAY) => Array.from({ length: Math.max(1, Math.round(len / w)) }, () => [mod]);

    const roofing = F.surface({ map: 'concrete_d', tint: 0x77736b, size: 4, mean: 0.11, contrast: 0.7, vary: 0.02 });
    const tankGeo = paint(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 10).translate(0, 0.75, 0).toNonIndexed(), 1);

    /* ---------- MIG: the red brick star ---------- */
    const piersAt = [];
    const columnGeo = paint(new THREE.BoxGeometry(0.7, STILT, 0.7).translate(0, STILT / 2, 0).toNonIndexed(), (x, y) => (y < 0.1 ? 0.6 : 1));
    const steel = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.38, metalness: 0.65, vertexColors: true });
    if (ctx.mats) { try { const m = await ctx.mats.get('steelblack'); steel.map = m.map; steel.normalMap = m.normalMap; steel.roughnessMap = m.roughnessMap; } catch (e) { /* own steel */ } }
    const footGeo = paint(new THREE.BoxGeometry(0.92, 0.12, 0.92).translate(0, 0.06, 0).toNonIndexed(), 0.7);

    const roofSlab = (poly, y, material, t = 0.35) => {
      const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p[0], -p[1])));
      let g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false });
      g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
      g = g.index ? g.toNonIndexed() : g;
      return new THREE.Mesh(paint(g, 1), material);
    };
    const parapet = (list, a, b, y) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      list.trim.push(mat4((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, Math.atan2(-dz, dx), l + 0.2));
    };
    const parGeo = box(1, 1.05, 0.22, 0, 0.55, 0, 1);
    const unit = box(1, 1, 1, 0, 0.5, 0, 1);

    let sideB = null, sideG = null, firstG = null;
    for (let k = 0; k < S.MIG.length; k++) {
      const { p: c, a: a0 } = S.MIG[k];
      // the two side blocks rise together and are drawn together
      const g = k === 3 ? sideG : new THREE.Group();
      if (k < 3) group.add(g);
      const B = k === 3 ? sideB : builder(tower, 'red', k === 0 ? 2.3 : k === 2 ? 1.2 : 1);
      if (k === 2) { sideB = B; sideG = g; }
      if (k === 0) firstG = g;
      const top = STILT + S.MIG_FLOORS * FH;
      const surf = (f) => (f < 9 ? 'red' : 'beige');
      const deck = new THREE.Group(); group.add(deck);
      const par = { trim: [] };
      for (let w = 0; w < 3; w++) {
        const a = a0 + (w * Math.PI * 2) / 3;
        const d = [Math.cos(a), Math.sin(a)], r = [-d[1], d[0]];
        const t = (u, vv) => [c[0] + d[0] * u + r[0] * vv, c[1] + d[1] * u + r[1] * vv];
        const { HW, LEN, NOTCH, DEEP } = WING;
        const r0 = HW * 0.577;
        for (const side of [-1, 1]) {
          const n = [r[0] * side, r[1] * side];
          run(B, t(r0, side * HW), t(LEN, side * HW), n, S.MIG_FLOORS, STILT, [['win'], ['bay'], ['balc'], ['win'], ['bay']], surf);
          run(B, t(LEN, side * NOTCH), t(LEN, side * HW), d, S.MIG_FLOORS, STILT, side > 0 ? [['panel', 1.75], ['balc']] : [['balc'], ['panel', 1.75]], surf);
          run(B, t(LEN - DEEP, side * NOTCH), t(LEN, side * NOTCH), [-n[0], -n[1]], S.MIG_FLOORS, STILT, [['win', 3.4], ['panel', 1.7]], surf);
          parapet(par, t(r0, side * HW), t(LEN, side * HW), top);
          parapet(par, t(LEN, side * NOTCH), t(LEN, side * HW), top);
        }
        run(B, t(LEN - DEEP, -NOTCH), t(LEN - DEEP, NOTCH), d, S.MIG_FLOORS, STILT, [['win', 2.9]], surf);
        const out = [t(r0 * 0.4, -HW), t(LEN, -HW), t(LEN, HW), t(r0 * 0.4, HW)];
        // the trim that halves the building, and the roof
        for (const [yy, th, over] of [[STILT + 9 * FH - 0.2, 0.42, 0.5], [top, 0.28, 0.45], [STILT - 0.34, 0.34, 0.1]]) {
          const poly = [t(r0 * 0.4, -HW - over), t(LEN + over, -HW - over), t(LEN + over, HW + over), t(r0 * 0.4, HW + over)];
          if (yy < STILT) deck.add(roofSlab(poly, yy, lowSet.trim, th)); // the transfer slab rides up the piers
          else g.add(roofSlab(poly, yy + w * 0.005, tower.trim, th));
        }
        // stilt columns under each wing
        for (const u of [6, 12.5, 19.5]) for (const vv of [-HW + 0.6, HW - 0.6]) {
          if (k === 3 && w === 0 && vv < 0) continue; // the brick wall stands here
          piersAt.push({ p: t(u, vv), ry: -a, b: k });
        }
      }
      const tanks = [];
      for (let w = 0; w < 3; w++) for (const [u, vv] of [[9, -3], [9, -1.2], [15, 3.2]]) {
        const a = a0 + (w * Math.PI * 2) / 3;
        tanks.push(mat4(c[0] + Math.cos(a) * u - Math.sin(a) * vv, top + 0.3, c[1] + Math.sin(a) * u + Math.cos(a) * vv));
      }
      inst(g, tankGeo, tower.dwall, tanks, false);
      inst(g, parGeo, tower.trim, par.trim);
      // lift and stair core, above the roof
      const core = new THREE.CylinderGeometry(4.2, 4.2, S.MIG_FLOORS * FH + 3.4, 6).toNonIndexed();
      core.translate(c[0], STILT + (S.MIG_FLOORS * FH + 3.4) / 2, c[1]);
      g.add(new THREE.Mesh(paint(core, 0.9), tower.beige));
      const cap = new THREE.Mesh(unit, tower.dwall);
      cap.position.set(c[0], top + 3.4, c[1]); cap.scale.set(9, 0.45, 9); g.add(cap);
      // ground core: concrete, with a dark lobby
      const lobby = new THREE.CylinderGeometry(3.4, 3.4, STILT, 6).toNonIndexed();
      lobby.translate(c[0], STILT / 2, c[1]);
      const lm = new THREE.Mesh(paint(lobby, (x, y) => (y > STILT - 0.6 ? 0.45 : 0.85)), lowSet.beige);
      lm.receiveShadow = true; deck.add(lm);
      if (k !== 2) B.finish(g);
            await tick();
    }

    /* ---------- HIG: white and black H towers, standing off to the west ---------- */
    const hg = new THREE.Group(); group.add(hg); 
    const hB = builder(tower, 'white');
    for (let k = 0; k < S.HIG.length; k++) {
      const { p: c } = S.HIG[k];
      const g = hg, B = hB;
      const pl = S.H_PLAN.map(([x, z]) => [c[0] + x, c[1] + z]);
      const par = { trim: [] };
      for (let i = 0; i < pl.length; i++) {
        const a = pl[i], b = pl[(i + 1) % pl.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
        const n = [dz / l, -dx / l];
        let mods;
        const la = S.H_PLAN[i], lb = S.H_PLAN[(i + 1) % pl.length];
        const outer = Math.abs((la[0] + lb[0]) / 2) > 7 && (Math.abs(la[1] + lb[1]) / 2 > 14 || Math.abs(la[0] + lb[0]) / 2 > 14);
        if (outer) {
          const cornerFirst = Math.abs(la[0]) + Math.abs(la[1]) > Math.abs(lb[0]) + Math.abs(lb[1]);
          mods = cornerFirst ? [['dark', 2.4], ['hbalc'], ['hbalc'], ['tall', 2.4]] : [['tall', 2.4], ['hbalc'], ['hbalc'], ['dark', 2.4]];
        } else if (l < 3.5) mods = [['dark', l]];
        else mods = many('tall', l);
        run(B, a, b, n, S.HIG_FLOORS, STILT, mods);
        parapet(par, a, b, STILT + S.HIG_FLOORS * FH);
      }
      const top = STILT + S.HIG_FLOORS * FH;
      g.add(roofSlab(pl, top, tower.trim, 0.3));
      g.add(roofSlab(pl, STILT - 0.3, lowSet.trim, 0.3));
      inst(g, parGeo, tower.trim, par.trim);
      for (const [w, h, d, y, m] of [[9, 4.4, 8, top, tower.white], [11, 0.4, 10, top + 4.4, tower.dwall]]) {
        const b = new THREE.Mesh(unit, m); b.position.set(c[0], y, c[1]); b.scale.set(w, h, d); g.add(b);
      }
      for (const x of [-14, -5, 5, 14]) for (const z of [-13, -4, 4, 13]) piersAt.push({ p: [c[0] + x, c[1] + z], ry: 0, b: 4 + k });
      await tick();
    }
    hB.finish(hg, false);
    
    /* ---------- EWS and LIG walk-ups ---------- */
    for (const half of [0, 1]) {
      const g = new THREE.Group(); group.add(g);
      const B = builder(lowSet, half ? 'red' : 'beige');
      const lowPar = { trim: [] }, lowTanks = [];
      const bars = half ? S.BARS.slice(3) : S.BARS.slice(0, 3);
      for (const [px0, py0, px1, py1, floors] of bars) {
        const x0 = X(px0), x1 = X(px1), z0 = Z(py0), z1 = Z(py1);
        const runs = [[[x0, z1], [x1, z1], [0, 1]], [[x1, z0], [x0, z0], [0, -1]], [[x1, z1], [x1, z0], [1, 0]], [[x0, z0], [x0, z1], [-1, 0]]];
        for (const [a, b, n] of runs) {
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          run(B, a, b, n, floors, 0.4, many('win', l, 3.6));
        }
        const ry = 0.4 + floors * FH;
        g.add(roofSlab([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], ry, roofing, 0.2));
        for (const [a, b] of runs) parapet(lowPar, a, b, ry);
        for (let i = 0; i < 4; i++) {
          const long = x1 - x0 > z1 - z0, t = 0.1 + i * 0.22 + rnd() * 0.1;
          lowTanks.push(mat4(long ? lerp(x0, x1, t) : lerp(x0, x1, 0.3 + rnd() * 0.4), ry + 0.2, long ? lerp(z0, z1, 0.3 + rnd() * 0.4) : lerp(z0, z1, t), 0, 1, 0.8 + rnd() * 0.5, 1));
        }
        g.add(roofSlab([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0, lowSet.dwall, 0.42));
        for (const sx of [0.25, 0.75]) {
          const h = new THREE.Mesh(unit, lowSet.beige);
          const long = x1 - x0 > z1 - z0;
          h.position.set(long ? lerp(x0, x1, sx) : (x0 + x1) / 2, floors * FH + 0.8, long ? (z0 + z1) / 2 : lerp(z0, z1, sx));
          h.scale.set(3.4, 2.4, 3.4); g.add(h);
        }
      }
      B.finish(g, false);
      inst(g, parGeo, lowSet.trim, lowPar.trim, false);
      inst(g, tankGeo, lowSet.metal, lowTanks, false);
    }
    await tick();

    /* ---------- row housing (m09, m10): white and timber boxes, black pergolas ---------- */
    {
      const g = new THREE.Group(); group.add(g);
      const timber = F.surface({ map: 'timber_d', tint: 0xa8794f, size: 1.6, mean: 0.14, contrast: 0.6 });
      const white = [], wood = [], steelL = [], glassL = [], par = [], leaves = [];
      for (let i = 0; i < S.ROWS.length; i++) {
        const [px0, py0, px1, py1] = S.ROWS[i];
        const x0 = X(px0), x1 = X(px1), z0 = Z(py0), z1 = Z(py1), cx = (x0 + x1) / 2, w = x1 - x0 - 0.25, d = z1 - z0;
        wood.push(mat4(cx, 0, (z0 + z1) / 2 - 0.6, 0, w, 3.1, d - 1.2));
        white.push(mat4(cx, 3.1, (z0 + z1) / 2 - 0.4, 0, w, 3.3, d - 0.8));
        const sx = i % 2 ? -1 : 1;
        // the timber-lined box with its balcony
        for (const dx of [-1, 1]) wood.push(mat4(cx + sx * 1.3 + dx * 2.0, 3.2, z1 + 0.2, 0, 0.3, 3.1, 1.3));
        wood.push(mat4(cx + sx * 1.3, 6.0, z1 + 0.2, 0, 4.3, 0.3, 1.3));
        white.push(mat4(cx + sx * 1.3, 3.0, z1 + 0.25, 0, 4.4, 0.25, 1.4));
        glassL.push(mat4(cx + sx * 1.3, 4.55, z1 - 0.38, 0, 3.0, 2.5));
        glassL.push(mat4(cx - sx * 2.2, 4.8, z1 - 0.38, 0, 1.5, 1.4));
        glassL.push(mat4(cx - sx * 1.4, 1.35, z1 - 1.18, 0, 3.4, 2.4));
        for (let j = 0; j <= 14; j++) steelL.push(mat4(cx + sx * 1.3 - 1.8 + j * 0.257, 3.25, z1 + 0.85, 0, 0.04, 1.0, 0.04));
        steelL.push(mat4(cx + sx * 1.3, 4.25, z1 + 0.85, 0, 3.7, 0.07, 0.07));
        for (let j = 0; j <= 4; j++) for (const zz of [z0 + 1, z1 - 1.5]) steelL.push(mat4(x0 + 0.3 + (j * (w - 0.6)) / 4, 6.4, zz, 0, 0.1, 2.7, 0.1));
        for (let j = 0; j <= 7; j++) steelL.push(mat4(cx, 9.1, z0 + 1 + (j * (d - 2.5)) / 7, 0, w - 0.4, 0.09, 0.12));
        for (let j = 0; j < 7; j++) leaves.push(mat4(x0 + 0.8 + j * ((w - 1.6) / 6), 6.2, z1 - 0.9, j, 1.6, 1.2, 1.4));
      }
      const gl = plane(1, 1, 0, 0, 0, 1);
      inst(g, unit, timber, wood);
      inst(g, unit, lowSet.white, white);
      inst(g, unit, lowSet.metal, steelL, false);
      inst(g, gl, lowSet.glass, glassL, false);
      inst(g, bushGeo, potLeaf, leaves, false);
    }

    /* ---------- multi storey car park, at the north-west ---------- */
    {
      const g = new THREE.Group(); group.add(g);
      const [a, b] = S.CARPARK;
      const slabs = [], cols = [];
      const w = b[0] - a[0], d = b[1] - a[1];
      for (let f = 1; f <= 6; f++) {
        slabs.push(mat4((a[0] + b[0]) / 2, f * 3, (a[1] + b[1]) / 2, 0, w, 0.35, d));
        slabs.push(mat4((a[0] + b[0]) / 2, f * 3 + 0.35, b[1], 0, w, 0.8, 0.2));
      }
      for (let i = 0; i <= 8; i++) for (const z of [a[1] + 0.3, (a[1] + b[1]) / 2, b[1] - 0.5]) cols.push(mat4(a[0] + 0.3 + (i * (w - 0.6)) / 8, 0, z, 0, 0.5, 18, 0.5));
      inst(g, unit, lowSet.trim, slabs);
      inst(g, unit, lowSet.dwall, cols, false);
    }
    await tick();

    /* ---------- clubhouse (m15): two tilted roof planes over a terrace pool ---------- */
    const water = new THREE.MeshStandardMaterial({ color: 0x1f5f66, roughness: 0.05, metalness: 0.15, envMapIntensity: 2.2 });
    lifeOn('ripples', water);
    const club = new THREE.Group(); group.add(club);
    const [clx, clz] = S.CLUB;
    {
      const g = club; g.position.set(clx, 0, clz);
      const white = [], dark = [], tan = [], metal = [], glassL = [], rails = [], steelPosts = [], tile = [], leaves = [];
      const bx = (list, x, y, z, w, h, d, ry = 0) => list.push(mat4(x, y, z, ry, w, h, d));
      const T = 7.6;
      // the body, two floors, with deep openings on the south and east fronts
      bx(white, 0, 0, -0.6, 17.4, T - 0.3, 18.2);
      for (const y of [0, 3.65]) {
        for (const x of [-7.4, -2.6, 2.6, 7.4]) bx(white, x + 1.6, y, 9, 1.3, 3.3, 1.1);
        bx(white, 0, y + 3.3, 9, 18.6, 0.36, 1.2);
        for (const x of [-7.6, -3.2, 6.6]) glassL.push(mat4(x, y + 1.85, 8.6, 0, 3.2, 2.7));
        for (let z = -7; z <= 6; z += 4.3) {
          glassL.push(mat4(8.75, y + 1.85, z, Math.PI / 2, 3.0, 2.3));
          bx(white, 8.8, y, z + 2.15, 0.45, 3.4, 1.2);
        }
        bx(white, 8.8, y + 3.3, -0.6, 0.6, 0.36, 18.4);
      }
      for (const x of [-7.6, -3.2, 6.6]) for (const y of [0.5, 4.15]) for (const dx of [-1.6, 0, 1.6]) bx(metal, x + dx, y, 8.75, 0.09, 2.75, 0.09);
      // the dark blank pylon and slabs
      bx(dark, -0.4, 0, 9.9, 3.6, T + 2.6, 1.0);
      bx(dark, -9.2, 0, 2.2, 1.0, T - 0.4, 6.6);
      bx(dark, 7.6, 0, -9.6, 4.2, 4, 2.4);
      // the leaning portal in ochre round the door
      tan.push(new THREE.Matrix4().compose(new THREE.Vector3(2.0, 4.4, 10.3), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.035), new THREE.Vector3(0.45, 9.4, 1.5)).multiply(mat4(0, -0.5, 0)));
      tan.push(new THREE.Matrix4().compose(new THREE.Vector3(4.9, 4.4, 10.3), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.045), new THREE.Vector3(0.45, 9.4, 1.5)).multiply(mat4(0, -0.5, 0)));
      bx(tan, 3.45, 9.0, 10.3, 3.9, 0.35, 1.5);
      bx(dark, 3.45, 0, 9.55, 2.0, 2.9, 0.1);
      // terrace: tiled deck round the pool, baby pool, planting
      const PX0 = -3.4, PX1 = 3.6, PZ0 = -6.5, PZ1 = 4.5;
      bx(tile, (-9 + PX0) / 2, T - 0.3, -0.5, PX0 + 9, 0.55, 19.6);
      bx(tile, (9 + PX1) / 2, T - 0.3, -0.5, 9 - PX1, 0.55, 19.6);
      bx(tile, 0.1, T - 0.3, (-10.3 + PZ0) / 2, 7, 0.55, PZ0 + 10.3);
      bx(tile, 0.1, T - 0.3, (9.3 + PZ1) / 2, 7, 0.55, 9.3 - PZ1);
      bx(dark, 0.1, T - 0.6, -1, 7, 0.3, 11);
      bx(white, 0.1, T + 0.2, 1.4, 7, 0.1, 0.35);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(PX1 - PX0, PZ1 - PZ0, 1, 1).rotateX(-Math.PI / 2), water);
      pool.position.set((PX0 + PX1) / 2, T + 0.12, (PZ0 + PZ1) / 2); pool.receiveShadow = false; g.add(pool);
      bx(white, PX0, T + 0.2, (PZ0 + PZ1) / 2, 0.3, 0.12, PZ1 - PZ0);
      bx(white, PX1, T + 0.2, (PZ0 + PZ1) / 2, 0.3, 0.12, PZ1 - PZ0);
      bx(white, 0.1, T + 0.2, PZ0, 7, 0.12, 0.3); bx(white, 0.1, T + 0.2, PZ1, 7, 0.12, 0.3);
      bx(dark, -7.9, T + 0.25, 1, 1.4, 0.55, 13);
      for (let i = 0; i < 9; i++) leaves.push(mat4(-7.9, T + 0.65, -5 + i * 1.5, i * 1.7, 2, 1.7, 2));
      // glass-and-steel rail round the terrace
      for (const [x, z, ry, l] of [[0, 9.3, 0, 18], [0, -10.3, 0, 18], [9, -0.5, Math.PI / 2, 19.6], [-9, -0.5, Math.PI / 2, 19.6]]) {
        rails.push(mat4(x, T + 0.75, z, ry, l, 1.0));
        bx(metal, x, T + 1.24, z, ry ? 0.07 : l, 0.07, ry ? l : 0.07);
      }
      // stair head
      bx(white, -5.6, T, -6.8, 5, 3, 5); bx(dark, -5.6, T + 0.1, -4.25, 1.3, 2.2, 0.1);
      // two roof planes on thin posts, skewed in plan and tilted against each other
      const roofMat = F.surface({ map: 'concrete_d', tint: 0xa89364, size: 3.5, mean: 0.11, contrast: 0.8, vary: 0.02, rough: 0.5 });
      const soffit = F.surface({ map: 'timber_d', tint: 0xb4865a, size: 1.6, mean: 0.14, contrast: 0.6, double: true });
      const roof = (c) => {
        const t = c.map(([x, y, z]) => [x, y, z]), b = c.map(([x, y, z]) => [x, y - 0.3, z]);
        const tri = (list, p0, p1, p2) => list.push(...p0, ...p1, ...p2);
        const top = [], bot = [], edge = [];
        tri(top, t[0], t[2], t[1]); tri(top, t[0], t[3], t[2]);
        tri(bot, b[0], b[1], b[2]); tri(bot, b[0], b[2], b[3]);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(edge, t[i], t[j], b[j]); tri(edge, t[i], b[j], b[i]); }
        for (const [arr, m] of [[top, roofMat], [bot, soffit], [edge, roofMat]]) {
          const gg = new THREE.BufferGeometry();
          gg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
          gg.computeVertexNormals(); paint(gg, 1);
          const mesh = new THREE.Mesh(gg, m); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
        }
      };
      const seams = [];
      const seam = (c) => {
        const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1);
        for (let i = 0; i <= 12; i++) {
          a.set(...c[0]).lerp(mid.set(...c[1]), i / 12); b.set(...c[3]).lerp(mid.set(...c[2]), i / 12);
          const edge = i === 0 || i === 12, len = a.distanceTo(b);
          mid.copy(a).add(b).multiplyScalar(0.5).y += edge ? -0.1 : 0.04;
          seams.push(new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromUnitVectors(z, b.sub(a).normalize()), new THREE.Vector3(edge ? 0.16 : 0.07, edge ? 0.34 : 0.08, len)));
        }
      };
      seam([[-13.5, 13.9, -10.5], [-3.4, 11.3, -13], [-2.9, 11.3, 7.5], [-12.5, 13.9, 10.2]]);
      seam([[2.2, 10.9, -8], [12.2, 13.4, -11], [13, 13.4, 12], [1.9, 10.9, 14.5]]);
      inst(g, box(1, 1, 1, 0, 0, 0, 0.55), roofMat, seams, false);
      roof([[-13.5, 13.9, -10.5], [-3.4, 11.3, -13], [-2.9, 11.3, 7.5], [-12.5, 13.9, 10.2]]);
      roof([[2.2, 10.9, -8], [12.2, 13.4, -11], [13, 13.4, 12], [1.9, 10.9, 14.5]]);
      for (const [x, z, h] of [[-9, -8, 12.7], [-8.4, -7, 12.55], [-8.7, 6, 12.6], [-8.1, 7, 12.45], [7.6, -6, 12.2], [8, 7, 12.3], [8.7, 8, 12.45], [9.1, 9, 12.55]]) steelPosts.push(mat4(x, T, z, 0, 0.16, h - T, 0.16));
      const gl = plane(1, 1, 0, 0, 0, 1);
      inst(g, unit, lowSet.white, white);
      inst(g, unit, lowSet.dwall, dark);
      inst(g, unit, F.surface({ map: 'timber_d', tint: 0xc08c48, size: 1.6, mean: 0.14, contrast: 0.45 }), tan);
      inst(g, unit, lowSet.metal, metal, false);
      inst(g, unit, lowSet.metal, steelPosts);
      inst(g, unit, F.surface({ map: 'paving_d', tint: 0xa79f90, size: 2.4, mean: 0.13, contrast: 0.45 }), tile);
      inst(g, gl, lowSet.glass, glassL, false);
      inst(g, gl, F.flat({ color: 0x22262a, rough: 0.35, metal: 0.5, map: rail, double: true }), rails, false);
      inst(g, bushGeo, potLeaf, leaves);
      // loungers with side tables, and planters between them, round the water
      const teak = [], cushion = [], planter = [], green2 = [];
      const D = T + 0.25; // top of the deck tiles
      const lounger = (x, z, dir) => { // dir: which way the feet point along x
        bx(teak, x, D + 0.18, z, 1.75, 0.1, 0.72);
        for (const dx of [-0.75, 0.75]) for (const dz of [-0.3, 0.3]) bx(teak, x + dx, D, z + dz, 0.08, 0.2, 0.08);
        bx(cushion, x + dir * 0.2, D + 0.28, z, 1.3, 0.1, 0.64);
        cushion.push(new THREE.Matrix4().compose(new THREE.Vector3(x - dir * 0.66, D + 0.52, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -dir * 0.95), new THREE.Vector3(0.68, 0.1, 0.64)).multiply(mat4(0, -0.5, 0)));
      };
      for (const z of [-4.6, -3.2, -0.6, 0.8, 3.4]) lounger(5.4, z, -1);
      for (const z of [-2.4, -1.0, 1.8]) lounger(-5.2, z, 1);
      for (const z of [-3.9, 0.1, 2.3]) bx(teak, 5.8, D, z, 0.4, 0.45, 0.4);
      const bed = (x, z, w, d) => {
        bx(planter, x, D, z, w, 0.42, d);
        const n = Math.round(Math.max(w, d) / 0.55);
        for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5, k = 0.9 + rnd() * 0.7; green2.push(mat4(x + (w > d ? t * w : 0), D + 0.22 - 0.3 * k, z + (w > d ? 0 : t * d), rnd() * 6.3, k, k, k)); }
      };
      bed(8.3, -0.5, 0.8, 17); bed(1, -9.5, 11, 0.8); bed(5.6, 7.6, 4.6, 0.8); bed(-5.6, -3.9, 4.6, 0.6);
      bx(dark, -4.6, D, -4.27, 1.1, 2.1, 0.06);
      // palms in tubs at the far corners of the water
      for (const [x, z] of [[4.4, -8], [7.2, -7.2], [-2.6, -8.3]]) {
        bx(planter, x, D, z, 0.8, 0.6, 0.8); bx(teak, x, D + 0.6, z, 0.14, 1.5, 0.14);
        for (const [dy, k] of [[1.75, 1.9], [2.25, 1.4]]) green2.push(mat4(x, D + dy - 0.55 * k, z, rnd() * 6.3, k, k, k));
      }
      inst(g, unit, F.surface({ map: 'timber_d', tint: 0x9a7450, size: 1.6, mean: 0.14, contrast: 0.45 }), teak);
      inst(g, unit, new THREE.MeshStandardMaterial({ color: 0xc9c0ae, roughness: 0.95 }), cushion);
      inst(g, unit, new THREE.MeshStandardMaterial({ color: 0x4a3b30, roughness: 0.9 }), planter);
      inst(g, bushGeo, potLeaf, green2);
      // basketball court beside it
      const court = new THREE.Mesh(new THREE.PlaneGeometry(14, 23).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3d4f49, roughness: 0.92 }));
      court.position.set(X(420) - clx, 0.035, Z(998) - clz); court.receiveShadow = true; g.add(court);
      const lines = [], cx0 = court.position.x, cz0 = court.position.z;
      for (const x of [-6.4, 6.4]) bx(lines, cx0 + x, 0.04, cz0, 0.09, 0.006, 21.4);
      for (const z of [-10.7, -4.8, 0, 4.8, 10.7]) bx(lines, cx0, 0.04, cz0 + z, 12.8, 0.006, 0.09);
      // paving joints in the ground about the clubhouse
      const joints = [];
      for (let x = -11; x <= 25; x += 2.4) bx(joints, x, 0.022, 3, 0.07, 0.006, 40);
      for (let z = -17; z <= 23; z += 2.4) bx(joints, 7, 0.022, z, 36, 0.006, 0.07);
      // planting beds against the walls and round the paving, and small trees in them
      const earth = [], shrubs = [], stems = [], heads = [];
      const gbed = (x, z, w, d) => {
        bx(earth, x, 0, z, w, 0.3, d);
        const n = Math.round((w * d) / 0.7);
        for (let i = 0; i < n; i++) { const k = 0.8 + rnd() * 1.1; shrubs.push(mat4(x + (rnd() - 0.5) * (w - 0.6), 0.25 - 0.4 * k, z + (rnd() - 0.5) * (d - 0.6), rnd() * 6.3, k * 1.2, k, k * 1.2)); }
      };
      gbed(12.5, -1, 3, 18); gbed(-10.6, 14, 2, 8); gbed(3, 17, 13, 3); gbed(19, 8, 4, 9); gbed(18, -13, 8, 4); gbed(-2, -15, 12, 3);
      for (const [x, z, k] of [[12.5, -8, 1], [12.6, -1, 0.85], [12.4, 6, 1.1], [1, 17, 0.9], [7.5, 17, 1], [19, 6, 1.15], [19, 11, 0.9], [17, -13, 1], [-6, -15, 1.1], [1, -15, 0.9]]) {
        stems.push(mat4(x, 0, z, 0, 0.18 * k, 2.6 * k, 0.18 * k));
        heads.push(mat4(x, 3.3 * k, z, rnd() * 6.3, k, k, k));
      }
      inst(g, unit, new THREE.MeshStandardMaterial({ color: 0xc8c6bc, roughness: 0.8 }), lines, false);
      inst(g, unit, new THREE.MeshStandardMaterial({ color: 0x4d4a42, roughness: 0.9 }), joints, false);
      inst(g, unit, new THREE.MeshStandardMaterial({ color: 0x3b3227, roughness: 1 }), earth, false);
      inst(g, bushGeo, potLeaf, shrubs, false);
      inst(g, unit, new THREE.MeshStandardMaterial({ color: 0x3d3128, roughness: 0.95 }), stems, false);
      inst(g, clump(low ? 110 : 190, 1.5, 0.6, 63, 0.8), treeLeaf, heads);
    }

    /* ---------- central plaza: the white domed pavilion of m14 ---------- */
    const [plx, plz] = S.PLAZA;
    {
      const g = new THREE.Group(); g.position.set(plx, 0, plz); group.add(g);
      const stone = F.surface({ map: 'stone_d', tint: 0xe0dbcf, size: 1.4, mean: 0.2, contrast: 0.3, vary: 0 });
      const lathe = (pts, y = 0) => {
        const l = new THREE.LatheGeometry(pts.map(([r, yy]) => new THREE.Vector2(r, yy + y)), 28).toNonIndexed();
        const m = new THREE.Mesh(paint(l, 1), stone); m.castShadow = m.receiveShadow = true; g.add(m); return m;
      };
      lathe([[3.6, 0], [3.6, 0.22], [3.25, 0.22], [3.25, 0.45], [2.9, 0.45], [2.9, 0.62], [0, 0.62]]);
      lathe([[2.75, 4.0], [2.95, 4.05], [2.95, 4.5], [2.7, 4.55], [2.55, 4.7], [2.45, 5.1], [2.1, 5.75], [1.45, 6.25], [0.7, 6.52], [0.22, 6.6], [0.25, 6.85], [0.08, 7.0], [0, 7.25]]);
      lathe([[0, 4.0], [2.75, 4.0]]);
      const col = new THREE.LatheGeometry([[0.26, 0], [0.26, 0.18], [0.18, 0.26], [0.17, 1.6], [0.14, 3.1], [0.2, 3.18], [0.27, 3.38]].map(([r, y]) => new THREE.Vector2(r, y)), 10).toNonIndexed();
      const bal = new THREE.LatheGeometry([[0.07, 0], [0.045, 0.1], [0.1, 0.3], [0.04, 0.58], [0.07, 0.68]].map(([r, y]) => new THREE.Vector2(r, y)), 6).toNonIndexed();
      const cols = [], bals = [], rails = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.39;
        cols.push(mat4(Math.cos(a) * 2.45, 0.62, Math.sin(a) * 2.45));
        if (i === 1) continue; // the way in
        const a2 = a + Math.PI / 4;
        const p0 = [Math.cos(a) * 2.5, Math.sin(a) * 2.5], p1 = [Math.cos(a2) * 2.5, Math.sin(a2) * 2.5];
        for (let j = 1; j < 7; j++) bals.push(mat4(lerp(p0[0], p1[0], j / 7), 0.62, lerp(p0[1], p1[1], j / 7)));
        rails.push(mat4((p0[0] + p1[0]) / 2, 1.34, (p0[1] + p1[1]) / 2, Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]), 1.9, 0.12, 0.18));
      }
      inst(g, paint(col, 1), stone, cols);
      inst(g, paint(bal, 1), stone, bals, false);
      inst(g, box(1, 1, 1, 0, 0, 0, 1), stone, rails, false);
    }
    await tick();

    /* ---------- the ground ---------- */
    const grab = async (name, fallback, opts) => {
      if (ctx.mats) { try { return await ctx.mats.get(name, opts); } catch (e) { /* use own */ } }
      return fallback();
    };
    const paving = await grab('wetpaving', () => F.surface({ map: 'paving_d', tint: 0x5c5d5c, size: 3, mean: 0.13, contrast: 0.5, rough: 0.28, vary: 0.02 }));
    const asphalt = F.surface({ map: 'asphalt_d', tint: 0x55565a, size: 4, mean: 0.11, contrast: 0.5, rough: 0.32, vary: 0 });
    const soil = F.surface({ map: 'soil_d', tint: 0x6e6a4c, size: 3, mean: 0.1, contrast: 0.7, vary: 0 });
    const flatShape = (pts, y, material, holes) => {
      const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1])));
      let g = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2).translate(0, y, 0);
      g = g.index ? g.toNonIndexed() : g;
      const m = new THREE.Mesh(paint(g, 1), material); m.receiveShadow = true; group.add(m); return m;
    };
    // the estate's ground stops at the gate line; the opening chapter owns what lies behind
    flatShape([[-190, 0], [150, 0], [150, -250], [-190, -250]], 0, paving);
    const south = new THREE.Group(); group.add(south);
    for (const [z0, z1, y, m] of [[0, 190, -0.02, soil], [0, 7, 0.012, paving], [7, 19, 0.005, asphalt], [30, 52, 0.01, water], [56, 66, 0.01, asphalt]]) {
      const g = new THREE.PlaneGeometry(360, z1 - z0).rotateX(-Math.PI / 2).translate(-20, y, (z0 + z1) / 2).toNonIndexed();
      const mm = new THREE.Mesh(paint(g, 1), m); mm.receiveShadow = true; south.add(mm);
    }
    const ribbon = (pts, width, y, material) => {
      const pos = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
        const nx = (-dz / l) * width / 2, nz = (dx / l) * width / 2, ex = (dx / l) * width * 0.3, ez = (dz / l) * width * 0.3;
        const A = [a[0] - ex, a[1] - ez], B = [b[0] + ex, b[1] + ez], yy = y + (i % 7) * 0.0004;
        pos.push(A[0] + nx, yy, Math.min(0, A[1] + nz), B[0] + nx, yy, Math.min(0, B[1] + nz), B[0] - nx, yy, Math.min(0, B[1] - nz));
        pos.push(A[0] + nx, yy, Math.min(0, A[1] + nz), B[0] - nx, yy, Math.min(0, B[1] - nz), A[0] - nx, yy, Math.min(0, A[1] - nz));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals(); paint(g, 1);
      const nrm = g.attributes.normal; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
      const m = new THREE.Mesh(g, material); m.receiveShadow = true; group.add(m); return m;
    };
    ribbon([...S.LOOP.slice(1, -1)], 6.5, 0.012, asphalt);
    S.ROADS.forEach((r, i) => ribbon(r, 6, 0.016 + i * 0.001, asphalt));
    const tufts = [], kerbs = [];
    for (const poly of S.LAWNS) {
      flatShape(poly, 0.09, soil);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        kerbs.push(mat4((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), l + 0.3, 0.18, 0.35));
      }
      const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      for (let i = 0; i < (low ? 50 : 70); i++) {
        const x = lerp(x0, x1, rnd()), z = lerp(z0, z1, rnd());
        let inside = false;
        for (let j = 0, k = poly.length - 1; j < poly.length; k = j++) if (poly[j][1] > z !== poly[k][1] > z && x < ((poly[k][0] - poly[j][0]) * (z - poly[j][1])) / (poly[k][1] - poly[j][1]) + poly[j][0]) inside = !inside;
        if (!inside) continue;
        const sc = 0.5 + rnd() * rnd() * 1.6;
        tufts.push(mat4(x, -0.12 * sc, z, rnd() * 6.3, sc * 1.3, sc * 0.55, sc * 1.3));
      }
    }
    inst(group, box(1, 1, 1, 0, 0.5, 0, 1), lowSet.trim, kerbs, false);
    inst(group, clump(9, 0.45, 0.6, 5).translate(0, 0.35, 0), leafMat(0x6d7440, { amount: 0.04, stiffness: 0.3, base: 0.1, scale: 0.8 }), tufts, false);
    // water tanks, ponds and the puddles by the avenue
    for (const w of S.WATER) flatShape(w.map(([x, z]) => [x, Math.min(z, -0.5)]), 0.03, water);
    const puddle = new THREE.MeshStandardMaterial({ color: 0x1a2226, roughness: 0.02, metalness: 0.2, envMapIntensity: 1.6, transparent: true, opacity: 0.6, depthWrite: false });
    lifeOn('ripples', puddle);
    for (let i = 0; i < 16; i++) {
      const cx = (rnd() - 0.3) * 40, cz = -3 - rnd() * 40, rr = 0.3 + rnd() * 1.1;
      const pts = Array.from({ length: 14 }, (_, j) => { const a = (j / 14) * 6.283, r = rr * (0.6 + rnd() * 0.6); return [cx + Math.cos(a) * r * 1.6, cz + Math.sin(a) * r]; });
      flatShape(pts, 0.02 + i * 0.0003, puddle);
    }

    /* ---------- the town round the estate, soft in the haze ---------- */
    const context = new THREE.Group(); group.add(context);
    {
      const R = rand(77), houses = [[], [], []], caps = [], green = [];
      for (let i = 0; i < 560; i++) {
        const x = -420 + R() * 800, z = -520 + R() * 720;
        if (x > -170 && x < 135 && z > -235 && z < 70) continue; // the estate and its canal
        if (R() < 0.45) { const k = 1.2 + R() * 2; green.push(mat4(x, 2.2 * k, z, R() * 6, k, k * 0.8, k)); continue; }
        const w = 7 + R() * 12, hh = 4 + R() * R() * 14, d = 7 + R() * 10, ry = (R() - 0.5) * 0.3;
        houses[i % 3].push(mat4(x, 0, z, ry, w, hh, d));
        caps.push(mat4(x, hh, z, ry, w * 0.4, 1.6, d * 0.4));
      }
      houses.forEach((l, i) => inst(context, unit, [lowSet.white, lowSet.beige, lowSet.trim][i], l, false));
      // a few taller slabs, far off, to make a city's edge
      for (let i = 0; i < 46; i++) {
        const a = R() * 6.283, rr = 330 + R() * 130, x = Math.cos(a) * rr - 20, z = Math.sin(a) * rr - 120;
        houses[i % 3].push(mat4(x, 0, z, R() * 0.5, 10 + R() * 14, 20 + R() * R() * 34, 9 + R() * 8));
      }
      inst(context, unit, lowSet.dwall, caps, false);
      inst(context, clump(16, 2.6, 2.8, 31, 0.8), treeLeaf, green, false);
      const g = new THREE.PlaneGeometry(900, 800).rotateX(-Math.PI / 2).translate(-20, -0.06, -160).toNonIndexed();
      context.add(new THREE.Mesh(paint(g, 1), soil));
    }

    /* ---------- trees, in soil ---------- */
    {
      const crown = [clump(low ? 80 : 130, 2.9, 1.4, 21, 0.75), clump(low ? 70 : 115, 2.5, 1.35, 22, 1.0)];
      const trunk = new THREE.CylinderGeometry(0.14, 0.28, 4.4, 6).translate(0, 2.2, 0).toNonIndexed();
      const branch = kit.merge([trunk, new THREE.CylinderGeometry(0.05, 0.13, 2.6, 5).translate(0, 1.3, 0).rotateZ(0.6).translate(0, 2.9, 0).toNonIndexed(), new THREE.CylinderGeometry(0.05, 0.12, 2.4, 5).translate(0, 1.2, 0).rotateX(-0.7).translate(0, 3.2, 0).toNonIndexed()]);
      const bark = new THREE.MeshStandardMaterial({ color: 0x3d3128, roughness: 0.95 });
      const beds = [], trunks = [], crowns = [[], []];
      S.TREES.forEach(([px, py, sz], i) => {
        const x = X(px), z = Z(py), k = sz * (0.85 + rnd() * 0.3);
        if (z > -1) return;
        beds.push(mat4(x, 0, z, rnd() * 6, k * 1.5, 0.12, k * 1.5));
        trunks.push(mat4(x, 0, z, rnd() * 6, k, k, k));
        crowns[i % 2].push(mat4(x, 5.3 * k, z, rnd() * 6, k, k, k));
      });
      inst(group, new THREE.CylinderGeometry(1, 1.08, 1, 12).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x2a2219, roughness: 1 }), beds, false);
      inst(group, branch, bark, trunks);
      crowns.forEach((l, i) => inst(group, crown[i], treeLeaf, l));
      const under = [];
      beds.forEach((m, i) => { const p = new THREE.Vector3().setFromMatrixPosition(m); for (let j = 0; j < 4; j++) under.push(mat4(p.x + (rnd() - 0.5) * 2, 0, p.z + (rnd() - 0.5) * 2, rnd() * 6, 0.9 + rnd(), 0.6 + rnd() * 0.7, 0.9 + rnd())); });
      inst(group, bushGeo.clone().translate(0, -0.3, 0), potLeaf, under, false);
    }

    /* ---------- the black stilt columns ---------- */
    inst(group, columnGeo, steel, piersAt.map((c) => mat4(c.p[0], 0, c.p[1], c.ry)), false);

    /* ---------- the street front of m07: rendered posts, slatted gate, hedge, trees ---------- */
    {
      const render = [], slats = [], caps = [], lamps = [], hedge = [], kerbL = [];
      for (let x = -58; x <= 66; x += 7.2) {
        if (Math.abs(x) < 6) continue;
        render.push(mat4(x, 0, 1.2, 0, 1.1, 3.1, 0.8));
        lamps.push(mat4(x, 2.0, 1.66, 0, 0.18, 0.5, 0.16));
        const solid = Math.round((x + 58) / 7.2) % 3 === 0;
        if (Math.abs(x + 3.6) < 5.5) continue;
        if (solid) render.push(mat4(x + 3.6, 0, 1.1, 0, 6.1, 2.5, 0.35));
        else {
          render.push(mat4(x + 3.6, 0, 1.1, 0, 6.1, 0.7, 0.4));
          for (let y = 0.85; y < 2.45; y += 0.19) slats.push(mat4(x + 3.6, y, 1.15, 0, 6.1, 0.09, 0.07));
        }
        for (let i = 0; i < 9; i++) hedge.push(mat4(x + 0.9 + i * 0.66 + rnd() * 0.2, -0.1 + rnd() * 0.2, 0.3, rnd() * 6, 1.5, 1.2 + rnd() * 0.5, 1.3));
      }
      // the gate between two taller posts
      for (const x of [-6.2, 6.2]) { render.push(mat4(x, 0, 1.2, 0, 1.4, 3.7, 0.9)); lamps.push(mat4(x, 2.4, 1.72, 0, 0.22, 0.6, 0.18)); }
      for (let y = 0.22; y < 2.7; y += 0.2) slats.push(mat4(0, y, 1.3, 0, 11, 0.11, 0.08));
      for (let x = -5.4; x <= 5.5; x += 2.7) slats.push(mat4(x, 0.1, 1.24, 0, 0.12, 2.75, 0.1));
      for (const z of [7, 19]) for (let x = -150; x < 130; x += 2) kerbL.push(mat4(x, 0, z, 0, 1.97, 0.17, 0.3));
      inst(group, unit, F.surface({ map: 'plaster_d', tint: 0x9b9a96, size: 2.4, mean: 0.27, contrast: 0.8, vary: 0.03 }), render, false);
      inst(group, unit, new THREE.MeshStandardMaterial({ color: 0x2a2421, roughness: 0.45, metalness: 0.45, vertexColors: true }), slats, false);
      inst(group, unit, new THREE.MeshStandardMaterial({ color: 0x17140f, emissive: 0xffb468, emissiveIntensity: 0.35, roughness: 0.4 }), lamps, false);
      inst(group, unit, lowSet.trim, kerbL, false);
      inst(group, bushGeo, potLeaf, hedge, false);

      // trees near the lens: many small leaves, so no card reads as a card
      const near = clump(low ? 500 : 1100, 2.7, 0.52, 41, 0.8);
      const trunk = kit.merge([new THREE.CylinderGeometry(0.13, 0.26, 4.2, 9).translate(0, 2.1, 0).toNonIndexed(), ...[0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(0.04, 0.1, 2.6, 5).translate(0, 1.3, 0).rotateZ(0.55 + i * 0.08).rotateY(i * 1.7).translate(0, 3.1, 0).toNonIndexed())]);
      const spots = [[25, 5.2, 1.05], [33, 4, 0.85], [-27, 5, 0.9], [-39, 4.6, 1], [48, 5, 0.9], [-52, 4, 0.85], [31, -4, 0.8], [21, 4.6, 1.2]];
      const at = spots.map(([x, z, k], i) => mat4(x, 0, z, i * 1.9, k, k, k));
      inst(group, trunk, new THREE.MeshStandardMaterial({ color: 0x3d3128, roughness: 0.95 }), at, false);
      inst(group, near, treeLeaf, spots.map(([x, z, k], i) => mat4(x, 5.2 * k, z, i * 2.3, k, k, k)), false);
    }

    /* ---------- brick to the eaves of the ground storey, on the face we end against ---------- */
    {
      const wallMat = await grab('brick', () => lowSet.red, { repeat: 1.84 });
      const e = END, ry = Math.atan2(e.n[0], e.n[1]);
      const g = new THREE.PlaneGeometry(15, 5.75).toNonIndexed();
      const q0 = e.at(13.5, 0.03, 2.875);
      g.rotateY(ry); g.translate(q0[0], q0[1], q0[2]);
      paint(g, (x, y) => (y < 0.2 ? 0.75 : 1));
      const m = new THREE.Mesh(g, wallMat); m.receiveShadow = true; group.add(m);
    }

    /* ---------- the steel pier we come out from behind ---------- */
    const pier = new THREE.Group(); group.add(pier);
    {
      // one face 1.4 m wide with flanges at its edges, the splice and rivets worked in the material
      const skin = pierMaterial(THREE, { half: 0.7 });
      const part = (w, h, d, x, z) => new THREE.BoxGeometry(w, h, d).translate(x, 0, z);
      const list = [part(1.4, 6, 0.12, 0, -0.06), part(0.06, 6, 0.05, -0.67, 0.015), part(0.06, 6, 0.05, 0.67, 0.015)];
      pier.add(new THREE.Mesh(kit.merge(list), skin));
    }

    group.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && o.name === '' && o.material && o.material.isMeshStandardMaterial && !o.material.transparent) o.receiveShadow = true;
      if (o.isInstancedMesh) o.receiveShadow = true;
    });
    await F.ready();
    // small things nobody can see from across the road, and the far half once brick fills the frame
    const small = [], far = [context, hg];
    group.traverse((o) => { if (o.isInstancedMesh && [acGeo, grilleGeo, clothGeo, potGeo].includes(o.geometry)) small.push(o); else if (o.isInstancedMesh && o.geometry === bushGeo && o.material === potLeaf) small.push(o); });
    const casters = (g) => { const l = []; g.traverse((o) => { if (o.isInstancedMesh && o.castShadow) l.push(o); }); return l; };
    const firstCast = casters(firstG), lastCast = casters(sideG);

    /* ---------- camera: title .18, story .5, sheets .82 ---------- */
    const [bx0, bz0] = S.MIG[0].p, bd = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    // beside the south-east wing of the first block, facing its balconies
    const face = (u, out, y) => [bx0 + bd[0] * u - bd[1] * (WING.HW + out), y, bz0 + bd[1] * u + bd[0] * (WING.HW + out)];
    const e = END, w = (out, y) => e.at(e.u, out, y);
    const posKeys = [
      [0, 15, 2.2, 31], [0.18, 12.5, 2.4, 25], [0.28, 9, 3.4, 15], [0.36, ...face(13.5, 8.5, 10)], [0.44, ...face(11, 8.5, 40)],
      [0.475, clx - 3, 17, clz + 24], [0.5, clx - 4.6, 10.7, clz + 8.6], [0.6, clx - 3.2, 10.35, clz + 6.4], [0.635, clx - 1.5, 15, clz + 19], [0.66, -38, 34, -34], [0.735, 17, 15, -70], [0.82, 14, 13, -73],
      [0.875, ...w(13, 29)], [0.94, ...w(8, 6)], [1, ...w(1.25, 1.65)],
    ];
    const lookKeys = [
      [0, -24, 29, -90], [0.18, -23, 30, -90], [0.28, -16, 26, -88], [0.36, ...face(13, -0.5, 12)], [0.44, ...face(12, -0.5, 41)],
      [0.5, clx + 0.6, 8.5, clz - 3], [0.6, clx + 1.2, 8.5, clz - 3.6], [0.66, -36, 8, -92], [0.735, plx - 1, 4, plz - 2], [0.82, plx - 1, 4, plz - 2],
      [0.875, ...w(0, 26)], [0.94, ...w(0, 3.4)], [1, ...w(0, 1.65)],
    ];
    const posPath = kit.path(posKeys, { start: 14 });
    const lookPath = kit.path(lookKeys);
    const fwd = new THREE.Vector3(), right = new THREE.Vector3();
    // how far to push the subject right of centre, so his text has the left side
    const offset = (p) => smooth(0.08, 0.16, p) * (1 - smooth(0.85, 0.91, p));
    function place(p, out, narrow) {
      posPath(p, out.pos);
      lookPath(p, out.look);
      fwd.copy(out.look).sub(out.pos);
      const len = fwd.length();
      right.crossVectors(fwd, Y).normalize();
      const k = offset(p), end = smooth(0.85, 0.93, p);
      if (narrow) {
        out.look.y -= len * 0.17 * k;
        out.fov = lerp(72, 46, end);
      } else {
        out.look.addScaledVector(right, -len * 0.14 * k);
        out.fov = lerp(50, 46, smooth(0.28, 0.36, p));
      }
      return out;
    }

    /* ---------- light: m12's pale morning, m14's rose at the end ---------- */
    const look = ctx.look;
    const P0 = look.presets;
    const day = { ...P0.pale, sunColor: [1.0, 0.87, 0.68], sunInt: 3.9, hemiInt: 0.8, fogDensity: 0.0017, mist: 0.006, contrast: 0.34, monoAmt: 0.08, shaft: 0.2, vignette: 0.3 };
    const dusk = { ...P0.rose, sunColor: [1.0, 0.7, 0.52], sunInt: 4.4, hemiInt: 0.72, fogDensity: 0.0035, mist: 0.01, exposure: 0.98, contrast: 0.36, monoAmt: 0.12, bloom: 0.1, shaft: 0.2 };
    const sun = [[0, -128], [0.28, -125], [0.37, -100], [0.45, -100], [0.5, -40], [0.62, -40], [0.72, -115], [0.86, -105], [1, -105]];
    function lookAt(p) {
      const t = smooth(0.74, 0.92, p);
      const st = look.mix(day, dusk, t);
      let i = 0;
      while (i < sun.length - 2 && p > sun[i + 1][0]) i++;
      st.sunAz = lerp(sun[i][1], sun[i + 1][1], smooth(sun[i][0], sun[i + 1][0], p));
      st.sunEl = lerp(31, 20, t);
      return st;
    }

    /* ---------- everything is a function of p ---------- */
    function update(p) {
      for (const m of small) m.visible = p > 0.26 && p < 0.955;
      for (const g of far) g.visible = p < 0.955;
      for (const m of firstCast) m.castShadow = p > 0.3 && p < 0.47;
      for (const m of lastCast) m.castShadow = p > 0.66;
      pier.visible = p < 0.045;
      if (pier.visible) {
        posPath(p, pier.position);
        lookPath(p, fwd).sub(pier.position).normalize();
        right.crossVectors(fwd, Y).normalize();
        pier.lookAt(v.copy(pier.position).sub(fwd));
        // sliding from the first moment: half gone at .015, clear of the frame by .035
        pier.position.addScaledVector(fwd, 0.85).addScaledVector(right, p < 0.015 ? (p / 0.015) * 0.7 : 0.7 + ((p - 0.015) / 0.02) * 0.72);
      }
      F.lamps.uLamps.value = 0.3 + 0.35 * smooth(0.28, 0.36, p) * (1 - smooth(0.45, 0.52, p)) + 0.5 * smooth(0.78, 0.92, p);
    }
    update(0);

    /* ---------- the living row of the table ---------- */
    const lifeList = [
      { type: 'kite', chance: 0.45, p: [0.05, 0.6], from: [-90, 85, -60], to: [40, 95, -150], area: [70, 16, 70], count: 3, every: [14, 34] },
      { type: 'gust', chance: 0.6, p: [0.3, 0.85], every: [16, 30] }, // laundry and curtains catch it
      { type: 'custom', chance: 0.4, p: [0.3, 0.46], every: [12, 26], run(k) { F.lamps.uSwitch.value.set(0.437, k < 0.04 || k > 0.96 ? 0 : 1); } },
    ];

    return {
      group,
      cam: (p, out) => place(p, out, false),
      camNarrow: (p, out) => place(p, out, true),
      look: lookAt,
      update,
      life: lifeList,
      exit: { pos: [w(1.25, 0)[0], w(1.25, 0)[2]], heading: Math.atan2(e.n[0], e.n[1]) },
    };
  },
};
