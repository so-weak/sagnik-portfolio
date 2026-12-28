// The ground of both places and the Bahaus campus, after sheets m16 and m18. Coordinates of the walk.
import * as THREE from 'three';
import { textTexture, rnd } from './tex.js';
import { lerp, smooth, clamp01, box, mesh } from './geo.js';
import { ground, FLOOR } from './nave.js';
import { hallPlan, academicPlan, sitePlan } from './plan.js';
import { buildGarden } from './garden.js';
import { pierMaterial } from '../../pier.js';

const AVENUE_Z = -78;
export const PIER = { x: 7.5, z: -77 };

export function buildCampus(scene, M, kit, plant) {
  const anim = [];
  const R = plant.R;
  const rise = (obj, p0, p1, depth) => anim.push((p) => { const f = smooth((p - p0) / (p1 - p0)); obj.visible = f > 0.001; obj.position.y = -depth * (1 - f); });
  const group = () => { const g = new THREE.Group(); scene.add(g); return g; };

  // ---------------------------------------------------------------- ground
  mesh([box(70, 0.4, 62, 0, -0.2, 32.5), box(62.6, 0.4, 8, -35.9, -0.2, -2.5), box(33.4, 0.4, 8, 21.3, -0.2, -2.5), box(2.1, 0.4, 8, -3.65, -0.205, -2.5), box(2.1, 0.4, 8, 3.65, -0.205, -2.5)], M.court, scene);
  mesh([box(78, 0.4, 170, -21, -0.215, -91.5)], M.yard, scene);
  // ground seen when looking back; it sits just under whatever the next chapter lays here
  mesh([box(52, 0.2, 170, 44, -0.16, -91.5)], M.yard, scene);
  const naveFloor = [box(9.6, 0.4, 51.7, 0, FLOOR - 0.2, -26.15), box(25.8, 0.4, 7.2, 4, FLOOR - 0.22, -47.6)];
  for (let i = 0; i < 5; i++) { const h = Math.max(0.02, FLOOR - 0.15 * (i + 1)); naveFloor.push(box(8, h, 0.36, 0, h / 2, -52 - i * 0.36 - 0.18)); }
  mesh(naveFloor, M.floor, scene);
  // paved walk, gravel margins and planted beds with kerbs
  mesh([box(7, 0.03, 30, 0, 0.0, -68), box(12, 0.03, 9, 8, 0.004, AVENUE_Z)], M.walk, scene, false).receiveShadow = true;
  mesh([box(1.6, 0.03, 20, -4.4, 0.002, 11), box(1.6, 0.03, 20, 6.8, 0.002, 11), box(5, 0.03, 1.5, -5.4, 0.006, 0.7), box(5, 0.03, 1.5, 5.6, 0.006, 0.7)], M.gravel, scene, false).receiveShadow = true;
  const beds = [[-14, 11, 17, 20], [16.5, 11, 17, 20]];
  const soil = [], kerb = [];
  for (const [x, z, w, d] of beds) {
    soil.push(box(w, 0.08, d, x, 0.03, z));
    for (const e of [-1, 1]) kerb.push(box(w + 0.3, 0.14, 0.15, x, 0.05, z + e * d / 2), box(0.15, 0.14, d + 0.3, x + e * w / 2, 0.05, z));
  }
  mesh(soil, M.soil, scene); mesh(kerb, M.concrete, scene);

  // ---------------------------------------------------------------- planting, leaves, rocks
  const scatterRect = (n, x0, x1, z0, z1, s, y = 0) => Array.from({ length: n }, () => [lerp(x0, x1, R()), lerp(z0, z1, R()), s, y]);
  const fore = group(), camp = group();
  anim.push((p) => { fore.visible = p < 0.34; camp.visible = p > 0.44; });
  plant.scatter(fore, 'grass_medium_01', [
    ...scatterRect(120, -12, -4.9, 1.5, 21, 2.4), ...scatterRect(80, 7.5, 14, 1.5, 21, 2.4),
    ...scatterRect(60, -5.2, -3.6, 1.0, 21, 1.1), ...scatterRect(50, 6.0, 7.4, 1.0, 21, 1.1),
    ...scatterRect(70, -11, -2.95, -0.2, 1.2, 1.3), ...scatterRect(70, 2.95, 11, -0.2, 1.2, 1.3),
    ...scatterRect(60, -11, 11, 12.9, 13.5, 1.2),
  ], { shadow: false });
  plant.scatter(fore, 'shrub_03', [...scatterRect(32, -11, -4.6, -1.6, -0.4, 2.6), ...scatterRect(32, 4.6, 11, -1.6, -0.4, 2.6), ...scatterRect(44, -15, -6.5, 4, 20, 2.8)]);
  plant.scatter(fore, 'rock_moss_set_01', [[-6.4, 15.5, 0.45], [-9, 8, 0.6], [9.5, 6, 0.4]]);
  // boughs just out of frame, on the sun's side, so the left of the first view lies in shade
  {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'); g.fillStyle = '#fff';
    for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(14 + R() * 100, 14 + R() * 100, 3 + R() * 7, 0, 7); g.fill(); }
    const card = new THREE.PlaneGeometry(2.6, 2.6);
    const im = new THREE.InstancedMesh(card, new THREE.MeshStandardMaterial({ color: 0x2c3018, map: new THREE.CanvasTexture(cv), alphaTest: 0.5, side: THREE.DoubleSide }), 260);
    const d = new THREE.Object3D();
    [[-27, 10, 7, 110], [-27, 9.5, 18, 80], [-24, 8, 1, 70]].reduce((k, [x, y, z, n]) => {
      for (let i = 0; i < n; i++, k++) { d.position.set(x + (R() - 0.5) * 3, y + (R() - 0.5) * 6, z + (R() - 0.5) * 8); d.rotation.set(R() * 3, R() * 6, R() * 3); d.updateMatrix(); im.setMatrixAt(k, d.matrix); }
      return k;
    }, 0);
    im.castShadow = true; im.computeBoundingSphere(); fore.add(im); if (kit.heavy) kit.heavy.push(im);
  }
  // fallen leaves lie in drifts at the foot of things
  {
    const leaf = new THREE.PlaneGeometry(0.09, 0.055); leaf.rotateX(-Math.PI / 2);
    const lm = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), 1100);
    const d = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < 1100; i++) {
      const edge = R() < 0.65, sx = R() < 0.5 ? -1 : 1;
      const x = edge ? sx * (3.2 + Math.pow(R(), 2) * 2.4) + (sx > 0 ? 0.9 : 0) : lerp(-7, 8, R()), z = lerp(0.4, 24, R());
      d.position.set(x, 0.012 + R() * 0.012, z); d.rotation.set((R() - 0.5) * 0.5, R() * 6.28, (R() - 0.5) * 0.5); d.scale.setScalar(0.7 + R() * 0.8); d.updateMatrix();
      lm.setMatrixAt(i, d.matrix); lm.setColorAt(i, c.setHSL(0.06 + R() * 0.08, 0.35 + R() * 0.25, 0.1 + R() * 0.16));
    }
    lm.receiveShadow = true; fore.add(lm); if (kit.heavy) kit.heavy.push(lm);
  }
  plant.trees(fore, [[-8.4, 9.5, 1.9], [-10.5, 3.5, 2.1], [-17, 6, 2.7], [-13, -3.5, 2.2], [-22, 15, 3.0], [-19, -7, 2.8], [-29, 1, 3.4], [17, 3, 2.4], [15, -5, 2.0], [-9.5, -4.5, 1.5], [-26, 26, 3.2]]);

  plant.scatter(camp, 'grass_medium_01', [
    ...scatterRect(40, -16.5, -8.5, -74.5, -68.5, 1.8), ...scatterRect(30, 3.5, 9.5, -92, -85, 1.8),
  ], { shadow: false });
  plant.scatter(camp, 'shrub_03', [
    ...Array.from({ length: 40 }, (_, i) => [-4.9 - (i % 2) * 0.55 - R() * 0.2, -56 - (i >> 1) * 0.6, 2.1]),
    ...scatterRect(28, 5.5, 8.3, -68, -58, 2.6), ...scatterRect(40, -16, -9, -74, -68, 2.8),
  ]);
  plant.scatter(camp, 'rock_moss_set_01', [[-9.4, -76.5, 0.8], [-10.6, -75.4, 0.5]]);
  buildGarden(camp, M, plant, kit.heavy);
  plant.trees(camp, [
    // behind the gateway, seen between its piers
    [14, -31, 2.3], [9, -27, 2.0], [16.5, -40, 2.1], [-9, -30, 2.4], [-13, -40, 2.2], [12, -21, 2.6],
    // the campus edge, the tree row of the site plan
    [-31, -46, 2.8], [-35, -56, 3.0], [-32, -66, 2.6], [-29, -76, 2.9], [-33, -84, 2.5], [-26, -90, 2.7], [-22, -99, 3.0],
    [-16, -108, 2.4], [-7, -114, 2.8], [6, -113, 2.3], [12, -110, 2.9], [16, -106, 2.0], [-30, -36, 2.7], [-22, -30, 2.4],
    [-40, -70, 3.6], [-41, -96, 3.8], [-18, -115, 3.6], [2, -118, 3.4], [15, -116, 3.6], [-44, -48, 3.8],
  ]);

  // ---------------------------------------------------------------- the tree belt closing every distance
  {
    const beyond = group(), north = [], around = [];
    for (let x = -66; x < 66; x += 4 + R() * 3) if (Math.abs(x - 1) > 7) north.push([x, -30 - Math.abs(x) * 0.12 - R() * 10 - (x > -20 && x < 24 ? 0 : -14), 3.2 + R() * 1.6]);
    for (let x = -100; x < 60; x += 5 + R() * 4) around.push([x, -138 - R() * 14, 3.6 + R() * 1.8]);
    for (let z = -120; z < 46; z += 6 + R() * 4) around.push([-52 - R() * 10, z, 3.4 + R() * 1.6], [46 + R() * 10, z, 3.4 + R() * 1.6]);
    const near = new THREE.Group(); beyond.add(near);
    plant.trees(near, north); plant.trees(beyond, around);
    anim.push((p) => { near.visible = p < 0.56; });
  }

  // ---------------------------------------------------------------- academic block of sheet m18
  const block = group(), at = new THREE.Group(); block.add(at);
  at.position.set(-18, 0, -64); at.rotation.y = 2.29;
  {
    const W = [], D = [], K = [], G = [], F = [], E = [], Y = [], Q = [];
    // white shell
    Y.push(box(13, 7.2, 0.35, -0.5, 3.6, -4), box(0.35, 7.2, 7.8, -7, 3.6, -0.2), box(0.3, 7.2, 8, 6.2, 3.6, -0.1));
    W.push(box(1.7, 3.4, 1.3, 5.4, 5.6, 3.9));
    W.push(box(3.8, 4.2, 6.5, 13.5, 2.1, -0.5), box(4.1, 0.16, 6.8, 13.5, 4.28, -0.5));
    for (const x of [12.6, 13.6, 14.6]) K.push(box(0.32, 1.5, 0.06, x, 2.5, 2.77));
    // dark overhanging roofs and the balcony slab
    D.push(box(14.4, 0.5, 10.2, -0.6, 7.45, 0.35), box(14.6, 0.09, 10.4, -0.6, 7.74, 0.35), box(5.9, 0.42, 9.4, 9, 9.25, 0.1));
    D.push(box(13.2, 0.36, 8.9, -0.5, 3.78, 0.35));
    for (let y = 4.25; y <= 4.95; y += 0.175) K.push(box(11.6, 0.028, 0.028, -1.2, y, 4.72));
    for (let x = -6.9; x <= 4.6; x += 1.15) K.push(box(0.04, 1.05, 0.04, x, 4.45, 4.72));
    K.push(box(11.7, 0.06, 0.09, -1.2, 5.0, 4.72));
    // curtain walls: ground floor proud, upper floor set back behind the balcony
    const curtain = (x0, x1, y0, y1, z, step, rails) => {
      G.push(box(x1 - x0, y1 - y0, 0.04, (x0 + x1) / 2, (y0 + y1) / 2, z));
      const n = Math.round((x1 - x0) / step);
      for (let i = 0; i <= n; i++) K.push(box(0.07, y1 - y0, 0.14, x0 + i * (x1 - x0) / n, (y0 + y1) / 2, z + 0.03));
      for (const y of [y0 + 0.04, ...rails, y1 - 0.04]) K.push(box(x1 - x0, 0.07, 0.14, (x0 + x1) / 2, y, z + 0.03));
    };
    curtain(-6.8, 6.0, 0.05, 3.6, 3.7, 1.07, [2.65]);
    curtain(-6.8, 4.5, 3.96, 7.2, 2.4, 1.13, [6.3]);
    curtain(6.4, 11.6, 0.05, 9.05, 3.9, 0.87, [1.55, 3.05, 4.55, 6.05, 7.55]);
    K.push(box(0.12, 9, 0.12, 11.6, 4.5, -0.9)); G.push(box(0.04, 9, 4.8, 11.6, 4.5, 1.5));
    for (let z = -0.9; z <= 3.9; z += 0.96) K.push(box(0.1, 9, 0.06, 11.62, 4.5, z));
    // the stair seen through the glazed corner
    for (let f = 0; f < 4; f++) {
      const y0 = 0.1 + f * 2.2, dir = f % 2 ? -1 : 1;
      const run = box(4.6, 0.18, 1.1, 0, 0, 0); run.rotateZ(dir * 0.46); run.translate(9, y0 + 1.1, 2.6 - (f % 2) * 1.2); W.push(run);
      for (const dy of [0.55, 0.95]) { const r = box(4.6, 0.04, 0.04); r.rotateZ(dir * 0.46); r.translate(9, y0 + 1.1 + dy, 3.15 - (f % 2) * 1.2); K.push(r); }
      W.push(box(1.0, 0.14, 2.6, 9 + dir * 2.0, y0 + 2.2, 2.0));
    }
    // inside: warm floors, a rear partition and lit strips under each ceiling
    F.push(box(12.6, 0.06, 7.4, -0.5, 0.06, -0.2), box(12.6, 0.06, 6.2, -0.5, 4.0, -0.8), box(12.6, 0.3, 0.2, -0.5, 0.2, -1.6));
    Q.push(box(12.6, 3.1, 0.2, -0.5, 1.9, -1.62), box(11.2, 3.0, 0.2, -1.2, 5.55, -1.62));
    for (let x = -5.6; x <= 4.6; x += 1.7) K.push(box(0.9, 0.06, 0.6, x, 0.95, 0.4), box(0.9, 0.06, 0.6, x, 4.85, 0.2), box(0.05, 0.9, 0.05, x, 0.5, 0.4), box(0.05, 0.85, 0.05, x, 4.45, 0.2));
    for (const x of [-5.2, -2.4, 0.4, 3.2]) { E.push(box(1.7, 0.04, 0.14, x, 3.55, 1.6), box(1.7, 0.04, 0.14, x, 7.14, 0.6)); }
    // the workshops: a painted back wall, warm under each lamp and falling to dark corners
    const room = textTexture(1024, 256, (g, w, h) => {
      g.fillStyle = '#241b15'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) {
        const x = w * (0.11 + i * 0.235), r = g.createRadialGradient(x, 26, 6, x, 60, 190);
        r.addColorStop(0, 'rgba(255,214,160,.95)'); r.addColorStop(0.4, 'rgba(178,126,80,.55)'); r.addColorStop(1, 'rgba(60,40,28,0)');
        g.fillStyle = r; g.fillRect(0, 0, w, h);
      }
      // pinned drawings, shelves with models, a doorway into the next room
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${190 + R() * 50 | 0},${178 + R() * 45 | 0},${155 + R() * 40 | 0},${0.25 + R() * 0.3})`; g.fillRect(30 + R() * 620, 70 + R() * 60, 16 + R() * 26, 20 + R() * 24); }
      g.fillStyle = 'rgba(28,19,13,.85)';
      for (const y of [96, 140]) { g.fillRect(700, y, 240, 5); for (let x = 706; x < 930; x += 12 + R() * 20) { const k = 8 + R() * 26; g.fillRect(x, y - k, 8 + R() * 12, k); } }
      g.fillRect(470, 96, 66, 160); g.fillRect(0, 196, w, 6);
      const d = g.createLinearGradient(0, 130, 0, h); d.addColorStop(0, 'rgba(10,8,8,0)'); d.addColorStop(1, 'rgba(10,8,8,.75)');
      g.fillStyle = d; g.fillRect(0, 0, w, h);
    });
    const back = new THREE.MeshStandardMaterial({ color: 0x15110e, emissive: 0xffffff, emissiveMap: room, emissiveIntensity: 1.5, roughness: 1 });
    // benches, stools and pendant lamps standing in the depth of each floor
    const T = [], P = [];
    for (const [floor, ceil] of [[0.09, 3.6], [4.03, 7.2]]) {
      for (const [x, z] of [[-5.3, 0.9], [-2.6, -0.5], [0.2, 1.0], [3.1, -0.4]]) {
        T.push(box(1.7, 0.07, 0.8, x, floor + 0.86, z));
        for (const dx of [-0.75, 0.75]) K.push(box(0.06, 0.82, 0.6, x + dx, floor + 0.42, z));
        for (const dx of [-0.4, 0.45]) { T.push(box(0.34, 0.06, 0.34, x + dx, floor + 0.55, z + 0.65)); K.push(box(0.05, 0.52, 0.05, x + dx, floor + 0.27, z + 0.65)); }
        T.push(box(0.3, 0.22, 0.24, x + 0.4, floor + 1.0, z - 0.1));
        K.push(box(0.015, ceil - floor - 2.55, 0.015, x, (ceil + floor + 2.55) / 2, z));
        P.push(box(0.34, 0.1, 0.34, x, floor + 2.5, z));
      }
    }
    const pane = M.glass.clone(); pane.color.setHex(0x8fa6bc); pane.opacity = 0.2; pane.envMapIntensity = 3.2;
    mesh(W, M.plaster, at); mesh(Y, M.earth, at); mesh(Q, back, at, false); mesh(D, M.roof, at); mesh(K, M.iron, at); mesh(F, M.timber, at); mesh(E.concat(P), M.lamp, at, false); mesh(T, M.timber, at, false); mesh(G, pane, at, false);
  }
  rise(block, 0.47, 0.585, 10.5);

  // the white wing beside the gateway, with its doorway and porthole (m16)
  const wing = group();
  {
    const W = [box(2.6, 6.2, 0.5, -11.4, 3.1, -50), box(2.0, 6.2, 0.5, -5.9, 3.1, -50), box(3.2, 3.0, 0.5, -8.5, 4.7, -50), box(0.5, 6.2, 5, -12.5, 3.1, -47.6), box(0.5, 6.2, 5, -5.1, 3.1, -47.6)];
    mesh(W, M.earth, wing);
    mesh([box(8.4, 0.34, 6, -8.8, 6.36, -47.6)], M.roof, wing);
    const ring = new THREE.TorusGeometry(0.72, 0.07, 10, 48).toNonIndexed(); ring.translate(-8.5, 4.6, -50.27);
    mesh([ring, box(1.44, 0.05, 0.05, -8.5, 4.6, -50.27), box(0.05, 1.44, 0.05, -8.5, 4.6, -50.27)], M.iron, wing);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.7, 48), M.pool); disc.position.set(-8.5, 4.6, -50.262); disc.rotation.y = Math.PI; wing.add(disc);
  }
  rise(wing, 0.48, 0.58, 7);

  // round sign disc on its plinth
  const discG = group(), disc = new THREE.Group(); discG.add(disc);
  disc.position.set(-5.8, 0, -63.6); disc.rotation.y = 0.7;
  {
    const cyl = new THREE.CylinderGeometry(1.7, 1.7, 0.36, 72).toNonIndexed(); cyl.rotateX(Math.PI / 2); cyl.translate(0, 2.1, 0);
    mesh([cyl, box(0.16, 0.7, 0.26, -0.3, 0.35, 0), box(2.8, 0.14, 0.9, -0.15, 0.1, 0)], M.plaster, disc);
    const face = textTexture(1024, 1024, (g) => {
      g.scale(2, 2);
      g.fillStyle = '#211a17'; g.beginPath(); g.arc(256, 256, 232, 0, 7); g.fill();
      g.fillStyle = '#e8e3d8'; g.fillRect(224, 40, 10, 432); g.fillRect(134, 122, 86, 86); g.fillRect(192, 290, 30, 14); g.fillRect(180, 324, 42, 14); g.fillRect(192, 358, 30, 50);
      g.font = '300 31px Jost, "Century Gothic", sans-serif';
      ['Bauhaus', 'School of', 'Architecture', '& Design'].forEach((s, i) => g.fillText(s, 252, 196 + i * 50));
    });
    const fm = new THREE.Mesh(new THREE.CircleGeometry(1.69, 72), new THREE.MeshStandardMaterial({ map: face, roughness: 0.55 }));
    fm.position.set(0, 2.1, 0.185); fm.receiveShadow = true; disc.add(fm);
    const back = fm.clone(); back.position.z = -0.185; back.rotation.y = Math.PI; disc.add(back);
  }
  rise(discG, 0.51, 0.6, 4.5);

  // reflecting pool in its concrete kerb
  const pool = group();
  mesh([box(8.8, 0.05, 1.7, -10.4, 0.085, -56.2)], M.pool, pool, false);
  if (plant.life && plant.life.ripples) plant.life.ripples(M.pool);
  mesh([box(9.2, 0.24, 0.22, -10.4, 0.1, -55.24), box(9.2, 0.24, 0.22, -10.4, 0.1, -57.16), box(0.22, 0.24, 2.1, -14.9, 0.1, -56.2), box(0.22, 0.24, 2.1, -5.9, 0.1, -56.2)], M.black, pool);

  // glazed ground floor behind the piers, handrails to the steps
  const under = group();
  {
    const K = [], G = [box(9.6, 4.6, 0.04, 10.8, FLOOR + 2.3, -44.6)];
    for (let x = 6; x <= 15.6; x += 1.2) K.push(box(0.07, 4.6, 0.12, x, FLOOR + 2.3, -44.6));
    for (const y of [0.1, 2.9, 4.6]) K.push(box(9.7, 0.08, 0.12, 10.8, FLOOR + y, -44.6));
    for (const x of [-3.6, 3.6]) {
      const rail = box(0.05, 0.05, 2.1); rail.rotateX(-0.39); rail.translate(x, 1.35, -52.8); K.push(rail);
      for (let i = 0; i < 3; i++) K.push(box(0.04, 0.95, 0.04, x, ground(-52.1 - i * 0.75) + 0.47, -52.1 - i * 0.75));
    }
    mesh(K, M.iron, under); mesh(G, M.glass, under, false);
  }
  rise(under, 0.5, 0.6, 7);

  // lamp posts with globe caps
  const lamps = group();
  {
    const posts = [], globes = [], hats = [];
    for (const [x, z] of [[-3.9, -56], [3.9, -61], [-3.9, -67], [3.9, -71], [-13, -73], [9, -88], [-24, -52]]) {
      posts.push(box(0.09, 3.9, 0.09, x, 1.95, z), box(0.22, 0.12, 0.22, x, 0.06, z));
      const s = new THREE.SphereGeometry(0.17, 16, 10).toNonIndexed(); s.translate(x, 3.98, z); globes.push(s);
      const c = new THREE.SphereGeometry(0.28, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2.6).toNonIndexed(); c.translate(x, 3.98, z); hats.push(c);
    }
    mesh([...posts, ...hats], M.iron, lamps); mesh(globes, M.lamp, lamps, false);
  }
  rise(lamps, 0.52, 0.61, 4.6);

  // one black steel pier of the court, which the walk slips behind at the end
  const pier = mesh([box(0.9, 8, 0.9, PIER.x, 4, PIER.z), box(1.06, 0.1, 1.06, PIER.x, 0.05, PIER.z)], pierMaterial(THREE, { x: PIER.x, z: PIER.z, half: 0.45 }), scene);

  // ---------------------------------------------------------------- birds, route, drawings, wet sheen
  if (kit.birds) {
    const flocks = [kit.birds(34, { spread: 9, size: 0.55, color: 0x33403f, seed: 3 }), kit.birds(16, { spread: 6, size: 0.42, color: 0x33403f, seed: 9 })];
    flocks[0].position.set(-20, 15, -38); flocks[1].position.set(10, 17, -34);
    flocks.forEach((f) => { scene.add(f); anim.push((p) => { f.visible = p > 0.66; }); });
  }
  if (kit.redLine) {
    const pts = [[0.35, 0, 27]];
    for (let z = 16; z > 2; z -= 3) pts.push([0.55 * smooth((z - 2) / 16) - 0.2, 0, z]);
    pts.push([-0.2, 0, 1.55]);
    for (let z = 1.45; z > -0.4; z -= 0.12) pts.push([-0.15, ground(z - 0.06) + 0.012, z]);
    pts.push([0, FLOOR + 0.014, -1], [0, FLOOR + 0.014, -51.9]);
    for (let z = -52.1; z > -54; z -= 0.12) pts.push([0, ground(z) + 0.022, z]);
    pts.push([0, 0.028, -58], [0.4, 0.028, -66], [1.4, 0.028, -73], [3.4, 0.028, -76.8], [PIER.x - 0.4, 0.028, PIER.z - 0.7]);
    scene.add(kit.redLine(pts.map((q) => new THREE.Vector3(q[0], q[1] || 0.014, q[2])), { width: 0.075, y: 0 }));
  }
  if (kit.planLines) {
    const at3 = (lines, y) => lines.map((l) => l.map(([x, z]) => new THREE.Vector3(x, y, z)));
    const hall = kit.planLines(at3(hallPlan(), FLOOR + 0.008), { width: 0.075, y: 0 });
    const acad = kit.planLines(at3(academicPlan(), 0.03), { width: 0.07, y: 0 });
    const site = kit.planLines(at3(sitePlan(), 0.022), { width: 0.11, y: 0 });
    scene.add(hall, acad, site);
    anim.push((p) => { hall.draw = clamp01((p - 0.225) / 0.17); acad.draw = clamp01((p - 0.46) / 0.14); site.draw = clamp01((p - 0.5) / 0.2); });
  }
  if (kit.reflectFloor) {
    const fore = kit.reflectFloor({ x0: -14, x1: 14, z0: 1.6, z1: 30 }, { roughness: 0.2, strength: 0.6, y: 0.016 });
    const hall = kit.reflectFloor({ x0: -4.8, x1: 4.8, z0: -51.8, z1: -0.4 }, { roughness: 0.42, strength: 0.55, y: FLOOR + 0.004 });
    scene.add(fore, hall);
    anim.push((p) => { fore.visible = p < 0.2; hall.visible = p >= 0.2 && p < 0.655; });
  }

  return { pier, update(p) { for (const f of anim) f(p); } };
}
