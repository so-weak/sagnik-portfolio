// The court of sheets m16 and m18: soft-edged lawns, a clipped hedge under the coloured screen,
// beds of grasses and flowers, and paved paths.
import * as THREE from 'three';
import { canvas, rnd } from './tex.js';
import { box, mesh } from './geo.js';

function tex(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (repeat) t.repeat.set(...repeat);
  return t;
}
function speckle(base, hues, n, len) {
  const c = canvas(512), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < n; i++) {
    const x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.3, l = len * (0.5 + rnd());
    g.strokeStyle = hues[(rnd() * hues.length) | 0]; g.lineWidth = 1 + rnd() * 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return c;
}
// a ragged border, so grass thins into the paving
function fringe() {
  const c = canvas(512), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#fff'; g.fillRect(8, 8, 496, 496);
  for (let i = 0; i < 2600; i++) {
    const s = rnd() * 512, side = i % 4, d = 8 + (rnd() - 0.5) * 12, r = 1 + rnd() * 3.5;
    const [x, y] = side === 0 ? [s, d] : side === 1 ? [s, 512 - d] : side === 2 ? [d, s] : [512 - d, s];
    g.fillStyle = rnd() < 0.5 ? '#000' : '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return c;
}
// narrow leaning blades from one root
function clump(blades, h, spread, w) {
  const p = [], n = [];
  for (let i = 0; i < blades; i++) {
    const a = rnd() * 6.283, lean = spread * (0.25 + rnd()), tall = h * (0.55 + rnd() * 0.55), cx = Math.cos(a), cz = Math.sin(a), r = rnd() * spread * 0.35;
    const q = (t, s) => [cx * (r + lean * t * t) - cz * s * w * (1 - t), tall * t * (1 - 0.18 * t), cz * (r + lean * t * t) + cx * s * w * (1 - t)];
    p.push(...q(0, -1), ...q(0, 1), ...q(0.6, 1), ...q(0, -1), ...q(0.6, 1), ...q(0.6, -1), ...q(0.6, -1), ...q(0.6, 1), ...q(1, 0));
    for (let k = 0; k < 9; k++) n.push(cx * 0.3, 0.9, cz * 0.3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  return g;
}

export function buildGarden(scene, M, plant, heavy) {
  const R = plant.R, o = new THREE.Object3D(), c = new THREE.Color();
  const scatter = (geo, mat, spots, colours, { sway, shadow = false } = {}) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach(([x, y, z, s = 1], i) => {
      o.position.set(x, y, z); o.rotation.set(0, R() * 6.283, 0); o.scale.setScalar(s * (0.75 + R() * 0.5)); o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, c.set(colours[(R() * colours.length) | 0]).multiplyScalar(0.8 + R() * 0.4));
    });
    im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere();
    if (sway && plant.life && plant.life.sway) plant.life.sway(mat, sway);
    scene.add(im); if (heavy) heavy.push(im);
    return im;
  };
  const many = (n, x0, x1, z0, z1, y, s) => Array.from({ length: n }, () => [x0 + R() * (x1 - x0), y, z0 + R() * (z1 - z0), s]);

  // lawns
  const grass = speckle('#4c5a2a', ['#66762f', '#3b4a20', '#7c8538', '#55662a', '#8b8646'], 9000, 9), edge = fringe();
  const lawn = (x0, x1, z0, z1) => {
    const w = x1 - x0, d = z1 - z0;
    const a = tex(edge); a.colorSpace = THREE.NoColorSpace; a.wrapS = a.wrapT = THREE.ClampToEdgeWrapping;
    const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex(grass, [w / 3.2, d / 3.2]), alphaMap: a, alphaTest: 0.5, roughness: 1, envMapIntensity: 0.08, polygonOffset: true, polygonOffsetFactor: -1 }));
    m.position.set((x0 + x1) / 2, 0.014, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
  };
  lawn(-34, -3.9, -106, -51.6); lawn(3.9, 30, -106, -52.6); lawn(-36, 30, -134, -105); lawn(-62, -33.4, -136, -18); lawn(29.4, 62, -136, -18);
  const blade = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.3 });
  scatter(clump(5, 0.11, 0.07, 0.014), blade, [
    ...many(900, -18, -4, -88, -52, 0, 1), ...many(900, 4, 17, -88, -53, 0, 1),
    ...many(300, -4.3, -3.8, -100, -52, 0, 1.2), ...many(300, 3.8, 4.3, -100, -53, 0, 1.2),
  ], ['#6f7f33', '#86903c', '#57682b']);

  // paved paths across the lawns: to the workshop door, the sign and the pier side
  const paths = [box(11, 0.035, 2.2, -9, 0.006, -60.4), box(2.2, 0.035, 9, -13.6, 0.007, -64), box(9, 0.035, 2, 8, 0.006, -68.5), box(6, 0.035, 1.8, -6.6, 0.008, -81)];
  mesh(paths, M.walk, scene, false).receiveShadow = true;

  // beds: ornamental grasses with flowers among them
  const beds = [[-5.8, -57, 3.0, 5], [-6.2, -66.5, 3.0, 7], [6.6, -61.5, 4.0, 10], [-12.5, -71.5, 8, 6.5], [6, -88, 7, 8], [-7, -87, 5, 9]];
  const soil = [], kerb = [], tall = [], stems = [], heads = [];
  for (const [x, z, w, d] of beds) {
    soil.push(box(w, 0.09, d, x, 0.035, z));
    for (const e of [-1, 1]) kerb.push(box(w + 0.24, 0.12, 0.12, x, 0.05, z + e * d / 2), box(0.12, 0.12, d + 0.24, x + e * w / 2, 0.05, z));
    const n = Math.round(w * d);
    tall.push(...many(Math.round(n * 1.3), x - w / 2 + 0.2, x + w / 2 - 0.2, z - d / 2 + 0.2, z + d / 2 - 0.2, 0.07, 1.35));
    for (const [hx, hy, hz] of many(Math.round(n * 0.7), x - w / 2 + 0.2, x + w / 2 - 0.2, z - d / 2 + 0.2, z + d / 2 - 0.2, 0.07, 1)) {
      const col = R();
      for (let k = 0; k < 4; k++) {
        const fx = hx + (R() - 0.5) * 0.35, fz = hz + (R() - 0.5) * 0.35, h = 0.34 + R() * 0.38;
        stems.push([fx, hy, fz, h]); heads.push([fx, hy + h, fz, col]);
      }
    }
  }
  mesh(soil, M.soil, scene, false); mesh(kerb, M.concrete, scene, false);
  scatter(clump(22, 0.62, 0.3, 0.012), blade, tall, ['#8f8a4a', '#a59a58', '#6d7c34', '#b3a066'], { sway: { amount: 0.06, stiffness: 0.4, scale: 0.6 } });
  const stem = clump(1, 1, 0.05, 0.008);
  const sm = new THREE.InstancedMesh(stem, blade, stems.length);
  stems.forEach(([x, y, z, h], i) => { o.position.set(x, y, z); o.rotation.set(0, R() * 6.283, 0); o.scale.set(1, h * 1.2, 1); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); sm.setColorAt(i, c.set('#55682a')); });
  scene.add(sm); if (heavy) heavy.push(sm);
  const head = new THREE.OctahedronGeometry(0.062); head.scale(1, 0.75, 1);
  const hm = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ roughness: 0.7 }), heads.length);
  const petals = ['#7d62c2', '#e8e2d2', '#e3b02a', '#c2452b'];
  heads.forEach(([x, y, z, col], i) => { o.position.set(x, y, z); o.rotation.set(0, R() * 6.283, 0); o.scale.setScalar(0.8 + R() * 0.7); o.updateMatrix(); hm.setMatrixAt(i, o.matrix); hm.setColorAt(i, c.set(petals[(col * petals.length) | 0])); });
  scene.add(hm); if (heavy) heavy.push(hm);

  // the clipped hedge under the coloured screen
  const leaves = tex(speckle('#26351a', ['#3f5724', '#56702c', '#1c2912', '#6b8034'], 5000, 8), [6, 1]);
  const hedge = new THREE.Mesh(new THREE.BoxGeometry(11.3, 1.04, 0.66), new THREE.MeshStandardMaterial({ map: leaves, roughness: 0.9 }));
  hedge.position.set(10.4, 0.52, -51.2); hedge.castShadow = hedge.receiveShadow = true; scene.add(hedge);
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute('position', new THREE.Float32BufferAttribute([-0.04, 0, 0, 0, -0.025, 0.02, 0.04, 0, 0, -0.04, 0, 0, 0.04, 0, 0, 0, 0.045, 0.01], 3));
  leaf.computeVertexNormals();
  const face = [...many(900, 4.75, 16.05, -51.55, -51.53, 0, 1).map((q) => [q[0], 0.05 + R() * 1.0, q[2], 1.3]), ...many(700, 4.75, 16.05, -51.53, -50.87, 1.05, 1.3)];
  scatter(leaf, blade, face, ['#66852f', '#7e9a3a', '#4a6624']);
}
