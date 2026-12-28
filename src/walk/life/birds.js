// Birds: one small mesh per species (instanced, pooled), wings flapped in the vertex shader.
// Metres, facing -z. aWing = span fraction 0..1; aAnim = phase, amplitude (rad), dihedral (rad), alpha.
import * as THREE from 'three';
import { chain } from './patch.js';

const SPEC = {
  crow: {
    span: 0.92, root: 0.035, body: 0.46, girth: 0.062, col: [0x131316, 0x131316, 0x131316, 0x131316], neck: 0x4a4744,
    // station: span fraction, leading z, trailing z
    wing: [[0, -0.075, 0.085], [0.25, -0.095, 0.1], [0.5, -0.095, 0.1], [0.75, -0.075, 0.085], [1, 0.0, 0.04]], fingers: 5,
    tail: [[-0.035, 0.14], [-0.07, 0.31], [-0.03, 0.345], [0.03, 0.345], [0.07, 0.31], [0.035, 0.14]],
    hz: 3.3, amp: 0.72, speed: 8.5, size: 1,
  },
  kite: {
    span: 1.55, root: 0.05, body: 0.58, girth: 0.075, col: [0x2c1f16, 0x3b2a1c, 0x5d4730, 0x1d150f], neck: 0x4b3a28,
    wing: [[0, -0.1, 0.13], [0.22, -0.13, 0.14], [0.45, -0.15, 0.13], [0.72, -0.12, 0.12], [1, -0.04, 0.08]], fingers: 6,
    // forked tail
    tail: [[-0.045, 0.18], [-0.14, 0.45], [-0.045, 0.405], [0, 0.375], [0.045, 0.405], [0.14, 0.45], [0.045, 0.18]],
    hz: 1.9, amp: 0.5, speed: 8, size: 1,
  },
  gull: {
    span: 1.35, root: 0.045, body: 0.55, girth: 0.072, col: [0xdedcd6, 0x8d949c, 0x838a93, 0x17171a], neck: 0xe6e3dc,
    // wrist forward, then a long swept point
    wing: [[0, -0.07, 0.085], [0.24, -0.12, 0.06], [0.45, -0.145, 0.025], [0.72, -0.075, 0.045], [1, 0.085, 0.092]], fingers: 0,
    tail: [[-0.04, 0.17], [-0.075, 0.31], [0.075, 0.31], [0.04, 0.17]],
    hz: 2.6, amp: 0.55, speed: 7, size: 1,
  },
  pigeon: {
    span: 0.68, root: 0.035, body: 0.34, girth: 0.058, col: [0x5c626d, 0x858b95, 0x2b2b33, 0x34353d], neck: 0x3d4a4c,
    wing: [[0, -0.055, 0.075], [0.25, -0.08, 0.085], [0.5, -0.085, 0.07], [0.75, -0.05, 0.055], [1, 0.035, 0.05]], fingers: 0,
    tail: [[-0.028, 0.1], [-0.07, 0.215], [-0.03, 0.232], [0.03, 0.232], [0.07, 0.215], [0.028, 0.1]],
    hz: 8.5, amp: 0.95, speed: 10, size: 1,
  },
};

