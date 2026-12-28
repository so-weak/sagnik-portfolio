// The ground of b04 and b05: lawn, paths, trees, parking court, street, railway and neighbours.
import * as THREE from 'three';
import { Builder, canvasTex } from './lib.js';

export function buildSite({ kit, M, leafMat, frondGeo, grassMat, G }) {
  const group = new THREE.Group();
  const R = kit.rand(41);
  const flat = (color, rough = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, vertexColors: true, ...extra });
  const noiseTex = (base, spread, rep) => {
    const t = canvasTex(256, 256, (g) => {
      g.fillStyle = base; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5000; i++) {
        const v = R() * spread;
        g.fillStyle = R() > 0.5 ? `rgba(255,250,200,${v})` : `rgba(10,30,0,${v * 1.4})`;
        const s = 1 + R() * R() * 7;
        g.fillRect(R() * 256, R() * 256, s, s);
      }
    }, { repeat: true });
    t.repeat.set(rep, rep);
    return t;
  };
  // windows in a brick or rendered wall: one tile is 6 m
  const facade = (wall) => canvasTex(256, 256, (g) => {
    g.fillStyle = wall; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${R() > 0.5 ? '255,240,220' : '30,15,10'},${R() * 0.12})`; g.fillRect(R() * 256, R() * 256, 8, 4); }
    for (const x of [30, 158]) for (const y of [26, 154]) {
      g.fillStyle = '#d9d4ca'; g.fillRect(x - 5, y - 5, 68, 88);
      const gr = g.createLinearGradient(0, y, 0, y + 78);
      gr.addColorStop(0, '#8d9aa4'); gr.addColorStop(1, '#2b3238');
      g.fillStyle = gr; g.fillRect(x, y, 58, 78);
      g.fillStyle = '#d9d4ca'; g.fillRect(x + 27, y, 4, 78); g.fillRect(x, y + 30, 58, 4);
    }
  }, { repeat: true });

  const S = {
    lawn: new THREE.MeshStandardMaterial({ map: noiseTex('#59663a', 0.2, 40), roughness: 1, vertexColors: true }),
    apron: M.concrete, paving: flat(0xa9a49a), asphalt: new THREE.MeshStandardMaterial({ map: noiseTex('#4a4b4d', 0.18, 2), roughness: 0.82, vertexColors: true }),
    kerb: flat(0xc4c0b6), mark: flat(0xd8d6cc, 0.7), ballast: flat(0x6d655b), rail: flat(0x5a504a, 0.45, { metalness: 0.7 }),
    brick: flat(0xffffff, 0.9, { map: facade('#8e5b47') }), render: flat(0xffffff, 0.9, { map: facade('#bdb6a8') }),
    slate: flat(0x4b5057, 0.6), hedge: new THREE.MeshStandardMaterial({ map: noiseTex('#35471f', 0.45, 3), roughness: 1, vertexColors: true }),
    trunk: M.bark, pole: M.dark, glass: flat(0x1d2830, 0.08, { metalness: 0.8 }), tyre: flat(0x17181a, 0.8),
    car0: flat(0xd7d8d6, 0.25, { metalness: 0.45 }), car1: flat(0x7d2a22, 0.25, { metalness: 0.45 }), car2: flat(0x26384f, 0.25, { metalness: 0.45 }), car3: flat(0x55595c, 0.25, { metalness: 0.5 }),
    lamp: M.lamp,
  };
  const b = new Builder(() => {});
  const box = (key, x0, x1, y0, y1, z0, z1) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return b.add(key, g);
  };
  // a flat piece of ground, stacked by `up` millimetres
  const plot = (key, x0, x1, z0, z1, up = 0) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, G - 0.04 + up / 1000, (z0 + z1) / 2);
    return b.add(key, g);
  };

  plot('lawn', -200, 200, -240, 170);
  plot('apron', -10.5, 11, -69, -3, 30);
  plot('paving', 11, 32.5, -31.5, -25.5, 35);
  plot('paving', 15.5, 17.8, -110, 40, 32);
  plot('asphalt', 20, 32.5, -68, -38, 40);
  plot('asphalt', 34.5, 42, -240, 170, 40);
  plot('paving', 32.5, 34.5, -240, 170, 45); plot('paving', 42, 45, -240, 170, 45);
  for (const x of [34.4, 42.1]) box('kerb', x - 0.12, x + 0.12, G - 0.04, G + 0.1, -240, 170);
  for (let z = 70; z > -150; z -= 6) plot('mark', 38.15, 38.35, z - 3, z, 50);
  for (let x = 21; x < 32; x += 2.7) { plot('mark', x, x + 0.09, -47, -41, 50); plot('mark', x, x + 0.09, -62, -56, 50); }
  plot('ballast', -22, -15, -240, 170, 40);
  for (const x of [-20.6, -19.2, -17.8, -16.4]) box('rail', x - 0.05, x + 0.05, G, G + 0.14, -200, 130);
  for (let z = 40; z > -110; z -= 0.9) box('ballast', -21, -16, G - 0.02, G + 0.04, z - 0.14, z + 0.14);
  // hedges, planting beds, benches, lamps
  for (const [z0, z1] of [[-24, -4], [-37, -33], [-110, -72], [4, 36]]) box('hedge', 13.4, 14.2, G, G + 0.85, z0, z1);
  box('hedge', 19, 19.7, G, G + 0.8, -68, -38); box('hedge', -14, -13.2, G, G + 1.4, -100, 30);
  for (const z of [-10, -18, -36, -70]) box('paving', 14.5, 15.3, G + 0.35, G + 0.45, z - 0.9, z + 0.9);
  for (let z = 26; z > -110; z -= 14) for (const x of [33.4, 18.4]) {
    box('pole', x - 0.05, x + 0.05, G, G + 4.2, z - 0.05, z + 0.05);
    box('lamp', x - 0.22, x + 0.22, G + 4.2, G + 4.32, z - 0.14, z + 0.14);
  }

  // cars: a side profile pressed to width
  const profile = (pts, w) => {
    const s = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 2 });
    g.translate(0, 0, -w / 2);
    return g;
  };
  const car = (x, z, turn, paint) => {
    const put = (key, g) => { g.rotateY(turn); g.translate(x, G, z); b.add(key, g); };
    put(paint, profile([[-2.1, 0.35], [2.1, 0.35], [2.12, 0.78], [1.2, 0.95], [-1.95, 1.0], [-2.12, 0.8]], 1.72));
    put('glass', profile([[-1.55, 1.04], [0.95, 1.0], [0.35, 1.45], [-1.2, 1.47]], 1.56));
    put(paint, profile([[-1.2, 1.49], [0.3, 1.47], [0.15, 1.54], [-1.05, 1.56]], 1.5));
    for (const u of [-1.35, 1.35]) for (const v of [-0.82, 0.82]) {
      const w = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14);
      w.rotateX(Math.PI / 2); w.translate(u, 0.34, v);
      put('tyre', w.toNonIndexed());
    }
  };
  for (let i = 0; i < 4; i++) {
    for (const [z, turn] of [[-44, Math.PI / 2], [-59, -Math.PI / 2]]) if (R() > 0.2) car(22.3 + i * 2.7, z, turn, 'car' + ((R() * 4) | 0));
  }
  for (const [z, x] of [[-4, 36.4], [-52, 40], [-90, 36.4], [24, 40]]) car(x, z, Math.PI / 2, 'car' + ((R() * 4) | 0));

  // neighbours: terraces with slate roofs, a few taller blocks further off
  const house = (x, z, w, d, h, along) => {
    const key = R() > 0.4 ? 'brick' : 'render';
    const g = box(key, x - w / 2, x + w / 2, G, G + h, z - d / 2, z + d / 2);
    const uv = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const top = Math.abs(n.getY(i)) > 0.5;
      uv.setXY(i, uv.getX(i) * (top ? 0 : (Math.abs(n.getX(i)) > 0.5 ? d : w) / 6), uv.getY(i) * (top ? 0 : h / 6));
    }
    const span = along ? w : d, len = along ? d : w, rise = span * 0.3;
    const s = new THREE.Shape([new THREE.Vector2(-span / 2 - 0.3, 0), new THREE.Vector2(span / 2 + 0.3, 0), new THREE.Vector2(0, rise)]);
    const r = new THREE.ExtrudeGeometry(s, { depth: len + 0.4, bevelEnabled: false });
    r.translate(0, 0, -(len + 0.4) / 2);
    if (!along) r.rotateY(Math.PI / 2);
    r.translate(x, G + h, z);
    b.add('slate', r);
    for (const k of [-0.3, 0.3]) box('brick', x + (along ? 0 : k * w) - 0.3, x + (along ? 0 : k * w) + 0.3, G + h, G + h + rise + 0.7, z + (along ? k * d : 0) - 0.3, z + (along ? k * d : 0) + 0.3);
  };
  for (let z = 90; z > -190; z -= 11 + R() * 3) {
    house(52 + R() * 2, z, 8, 9 + R() * 2, 5.5 + R() * 2.5, true);
    house(-31 - R() * 3, z + 4, 8, 9, 5.5 + R() * 3, true);
    if (R() > 0.3) house(-47 - R() * 8, z, 9, 10, 7 + R() * 6, R() > 0.5);
    if (R() > 0.5) house(70 + R() * 14, z, 10, 10, 7 + R() * 7, R() > 0.5);
  }
  for (const [x, z] of [[-6, -92], [12, -104], [-8, -126], [20, -140], [4, -165], [-2, 34], [20, 46], [0, 68]]) house(x, z, 11, 9, 6 + R() * 4, R() > 0.5);

  const merged = b.build(kit, S).main;
  for (const m of [...merged.children]) { m.castShadow = !/lawn|asphalt|paving|apron|mark|ballast/.test(m.name); group.add(m); }

  // trees: trunks and rounded crowns of coarse leaf sprays
  const clump = (() => {
    const pos = [], uv = [], nor = [], idx = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), o = new THREE.Vector3();
    const rects = [[28, 22, 135, 135], [16, 160, 158, 310], [245, 310, 383, 455]];
    for (let i = 0; i < 14; i++) {
      const [x0, y0, x1, y1] = rects[i % 3];
      o.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.8);
      q.setFromEuler(e.set(-1.3 + R() * 1.3, R() * 6.28, R() - 0.5));
      const base = pos.length / 3;
      for (const [a, c, U, V] of [[-1, -1, x0, y1], [1, -1, x1, y1], [1, 1, x1, y0], [-1, 1, x0, y0]]) {
        v.set(a * 0.24, c * 0.24, 0).applyQuaternion(q).add(o);
        pos.push(v.x, v.y, v.z); uv.push(U / 512, 1 - V / 512);
        v.copy(o).normalize(); v.y += 0.7; v.normalize(); nor.push(v.x, v.y, v.z);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  })();
  const spots = [];
  for (let z = 30; z > -110; z -= 7.5) spots.push([46.5 + R(), z, 1], [-25 - R() * 3, z + 3, 1.1]);
  for (const [x, z, s] of [[22, -5, 1.2], [28, -12, 1], [24, -19, 0.85], [30, -3, 1.1], [13, 4, 1], [21, -35, 0.8], [29, -33, 1], [-12, -9, 1], [-11.5, -30, 0.9], [-12, -52, 1.1], [12, -74, 1.2], [22, -76, 1], [28, -82, 1.3], [5, -77, 1], [-6, -79, 1.2], [9, 12, 1.1], [-7, 16, 1], [25, 16, 1.3], [29, -70, 0.9]]) spots.push([x, z, s]);
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), tint = new THREE.Color();
  const trunks = [], crowns = [];
  for (const [x, z, s] of spots) {
    trunks.push(new THREE.Matrix4().compose(p.set(x, G + 1.4 * s, z), q.identity(), sc.setScalar(s)));
    for (let k = 0; k < 30; k++) {
      const a = R() * 6.28, v = R() * 2 - 1, r = Math.cbrt(R()) * 2.0 * s, h = Math.sqrt(1 - v * v);
      crowns.push(new THREE.Matrix4().compose(p.set(x + Math.cos(a) * h * r, G + 3.9 * s + v * r * 0.85, z + Math.sin(a) * h * r), q.setFromEuler(eu.set(0, R() * 6.28, 0)), sc.setScalar((1.2 + R() * 0.6) * s)));
    }
  }
  const bare = M.bark.clone();
  bare.vertexColors = false;
  group.add(kit.instances(new THREE.CylinderGeometry(0.11, 0.2, 3, 7), bare, trunks));
  const trees = kit.instances(clump, leafMat, crowns);
  crowns.forEach((_, i) => trees.setColorAt(i, tint.setHSL(0.2 + R() * 0.1, 0.15 + R() * 0.25, 0.42 + R() * 0.3)));
  group.add(trees);
  // long grass along the front of the building and the railway
  const tufts = [];
  for (let i = 0; i < 420; i++) {
    let x = 11.3 + R() * R() * 2.2, z = -3 - R() * 64;
    if (i % 3 === 0) { x = -15 + R() * 3.5; z = 25 - R() * 110; }
    else if (z < -24 && z > -33) continue;
    mx.compose(p.set(x, G, z), q.setFromEuler(eu.set(0, R() * 6.28, 0)), sc.setScalar(0.35 + R() * 0.45));
    tufts.push(mx.clone());
  }
  group.add(kit.instances(frondGeo, grassMat, tufts));
  return group;
}
