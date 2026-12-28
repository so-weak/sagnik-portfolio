// Fallen leaves, petals and paper: tumble with drag, settle, slide, and stay where they land.
// World space, one instanced mesh per kind, pooled. Resting pieces cost nothing.
import * as THREE from 'three';

function shape(kind) {
  const pos = [], col = [];
  const c = new THREE.Color();
  const tri = (a, b, d, k = 1) => { for (const v of [a, b, d]) { pos.push(...v); col.push(k, k, k); } };
  if (kind === 'paper') {
    const W = 0.21, H = 0.297, N = 6;
    for (let i = 0; i < N; i++) {
      const z0 = (i / N - 0.5) * H, z1 = ((i + 1) / N - 0.5) * H;
      const y0 = Math.sin(i / N * 3.5) * 0.018, y1 = Math.sin((i + 1) / N * 3.5) * 0.018;
      tri([-W / 2, y0, z0], [W / 2, y0 * 0.4, z0], [W / 2, y1 * 0.4, z1], 0.94 + (i % 2) * 0.06);
      tri([-W / 2, y0, z0], [W / 2, y1 * 0.4, z1], [-W / 2, y1, z1], 0.94 + (i % 2) * 0.06);
    }
  } else {
    // unit length 1 along z, scaled per piece: a pointed curled leaf, or a rounded cupped petal
    const leaf = kind === 'leaves';
    const st = leaf ? [[-0.5, 0], [-0.3, 0.22], [-0.05, 0.31], [0.22, 0.22], [0.5, 0]] : [[-0.5, 0.04], [-0.2, 0.3], [0.15, 0.43], [0.4, 0.3], [0.5, 0.02]];
    const curl = leaf ? 0.14 : 0.22;
    const P = (z, x) => [x, curl * (z * z * 1.6 + x * x * 2.2) + (leaf ? 0.03 * x : 0), z];
    for (let i = 0; i < st.length - 1; i++) {
      const [z0, w0] = st[i], [z1, w1] = st[i + 1];
      const k = leaf ? [1, 0.82] : [1, 0.93];
      tri(P(z0, 0), P(z0, w0), P(z1, w1), k[0]); tri(P(z0, 0), P(z1, w1), P(z1, 0), k[0]);
      tri(P(z0, -w0), P(z0, 0), P(z1, 0), k[1]); tri(P(z0, -w0), P(z1, 0), P(z1, -w1), k[1]);
    }
    if (leaf) tri([-0.012, 0, 0.45], [0.012, 0, 0.45], [0.03, 0.06, 0.72], 0.6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const KIND = {
  // fall speed m/s, air drag, flutter push, size m
  leaves: { cap: 160, count: 40, fall: 1.0, drag: 1.7, flutter: 2.2, size: [0.075, 0.14], colors: [0x6e4a1e, 0x8a6424, 0x5b3a1c, 0x9a7a35, 0x6a5a2a, 0x4a2f1a] },
  petals: { cap: 120, count: 30, fall: 0.6, drag: 2.6, flutter: 1.6, size: [0.035, 0.055], colors: [0xb04a6a, 0xc7708a, 0xa83c5c, 0xd9a0ac] },
  paper: { cap: 6, count: 1, fall: 0.8, drag: 2.0, flutter: 3.4, size: [1, 1.1], colors: [0xd8d3c6, 0xcfc8b8] },
};

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), col = new THREE.Color();

export function createFall(scene, wind, rng) {
  const sets = {};
  for (const kind in KIND) {
    const k = KIND[kind];
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: kind === 'paper' ? 0.85 : 0.7, emissive: kind === 'paper' ? 0x2a2926 : 0x000000 });
    const mesh = new THREE.InstancedMesh(shape(kind), mat, k.cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.visible = false; mesh.receiveShadow = true; mesh.name = 'life-' + kind;
    m4.makeScale(0, 0, 0);
    for (let i = 0; i < k.cap; i++) { mesh.setMatrixAt(i, m4); mesh.setColorAt(i, col.setHex(k.colors[0])); }
    scene.add(mesh);
    const items = Array.from({ length: k.cap }, () => ({
      state: 0, owner: null, pos: new THREE.Vector3(), vel: new THREE.Vector3(),
      rx: 0, ry: 0, rz: 0, sx: 0, sz: 0, sy: 0, floor: 0, size: 1, seed: 0, wait: 0, rest: 0, hops: 0,
    }));
    sets[kind] = { kind, k, mesh, items, at: 0 };
  }

  const write = (set, i, it) => {
    e.set(it.rx, it.ry, it.rz);
    m4.compose(it.pos, q.setFromEuler(e), s.setScalar(it.size));
    set.mesh.setMatrixAt(i, m4);
  };

  // from: world Vector3; to: world Vector3 or null; floor: world y
  function spawn(kind, from, to, floor, { count, area } = {}) {
    const set = sets[kind], k = set.k;
    const n = Math.min(count ?? k.count, k.cap);
    const a = area || (kind === 'paper' ? [1, 0.2, 1] : from.y - floor < 1 ? [6, 0.1, 6] : [4, 1.2, 4]);
    const ground = from.y - floor < 0.8;
    const owner = { flying: 0, age: 0, done: false, to: to ? to.clone() : null, from: from.clone() };
    if (ground) wind.blow(1.1);
    for (let j = 0; j < n; j++) {
      const i = set.at; set.at = (set.at + 1) % k.cap;
      const it = set.items[i];
      it.owner = owner; it.state = 1; it.seed = rng() * 100;
      it.size = k.size[0] + rng() * (k.size[1] - k.size[0]);
      it.floor = floor + 0.008 + rng() * 0.018;
      it.pos.set(from.x + (rng() - 0.5) * a[0], Math.max(it.floor, from.y + (rng() - 0.5) * a[1]), from.z + (rng() - 0.5) * a[2]);
      it.vel.set((rng() - 0.5) * 0.4, -rng() * 0.3, (rng() - 0.5) * 0.4);
      it.rx = rng() * 6.3; it.ry = rng() * 6.3; it.rz = rng() * 6.3;
      it.sx = (rng() - 0.5) * 9; it.sy = (rng() - 0.5) * 4; it.sz = (rng() - 0.5) * 7;
      it.rest = 0; it.hops = kind === 'paper' ? 7 + Math.floor(rng() * 5) : ground ? 1 + Math.floor(rng() * 3) : 0;
      // petals and falling leaves let go one after another, ground litter lifts as the gust reaches it
      it.wait = ground ? rng() * 1.6 : rng() * (kind === 'petals' ? 9 : kind === 'paper' ? 0.2 : 5);
      if (ground) { it.state = 3; it.pos.y = it.floor; it.rx = 0; it.rz = 0; }
      set.mesh.setColorAt(i, col.setHex(k.colors[Math.floor(rng() * k.colors.length)]));
      // falling pieces appear only when they let go
      if (it.state === 1 && it.wait > 0) { m4.makeScale(0, 0, 0); set.mesh.setMatrixAt(i, m4); } else write(set, i, it);
      owner.flying++;
    }
    set.mesh.instanceColor.needsUpdate = true; set.mesh.instanceMatrix.needsUpdate = true; set.mesh.visible = true;
    return {
      update(dt) { owner.age += dt; if (owner.age > 25) owner.done = true; return !owner.done && owner.flying > 0; },
      end() { owner.done = true; },
    };
  }

  function update(dt, t) {
    for (const key in sets) {
      const set = sets[key];
      if (!set.mesh.visible) continue;
      const k = set.k;
      let dirty = false;
      for (let i = 0; i < set.items.length; i++) {
        const it = set.items[i];
        if (it.state === 0 || it.state === 2) continue;
        dirty = true;
        const o = it.owner;
        if (it.wait > 0) { it.wait -= dt; if (it.wait > 0) continue; if (it.state === 3) kick(it, o); }
        if (it.state === 3) kick(it, o);
        const dir = wind.direction.value;
        const wsp = wind.speedAt(it.pos.x, it.pos.z);
        const height = it.pos.y - it.floor;
        // less wind near the ground
        const w = wsp * Math.min(1, 0.45 + height * 0.5);
        let wx = dir.x * w, wz = dir.z * w;
        if (o.to) { const dx = o.to.x - o.from.x, dz = o.to.z - o.from.z, l = Math.hypot(dx, dz) || 1; const push = key === 'paper' ? 1.3 + w * 0.6 : 0.4 + w * 0.5; wx = dx / l * push + wx * 0.3; wz = dz / l * push + wz * 0.3; }
        if (it.state === 1) {
          const sw = Math.sin(t * 3.1 + it.seed) , cw = Math.cos(t * 2.3 + it.seed * 2);
          it.vel.x += ((wx - it.vel.x) * k.drag + sw * k.flutter * Math.cos(it.ry)) * dt;
          it.vel.z += ((wz - it.vel.z) * k.drag + sw * k.flutter * Math.sin(it.ry)) * dt;
          // lift varies with attitude: it stalls, then slips down again
          it.vel.y += ((-k.fall * (1 + 0.7 * cw) - it.vel.y) * k.drag * 1.5) * dt;
          it.pos.addScaledVector(it.vel, dt);
          const tumble = 0.35 + 0.65 * Math.min(1, Math.hypot(it.vel.x, it.vel.z) * 0.6);
          it.rx += it.sx * dt * tumble * 0.7; it.ry += it.sy * dt * 0.6; it.rz += (it.sz * 0.3 + sw * 3) * dt * tumble;
          if (it.pos.y <= it.floor) {
            it.pos.y = it.floor;
            if (it.hops > 0 && wsp > (key === 'paper' ? 0.2 : 1.2)) { it.hops--; it.vel.y = (key === 'paper' ? 0.7 : 0.4) + rng() * 0.9; it.vel.x *= 0.8; it.vel.z *= 0.8; }
            else { it.state = 4; it.vel.y = 0; }
          }
        } else {
          // sliding: friction, settle flat
          const f = Math.exp(-3.2 * dt);
          it.vel.x *= f; it.vel.z *= f;
          it.pos.x += it.vel.x * dt; it.pos.z += it.vel.z * dt;
          const a = 1 - Math.exp(-9 * dt);
          it.rx += (Math.round(it.rx / 6.2832) * 6.2832 - it.rx) * a;
          it.rz += (Math.round(it.rz / 6.2832) * 6.2832 - it.rz) * a;
          it.ry += it.sy * dt * Math.min(1, Math.hypot(it.vel.x, it.vel.z));
          it.rest += dt;
          if (it.rest > 1.1) { it.state = 2; o.flying--; }
        }
        write(set, i, it);
      }
      if (dirty) set.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  function kick(it, o) {
    if (it.wait > 0) return;
    it.state = 1;
    const dir = wind.direction.value;
    it.vel.set(dir.x * (1 + rng() * 2) + (rng() - 0.5), 0.3 + rng() * rng() * 2.2, dir.z * (1 + rng() * 2) + (rng() - 0.5));
    it.pos.y = it.floor + 0.01;
  }

  return { spawn, update, sets };
}