export function birdGeometry(name) {
  const s = SPEC[name], pos = [], col = [], wing = [];
  const c = new THREE.Color();
  const tri = (a, b, d, hex, wa = 0, wb = 0, wd = 0) => {
    c.setHex(hex);
    for (const v of [a, b, d]) { pos.push(v[0], v[1], v[2]); col.push(c.r, c.g, c.b); }
    wing.push(wa, wb, wd);
  };
  const [bodyC, wingC, midC, tipC] = s.col;
  // body and head: a spindle of rings (z, radius, y)
  const L = s.body, G = s.girth;
  const rings = [[-0.56, 0.02, 0.012], [-0.46, 0.3, 0.02], [-0.37, 0.55, 0.022], [-0.29, 0.46, 0.012], [-0.14, 0.86, 0], [0.04, 1, -0.004], [0.22, 0.68, 0], [0.4, 0.24, 0.004]]
    .map(([z, r, y]) => [z * L * 0.78, r * G, y * L]);
  const N = 7;
  const at = (r, i) => { const a = i / N * Math.PI * 2; return [Math.cos(a) * r[1], r[2] + Math.sin(a) * r[1] * 0.95, r[0]]; };
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < N; i++) {
    const hex = k < 1 ? 0x2a2620 : k < 4 ? s.neck : bodyC;
    tri(at(rings[k], i), at(rings[k + 1], i + 1), at(rings[k + 1], i), hex);
    tri(at(rings[k], i), at(rings[k], i + 1), at(rings[k + 1], i + 1), hex);
  }
  // tail fan
  const root = [0, 0.004, L * 0.1];
  for (let i = 0; i < s.tail.length - 1; i++) {
    const a = s.tail[i], b = s.tail[i + 1];
    tri(root, [a[0], 0, a[1]], [b[0], 0, b[1]], name === 'pigeon' && Math.abs(a[1] - b[1]) < 0.02 ? tipC : name === 'gull' ? bodyC : wingC);
  }
  // wings
  const half = s.span / 2;
  for (const side of [-1, 1]) {
    const st = s.wing;
    for (let i = 0; i < st.length - 1; i++) {
      const [f0, l0, t0] = st[i], [f1, l1, t1] = st[i + 1];
      const x0 = side * (s.root + f0 * (half - s.root)), x1 = side * (s.root + f1 * (half - s.root));
      const last = i === st.length - 2;
      let hex = i < 1 ? wingC : i === 1 ? midC : last ? tipC : wingC;
      if (name === 'kite') hex = last ? tipC : i === 2 ? midC : wingC;
      if (name === 'pigeon') hex = i === 1 ? wingC : i === 0 ? midC : last ? tipC : wingC;
      const m0 = l0 + (t0 - l0) * 0.55, m1 = l1 + (t1 - l1) * 0.55;
      const trail = name === 'pigeon' && i === 1 ? tipC : name === 'gull' && !last ? bodyC : hex;
      // leading strip slightly raised for a cambered profile, then the trailing strip
      tri([x0, 0, l0], [x1, 0, l1], [x1, 0.012, m1], hex, f0, f1, f1);
      tri([x0, 0, l0], [x1, 0.012, m1], [x0, 0.012, m0], hex, f0, f1, f0);
      if (last && s.fingers) {
        // separated primaries: thin slotted feathers
        for (let k = 0; k < s.fingers; k++) {
          const u = k / (s.fingers - 1);
          const bz = m0 * (1 - u) * 0 + l0 + (t0 - l0) * u;
          const tipX = x0 + (x1 - x0) * (1.02 - 0.45 * u * u), tipZ = l1 + (t0 - l1 + 0.02) * u;
          tri([x0, 0.006, bz - 0.014], [tipX, 0, tipZ], [x0, 0.006, bz + 0.016], tipC, f0, f0 + (1 - f0) * (1.02 - 0.45 * u * u), f0);
        }
      } else {
        tri([x0, 0.012, m0], [x1, 0.012, m1], [x1, 0, t1], trail, f0, f1, f1);
        tri([x0, 0.012, m0], [x1, 0, t1], [x0, 0, t0], trail, f0, f1, f0);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  g.computeVertexNormals();
  return g;
}

function birdMaterial(name) {
  const s = SPEC[name];
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true });
  const uSpan = { value: new THREE.Vector2(s.root, (s.span / 2 - s.root) * 0.45) };
  chain(m, 'life-bird', (sh) => {
    sh.uniforms.uSpan = uSpan;
    sh.vertexShader = sh.vertexShader.replace('void main()', 'attribute float aWing; attribute vec4 aAnim; uniform vec2 uSpan; varying float vAlpha;\nvoid main()')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vAlpha=aAnim.w;
      float ph=aAnim.x, amp=aAnim.y;
      float d=abs(position.x)-uSpan.x;
      if(d>0.){
        float sd=sign(position.x), e=uSpan.y;
        float a1=aAnim.z+amp*sin(ph)*.85;
        float a2=amp*.6*sin(ph-1.15)+aAnim.z*-.5;
        float d0=min(d,e), d1=max(d-e,0.);
        transformed.x=sd*(uSpan.x+d0*cos(a1)+d1*cos(a1+a2));
        transformed.y+=d0*sin(a1)+d1*sin(a1+a2);
        transformed.z+=d1*max(0.,cos(ph))*min(amp,1.)*.55;
      }
      transformed.y-=sin(ph)*amp*.022;`);
    sh.fragmentShader = sh.fragmentShader.replace('void main()', 'varying float vAlpha;\nvoid main()')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a*=vAlpha;');
  });
  return m;
}

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(0, 0, 0, 'YXZ'), tmpS = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const want = new THREE.Vector3();

export function createBirds(scene, wind, rng, quality) {
  const CAP = { crow: 14, kite: 3, gull: 10, pigeon: 24 };
  const herds = {};
  const make = (name) => {
    const cap = CAP[name], geo = birdGeometry(name);
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    anim.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aAnim', anim);
    const mesh = new THREE.InstancedMesh(geo, birdMaterial(name), cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.name = 'life-' + name; mesh.visible = false;
    tmpM.makeScale(0, 0, 0);
    for (let i = 0; i < cap; i++) mesh.setMatrixAt(i, tmpM);
    scene.add(mesh);
    const birds = Array.from({ length: cap }, () => ({
      used: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), goal: new THREE.Vector3(),
      phase: 0, amp: 0, dih: 0, roll: 0, yaw: 0, age: 0, dur: 0, delay: 0, size: 1, alpha: 0,
      seed: 0, speed: 0, radius: 0, angle: 0, turn: 1, burst: 0, nextBurst: 0, mode: '',
    }));
    return (herds[name] = { name, spec: SPEC[name], mesh, anim, birds, live: 0 });
  };
  // make all meshes now so the first event does not stall on a shader compile
  Object.keys(CAP).forEach(make);

  // kind: crows | pigeon | flock | gulls | kite. from/to are world Vector3.
  function spawn(kind, from, to, { count, area } = {}) {
    const name = kind === 'crows' ? 'crow' : kind === 'gulls' ? 'gull' : kind === 'kite' ? 'kite' : 'pigeon';
    const herd = herds[name], s = herd.spec, mine = [];
    const n = count ?? { crows: 7, pigeon: 1, flock: 18, gulls: 4, kite: 1 }[kind];
    const a = area || { crows: [5, 1.5, 3], pigeon: [1.5, 0.5, 1.5], flock: [9, 3, 7], gulls: [12, 4, 8], kite: [32, 6, 32] }[kind];
    const dir0 = want.subVectors(to, from).normalize().clone();
    const travel = from.distanceTo(to);
    const turn = rng() < 0.5 ? -1 : 1;
    for (const b of herd.birds) {
      if (mine.length >= n) break;
      if (b.used) continue;
      const i = mine.length;
      b.used = true; b.mode = kind; b.age = 0; b.alpha = 0; b.roll = 0;
      b.seed = rng() * 100; b.phase = rng() * 6.283; b.size = 0.88 + rng() * 0.24;
      b.speed = s.speed * (0.85 + rng() * 0.3);
      const ox = (rng() - 0.5) * a[0], oy = (rng() - 0.5) * a[1], oz = (rng() - 0.5) * a[2];
      b.pos.set(from.x + ox, from.y + oy, from.z + oz);
      b.goal.set(to.x + ox * 1.7 + (rng() - 0.5) * 5, to.y + oy * 1.5 + (rng() - 0.5) * 3, to.z + oz * 1.7 + (rng() - 0.5) * 5);
      b.vel.copy(dir0).multiplyScalar(b.speed);
      b.delay = 0; b.burst = 0; b.nextBurst = 1 + rng() * 4;
      if (kind === 'crows') { b.delay = i === 0 ? 0 : rng() * 1.8; b.vel.set((rng() - 0.5) * 2, 1.5 + rng(), (rng() - 0.5) * 2).addScaledVector(dir0, 1.5); }
      else if (kind === 'pigeon') { b.delay = rng() * 0.35; b.vel.set((rng() - 0.5) * 4, 3 + rng() * 2, (rng() - 0.5) * 4).addScaledVector(dir0, 2); }
      else if (kind === 'flock') { b.delay = rng() * 2.5; b.size *= 1.12; }
      else if (kind === 'gulls') { b.delay = i * (0.4 + rng() * 1.6); }
      else if (kind === 'kite') {
        b.radius = (a[0] / 2) * (0.8 + rng() * 0.4); b.angle = rng() * 6.283 + i * 2.5; b.turn = turn; b.delay = i * 6;
        b.goal.copy(from); b.speed = 7 + rng() * 2;
        b.pos.set(from.x + Math.cos(b.angle) * b.radius, from.y + oy, from.z + Math.sin(b.angle) * b.radius);
        b.vel.set(-Math.sin(b.angle) * turn, 0, Math.cos(b.angle) * turn).multiplyScalar(b.speed);
      }
      b.dur = kind === 'kite' ? 36 + rng() * 25 : Math.min(30, travel / (b.speed * (kind === 'gulls' ? 0.75 : 0.9)) + 2.5);
      b.yaw = Math.atan2(-b.vel.x, -b.vel.z);
      mine.push(b);
    }
    herd.live += mine.length;
    let ending = false;
    return {
      update() { return mine.some((b) => b.used); },
      // leave early: fade out over the next two seconds
      end() { if (ending) return; ending = true; for (const b of mine) if (b.used) b.dur = Math.min(b.dur, b.age + 2); },
    };
  }

  function step(herd, b, i, dt, t) {
    const s = herd.spec;
    if (b.delay > 0) { b.delay -= dt; return false; }
    b.age += dt;
    const age = b.age, seed = b.seed;
    const gust = wind.gustAt(b.pos.x, b.pos.z) * wind.gust.value;
    let amp = 0, hz = s.hz, dih = 0, fadeIn = 0.3, extraRoll = 0, pitchAdd = 0;
    const prevYaw = b.yaw;

    if (b.mode === 'kite') {
      fadeIn = 4;
      // wide circles that drift with the wind; flat wings, a rare slow beat
      b.goal.addScaledVector(wind.direction.value, dt * 0.35);
      const r = b.radius * (1 + 0.18 * Math.sin(t * 0.11 + seed));
      b.angle += b.turn * dt * b.speed / r;
      const x = b.goal.x + Math.cos(b.angle) * r, z = b.goal.z + Math.sin(b.angle) * r;
      const y = b.goal.y + Math.sin(t * 0.17 + seed) * 2.5 + Math.sin(t * 0.63 + seed * 3) * 0.4 + age * 0.08;
      b.vel.set((x - b.pos.x) / Math.max(dt, 1e-3), (y - b.pos.y) / Math.max(dt, 1e-3), (z - b.pos.z) / Math.max(dt, 1e-3));
      if (age < dt * 2) b.vel.set(-Math.sin(b.angle) * b.turn, 0, Math.cos(b.angle) * b.turn).multiplyScalar(b.speed);
      b.pos.set(x, y, z);
      b.nextBurst -= dt;
      if (b.nextBurst <= 0) { b.burst = 0.55 + rng() * 0.6; b.nextBurst = 5 + rng() * 8; }
      if (b.burst > 0) { b.burst -= dt; amp = s.amp; }
      dih = 0.07 + 0.03 * Math.sin(t * 0.8 + seed);
      extraRoll = 0.1 * Math.sin(t * 0.47 + seed) + 0.08 * gust * Math.sin(t * 1.9 + seed);
    } else {
      want.subVectors(b.goal, b.pos);
      const left = want.length();
      // once past the goal keep the course
      if (left < 4 && b.mode !== 'pigeon') b.goal.addScaledVector(b.vel, 1.5);
      want.normalize();
      want.x += 0.28 * Math.sin(t * 0.71 + seed) + 0.12 * Math.sin(t * 1.93 + seed * 2);
      want.y += 0.12 * Math.sin(t * 1.13 + seed * 5);
      want.z += 0.28 * Math.sin(t * 0.57 + seed * 3);
      let speed = b.speed, turnRate = 1.1;
      if (b.mode === 'crows') {
        const off = Math.max(0, 1 - age / 2.2);
        speed *= Math.min(1, 0.25 + age * 0.45);
        want.y += off * 0.9;
        amp = s.amp + off * 0.45; hz = s.hz + off * 1.4;
        // short hitches in an otherwise steady row
        if (Math.sin(t * 0.9 + seed * 7) > 0.93 && off === 0) { amp = 0.12; dih = 0.12; }
        turnRate = 0.9;
      } else if (b.mode === 'pigeon') {
        const off = Math.max(0, 1 - age / 1.6);
        speed *= Math.min(1, 0.45 + age * 0.6);
        amp = s.amp + off * 0.3; hz = s.hz + off * 2.5; turnRate = 2;
        const glide = age > 2.2 && Math.sin(age * 2.1 + seed) > 0.55;
        if (glide) { amp = 0.05; dih = 0.42; }
      } else if (b.mode === 'flock') {
        amp = 0.85; hz = 5.4; turnRate = 1.4;
        want.x += 0.3 * Math.sin(t * 1.7 + seed * 11); want.y += 0.18 * Math.sin(t * 2.3 + seed * 13);
        if (Math.sin(t * 1.4 + seed * 9) > 0.8) { amp = 0.08; dih = 0.2; }
      } else {
        // gulls: hang on the wind, tilt, a few beats now and then
        speed *= 0.75 + 0.2 * Math.sin(t * 0.5 + seed);
        turnRate = 0.6;
        b.nextBurst -= dt;
        if (b.nextBurst <= 0) { b.burst = 0.8 + rng() * 1.2; b.nextBurst = 2.5 + rng() * 5; }
        if (b.burst > 0) { b.burst -= dt; amp = s.amp; }
        dih = 0.16 - 0.05 * gust;
        extraRoll = 0.22 * Math.sin(t * 0.6 + seed) + 0.3 * gust * Math.sin(t * 1.4 + seed * 2);
        b.pos.addScaledVector(wind.direction.value, wind.strength.value * 0.6 * dt);
        b.pos.y += Math.sin(t * 0.9 + seed) * 0.5 * dt + gust * 0.5 * dt;
      }
      want.normalize().multiplyScalar(speed);
      b.vel.lerp(want, 1 - Math.exp(-turnRate * dt));
      b.pos.addScaledVector(b.vel, dt);
    }

    const flat = Math.hypot(b.vel.x, b.vel.z);
    b.yaw = Math.atan2(-b.vel.x, -b.vel.z);
    const rate = Math.atan2(Math.sin(b.yaw - prevYaw), Math.cos(b.yaw - prevYaw)) / Math.max(dt, 1e-3);
    const bank = Math.max(-0.9, Math.min(0.9, Math.atan(flat * rate / 9.8))) + extraRoll;
    b.roll += (bank - b.roll) * (1 - Math.exp(-4 * dt));
    if (b.mode !== 'kite') pitchAdd = 0.06;
    b.amp += (amp - b.amp) * (1 - Math.exp(-9 * dt));
    b.dih += (dih - b.dih) * (1 - Math.exp(-6 * dt));
    b.phase += dt * hz * (0.92 + 0.16 * ((seed * 0.37) % 1)) * 6.283;

    b.alpha = Math.min(1, age / fadeIn) * Math.max(0, Math.min(1, (b.dur - age) / 2));
    if (age >= b.dur) { b.used = false; herd.live--; return false; }

    tmpE.set(Math.atan2(b.vel.y, flat + 1e-3) * 0.7 + pitchAdd, b.yaw, b.roll);
    tmpQ.setFromEuler(tmpE);
    tmpM.compose(b.pos, tmpQ, tmpS.setScalar(b.size));
    herd.mesh.setMatrixAt(i, tmpM);
    const a = herd.anim.array, o = i * 4;
    a[o] = b.phase % 6283.185; a[o + 1] = b.amp; a[o + 2] = b.dih; a[o + 3] = b.alpha;
    return true;
  }

  function update(dt, t) {
    for (const key in herds) {
      const herd = herds[key];
      if (!herd.live) { herd.mesh.visible = false; continue; }
      herd.mesh.visible = true;
      for (let i = 0; i < herd.birds.length; i++) {
        const b = herd.birds[i];
        if (b.used && step(herd, b, i, dt, t)) continue;
        tmpM.makeScale(0, 0, 0); herd.mesh.setMatrixAt(i, tmpM);
      }
      herd.mesh.instanceMatrix.needsUpdate = true;
      herd.anim.needsUpdate = true;
    }
  }

  return { spawn, update, herds };
}
