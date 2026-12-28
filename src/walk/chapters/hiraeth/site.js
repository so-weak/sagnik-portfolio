// The ground of b04 and b05: lawn, paths, trees, parking court, street, railway and neighbours.
import * as THREE from 'three';
import { Builder, canvasTex } from './lib.js';

export function buildSite({ kit, M, leafTex, frondGeo, grassMat, life, G }) {
  const group = new THREE.Group();
  const R = kit.rand(41);
  const flat = (color, rough = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, vertexColors: true, ...extra });
  const noiseTex = (base, spread, rep) => {
    const t = canvasTex(256, 256, (g) => {
      g.fillStyle = base; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 6000; i++) {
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

  // one drawing for the whole garden, so nothing repeats: muted olive, drifts of drier grass, mowing, worn edges
  const X0 = -80, X1 = 80, Z0 = -160, Z1 = 90;
  const lawnTex = canvasTex(1280, 2048, (g, w, h) => {
    const px = (x) => ((x - X0) / (X1 - X0)) * w, pz = (z) => ((z - Z0) / (Z1 - Z0)) * h;
    g.fillStyle = '#5c5c3c'; g.fillRect(0, 0, w, h);
    const blotch = (x, y, r, colour) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, colour); gr.addColorStop(1, colour.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const tones = ['rgba(128,112,66,', 'rgba(58,68,36,', 'rgba(104,106,58,', 'rgba(70,58,38,'];
    for (let i = 0; i < 900; i++) blotch(R() * w, R() * h, 15 + R() * R() * 150, tones[i % 4] + (0.12 + R() * 0.28) + ')');
    for (let x = 11; x < 32; x += 2.4) { g.fillStyle = 'rgba(190,188,120,0.07)'; g.fillRect(px(x), pz(-110), px(x + 1.2) - px(x), pz(40) - pz(-110)); }
    for (let i = 0; i < 90000; i++) {
      g.fillStyle = R() > 0.5 ? `rgba(190,180,110,${R() * 0.22})` : `rgba(20,26,8,${R() * 0.25})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 3);
    }
    // bare earth where feet and mowers meet the paving
    const worn = (x0, x1, z0, z1) => {
      for (let i = 0; i < (x1 - x0 + z1 - z0) * 5; i++) {
        const along = R() < (x1 - x0) / (x1 - x0 + z1 - z0);
        const x = along ? x0 + R() * (x1 - x0) : R() > 0.5 ? x0 : x1, z = along ? (R() > 0.5 ? z0 : z1) : z0 + R() * (z1 - z0);
        blotch(px(x), pz(z), 3 + R() * 9, `rgba(112,92,62,${0.25 + R() * 0.45})`);
      }
    };
    worn(11, 32.5, -31.5, -25.5); worn(15.5, 17.8, -110, 40); worn(20, 32.5, -68, -38); worn(-10.5, 11, -69, -3);
    // fallen leaves
    for (let i = 0; i < 6000; i++) {
      const x = 11 + R() * 22, z = R() > 0.5 ? 2 + R() * 24 : -90 + R() * 90;
      g.fillStyle = ['rgba(150,112,48,.55)', 'rgba(108,74,36,.55)', 'rgba(160,138,72,.5)'][i % 3];
      g.fillRect(px(x), pz(z), 1 + R(), 1 + R());
    }
  });

  const S = {
    lawn: new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 1, vertexColors: true }),
    field: flat(0x55573a, 1),
    apron: M.concrete, paving: flat(0x928b7e), asphalt: new THREE.MeshStandardMaterial({ map: noiseTex('#4a4b4d', 0.18, 2), roughness: 0.82, vertexColors: true }),
    kerb: flat(0xc4c0b6), mark: flat(0xd8d6cc, 0.7), ballast: flat(0x6d655b), rail: flat(0x5a504a, 0.45, { metalness: 0.7 }),
    brick: flat(0xffffff, 0.9, { map: facade('#7d5444') }), render: flat(0xffffff, 0.9, { map: facade('#a79f90') }),
    slate: flat(0x4b5057, 0.6), hedge: new THREE.MeshStandardMaterial({ map: noiseTex('#2c3a1d', 0.4, 9), roughness: 1, vertexColors: true }),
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

  plot('field', -250, 250, -300, 220, -20);
  plot('lawn', X0, X1, Z0, Z1);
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
  for (const z of [-36, -70, 14]) box('paving', 14.5, 15.3, G + 0.35, G + 0.45, z - 0.9, z + 0.9);
  for (let z = 26; z > -110; z -= 21) for (const x of [18.4]) {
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
  for (const [z, x] of [[-90, 36.4], [24, 40]]) car(x, z, Math.PI / 2, 'car' + ((R() * 4) | 0));

  // neighbours: a few long terraces, well back, each under one roof
  const terrace = (x, z0, z1, h, alongX = false) => {
    const len = z1 - z0, d = 9, zc = (z0 + z1) / 2;
    const key = R() > 0.35 ? 'brick' : 'render';
    const g = new THREE.BoxGeometry(d, h, len);
    const uv = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const top = Math.abs(n.getY(i)) > 0.5;
      uv.setXY(i, uv.getX(i) * (top ? 0 : Math.round((Math.abs(n.getX(i)) > 0.5 ? len : d) / 6)), uv.getY(i) * (top ? 0 : h / 6));
    }
    const shape = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.3, 0), new THREE.Vector2(d / 2 + 0.3, 0), new THREE.Vector2(0, 2.6)]);
    const roof = new THREE.ExtrudeGeometry(shape, { depth: len + 0.3, bevelEnabled: false });
    roof.translate(0, h / 2, -(len + 0.3) / 2);
    const put = (k, geo) => { geo.translate(0, G + h / 2, 0); if (alongX) geo.rotateY(Math.PI / 2); geo.translate(alongX ? zc : x, 0, alongX ? x : zc); b.add(k, geo); };
    put(key, g);
    put('slate', roof);
    for (let c = -len / 2 + 2; c < len / 2; c += 5.5) { const ch = new THREE.BoxGeometry(0.7, 1.3, 0.45); ch.translate(0, h / 2 + 2.7, c); put('brick', ch); }
  };
  terrace(74, -62, -18, 6); terrace(76, -122, -74, 6.6); terrace(72, -6, 34, 5.6);
  terrace(-58, -70, -26, 6.4); terrace(-60, -14, 36, 6); terrace(-62, -136, -84, 7);
  terrace(-128, -30, 14, 6, true); terrace(96, -24, 22, 6.2, true); terrace(-150, -70, -20, 6.5, true);

  const merged = b.build(kit, S).main;
  for (const m of [...merged.children]) { m.castShadow = !/field|lawn|asphalt|paving|apron|mark|ballast/.test(m.name); group.add(m); }

  // trees: three shapes, each a forked trunk and several hundred sprays of small leaves
  const spray = canvasTex(256, 256, (g) => {
    const rects = [[28, 22, 135, 135], [163, 63, 260, 172], [16, 160, 158, 310], [245, 310, 383, 455]];
    const k = leafTex.image.width / 512;
    for (let i = 0; i < 95; i++) {
      const [x0, y0, x1, y1] = rects[i % 4];
      const a = R() * 6.28, r = Math.sqrt(R()) * 104, s = 22 + R() * 14;
      g.save();
      g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
      g.rotate(R() * 6.28);
      g.drawImage(leafTex.image, x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k, -s / 2, -s / 2, s, s);
      g.restore();
    }
  });
  const crownMat = new THREE.MeshStandardMaterial({ map: spray, alphaTest: 0.35, roughness: 0.75, color: 0xb9b48c, emissive: 0x0c1004 });
  const shape = (rx, ry, sprays) => {
    const pos = [], uv = [], nor = [], idx = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), o = new THREE.Vector3(), n = new THREE.Vector3();
    const lobes = Array.from({ length: 9 }, () => [(R() - 0.5) * rx * 1.3, 4.2 + (R() - 0.5) * ry * 1.3, (R() - 0.5) * rx * 1.3]);
    for (let i = 0; i < sprays; i++) {
      const l = lobes[i % lobes.length];
      const a = R() * 6.28, c = R() * 2 - 1, r = Math.pow(R(), 0.35) * rx * 0.55, h = Math.sqrt(1 - c * c);
      o.set(l[0] + Math.cos(a) * h * r, l[1] + c * r, l[2] + Math.sin(a) * h * r);
      q.setFromEuler(e.set((R() - 0.5) * 2.2, R() * 6.28, (R() - 0.5) * 1.5));
      n.set(o.x, (o.y - 3.6) * 1.2, o.z).normalize();
      const size = 0.34 + R() * 0.18;
      for (const back of [false, true]) {
        const base = pos.length / 3;
        for (const [a2, c2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          v.set(a2 * size, c2 * size, 0).applyQuaternion(q).add(o);
          pos.push(v.x, v.y, v.z); uv.push((a2 + 1) / 2, (c2 + 1) / 2); nor.push(n.x, n.y, n.z);
        }
        if (back) idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
        else idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const crown = new THREE.BufferGeometry();
    crown.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    crown.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    crown.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    crown.setIndex(idx);
    const limbs = [];
    const limb = (a, c, r0, r1) => {
      const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c);
      const g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(C), 5, 1, true);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), C.clone().sub(A).normalize()));
      g.translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2);
      limbs.push(g);
    };
    limb([0, 0, 0], [0.05, 2.4, 0], 0.17, 0.11);
    for (const l of lobes.slice(0, 7)) limb([0.05, 2.2 + R() * 0.6, 0], l, 0.075, 0.02);
    return { crown, trunk: kit.merge(limbs) };
  };
  const shapes = [shape(2.1, 1.7, 190), shape(1.6, 2.3, 160), shape(2.4, 1.4, 170)];
  const spots = [];
  for (let z = 44; z > -130; z -= 7) {
    spots.push([56 + R() * 7, z + R() * 3, 1 + R() * 0.35], [-27 - R() * 4, z + 3, 1.05 + R() * 0.4], [-39 - R() * 8, z, 1 + R() * 0.5]);
    if (R() > 0.4) spots.push([47 + R() * 3, z - 2, 0.9 + R() * 0.3]);
  }
  // the front garden is left open towards the building; trees stand to either side
  for (const [x, z, sc0] of [[26, 9, 1], [17, 17, 1.2], [29, 22, 1.1], [13, 6, 0.7], [-12, -9, 1], [-11.5, -30, 0.9], [-12, -52, 1.1], [12, -74, 1.2], [22, -76, 1], [28, -84, 1.3], [5, -78, 1], [-6, -80, 1.2], [18, -92, 1.3], [-8, 13, 1.1], [3, 22, 1.3], [27, -70, 0.9], [19, -36, 0.5]]) spots.push([x, z, sc0]);
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), tint = new THREE.Color();
  const bark = M.bark.clone();
  bark.vertexColors = false;
  shapes.forEach((sh, k) => {
    const mine = spots.filter((_, i) => i % 3 === k);
    const at = mine.map(([x, z, s2]) => new THREE.Matrix4().compose(p.set(x, G, z), q.setFromEuler(eu.set(0, R() * 6.28, 0)), sc.setScalar(s2)));
    const crowns = kit.instances(sh.crown, crownMat, at);
    at.forEach((_, i) => crowns.setColorAt(i, tint.setHSL(0.14 + R() * 0.12, 0.2 + R() * 0.3, 0.45 + R() * 0.28)));
    group.add(crowns, kit.instances(sh.trunk, bark, at));
  });
  life?.sway(crownMat, { amount: 0.07, stiffness: 0.7, scale: 6, base: 0 });
  // leaves lying where they fell
  const litter = [];
  for (let i = 0; i < 1400; i++) {
    const near = spots[(R() * spots.length) | 0];
    let x = near[0] + (R() - 0.5) * 6, z = near[1] + (R() - 0.5) * 6;
    if (i % 2) { x = 11 + R() * 9; z = R() * -80 + 10; }
    litter.push(new THREE.Matrix4().compose(p.set(x, G + 0.01 + R() * 0.02, z), q.setFromEuler(eu.set(-Math.PI / 2 + (R() - 0.5) * 0.5, 0, R() * 6.28)), sc.setScalar(0.7 + R() * 0.6)));
  }
  const fallen = kit.instances(new THREE.PlaneGeometry(0.11, 0.08), new THREE.MeshStandardMaterial({ color: 0x9a7434, roughness: 0.9, side: THREE.DoubleSide }), litter);
  fallen.castShadow = false;
  group.add(fallen);

  // long grass along the front of the building and the railway
  const tufts = [];
  for (let i = 0; i < 200; i++) {
    let x = 11.3 + R() * R() * 2.2, z = -3 - R() * 64;
    if (i % 3 === 0) { x = -15 + R() * 3.5; z = 25 - R() * 110; }
    else if (z < -24 && z > -33) continue;
    mx.compose(p.set(x, G, z), q.setFromEuler(eu.set(0, R() * 6.28, 0)), sc.setScalar(0.25 + R() * 0.3));
    tufts.push(mx.clone());
  }
  group.add(kit.instances(frondGeo, grassMat, tufts));
  return group;
}
