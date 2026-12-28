// Scanned CC0 plants and rocks (Poly Haven), packed small; the tree is a four-view impostor of island_tree_02.
import * as THREE from 'three';

const BASE = () => (globalThis.__ASSET_BASE || 'assets/3d/') + 'opening/plants/';

export async function loadPlants() {
  const tl = new THREE.TextureLoader();
  const tex = (url, flip) => tl.loadAsync(BASE() + url).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = flip; t.anisotropy = 4; return t; });
  const meta = await fetch(BASE() + 'plants.json').then((r) => r.json());
  const out = { tree: await tex('tree.webp', true) };
  await Promise.all(Object.entries(meta).map(async ([name, list]) => {
    const [map, buf] = await Promise.all([tex(name + '.webp', false), fetch(BASE() + name + '.bin').then((r) => r.arrayBuffer())]);
    out[name] = {
      map,
      geos: list.map((m) => {
        const q = new Uint16Array(buf, m.p, m.nv * 3), uv = new Uint16Array(buf, m.uv, m.nv * 2);
        const pos = new Float32Array(m.nv * 3);
        for (let i = 0; i < pos.length; i++) pos[i] = m.min[i % 3] + q[i] / 65535 * (m.max[i % 3] - m.min[i % 3]);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uv.slice(), 2, true));
        g.setIndex(new THREE.BufferAttribute((m.i32 ? new Uint32Array(buf, m.i, m.ni) : new Uint16Array(buf, m.i, m.ni)).slice(), 1));
        g.computeVertexNormals();
        return g;
      }),
    };
  }));
  return out;
}

export function plantMaker(P, life, heavy) {
  let seed = 5;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // wind, from life.js; stronger at the tips
  const sway = (m, o) => { if (o && life && life.sway) life.sway(m, o); return m; };
  const mat = (name, tint, alpha = 0.45) => sway(new THREE.MeshStandardMaterial({ map: P[name].map, color: tint, alphaTest: name.startsWith('rock') ? 0 : alpha, side: THREE.DoubleSide, roughness: name.startsWith('rock') ? 0.9 : 0.75 }), name.startsWith('rock') ? null : { amount: name.startsWith('grass') ? 0.05 : 0.03, stiffness: 0.45, scale: name.startsWith('grass') ? 0.25 : 0.4 });
  const M = { shrub_03: mat('shrub_03', 0xb9c29a), shrub_04: mat('shrub_04', 0xaab690), grass_medium_01: mat('grass_medium_01', 0xc8c49a, 0.35), rock_moss_set_01: mat('rock_moss_set_01', 0xcfcabc) };
  const d = new THREE.Object3D();

  // spots: [x, z, scale, y]; one instanced mesh per variant
  function scatter(parent, name, spots, { shadow = true, squash = 1 } = {}) {
    // the densest grass clumps cost too much for what they add
    // grass mostly from the lightest clump; half the spots, each a little larger
    const grass = name === 'grass_medium_01', geos = grass ? [P[name].geos[0]] : P[name].geos;
    const thin = !grass && !name.startsWith('rock');
    geos.forEach((geo, v) => {
      const mine = (thin ? spots.filter((_, i) => i % 2 === 0) : spots).filter((_, i) => i % geos.length === v);
      if (!mine.length) return;
      const im = new THREE.InstancedMesh(geo, M[name], mine.length);
      mine.forEach(([x, z, s = 1, y = 0], i) => {
        d.position.set(x, y, z); d.rotation.set(0, R() * 6.283, 0);
        const k = s * (0.8 + R() * 0.45) * (thin ? 1.25 : 1); d.scale.set(k, k * squash, k); d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
      });
      im.castShadow = shadow && name.startsWith('rock'); im.receiveShadow = true;
      im.computeBoundingSphere();
      parent.add(im);
      if (heavy) heavy.push(im); // too fine to draw a second time in the wet floor
    });
  }

  // trees: camera-facing about the vertical, one of four scanned views
  const treeMats = [0, 1, 2, 3].map((v) => {
    const t = P.tree.clone(); t.repeat.set(0.25, 1); t.offset.set(v * 0.25, 0); t.needsUpdate = true;
    return sway(new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.35, color: 0x8e9c86, side: THREE.DoubleSide }), { amount: 0.07, stiffness: 0.7, scale: 1 });
  });
  const card = new THREE.PlaneGeometry(1, 1); card.translate(0, 0.5, 0);
  const W = 5.56, H = 3.48;
  const m4 = new THREE.Matrix4(), cam = new THREE.Vector3(), at = new THREE.Vector3(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), scl = new THREE.Vector3();
  function trees(parent, spots) {
    const sets = [[], [], [], []];
    for (const [x, z, sc = 2.2, y = 0] of spots) {
      const v = (R() * 4) | 0;
      const k = sc * (0.62 + R() * 0.8), tall = 0.82 + R() * 0.45, flip = R() < 0.5 ? -1 : 1;
      sets[v].push({ x: x + (R() - 0.5) * 2.4, y: y - 0.04, z: z + (R() - 0.5) * 2.4, sx: W * k * flip, sy: H * k * tall });
    }
    sets.forEach((set, v) => {
      if (!set.length) return;
      const im = new THREE.InstancedMesh(card, treeMats[v], set.length);
      im.frustumCulled = false;
      const face = (camera) => {
        cam.setFromMatrixPosition(camera.matrixWorld); im.worldToLocal(cam);
        set.forEach((t, i) => {
          at.set(t.x, t.y, t.z);
          q.setFromAxisAngle(Y, Math.atan2(cam.x - t.x, cam.z - t.z));
          m4.compose(at, q, scl.set(t.sx, t.sy, 1)); im.setMatrixAt(i, m4);
        });
        im.instanceMatrix.needsUpdate = true;
      };
      face({ matrixWorld: new THREE.Matrix4() });
      im.onBeforeRender = (r, s, camera) => face(camera);
      parent.add(im);
    });
  }
  return { scatter, trees, R, life };
}
