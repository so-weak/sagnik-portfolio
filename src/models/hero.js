// Ycosaedron vacuus, after Leonardo's plate for Pacioli: every face a mitred frame of
// square-section timber, open in the middle, hung from a red cord.

const PHI = (1 + Math.sqrt(5)) / 2;

export function icosa(THREE, R) {
  const raw = [];
  for (const a of [-1, 1]) for (const b of [-PHI, PHI]) raw.push([0, a, b], [a, b, 0], [b, 0, a]);
  const verts = raw.map((v) => new THREE.Vector3(...v).setLength(R));
  const edge = R * 2 / Math.sqrt(1 + PHI * PHI);
  const near = (i, j) => Math.abs(verts[i].distanceTo(verts[j]) - edge) < edge * 0.01;
  const faces = [];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
    if (near(i, j) && near(j, k) && near(i, k)) {
      const n = verts[i].clone().add(verts[j]).add(verts[k]).normalize();
      const flip = verts[j].clone().sub(verts[i]).cross(verts[k].clone().sub(verts[i])).dot(n) < 0;
      faces.push({ v: flip ? [i, k, j] : [i, j, k], n });
    }
  }
  return { verts, faces, edge };
}

// bar: width of the timber on one face; depth: its thickness toward the centre.
// Neighbouring frames meet in a mitre along each edge, so nothing overlaps.
export function vacuus(THREE, R, bar, depth) {
  const solid = icosa(THREE, R);
  const inradius = solid.edge / (2 * Math.sqrt(3));
  const open = 1 - bar / inradius;
  const faceDist = R * PHI * PHI / (Math.sqrt(3) * Math.sqrt(1 + PHI * PHI));
  const k = 1 - depth / faceDist;
  const pos = [];
  // quad or triangle, wound so that its normal agrees with `out`
  const poly = (pts, out) => {
    const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0]));
    const p = n.dot(out) < 0 ? [...pts].reverse() : pts;
    for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) pos.push(q.x, q.y, q.z);
  };
  for (const f of solid.faces) {
    const o = f.v.map((i) => solid.verts[i]);
    const c = o[0].clone().add(o[1]).add(o[2]).divideScalar(3);
    const h = o.map((v) => c.clone().lerp(v, open));
    const oi = o.map((v) => v.clone().multiplyScalar(k));
    const hi = h.map((v) => v.clone().multiplyScalar(k));
    const inward = f.n.clone().negate();
    for (let e = 0; e < 3; e++) {
      const a = e, b = (e + 1) % 3;
      poly([o[a], o[b], h[b], h[a]], f.n);
      poly([oi[a], oi[b], hi[b], hi[a]], inward);
      const toHole = c.clone().sub(h[a].clone().add(h[b]).multiplyScalar(0.5));
      poly([h[a], h[b], hi[b], hi[a]], toHole);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return { geo, ...solid, open, faceDist };
}

export default function build(kit) {
  const { THREE, smooth, lerp } = kit;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const R = 4.7;
  const group = new THREE.Group();

  // rest pose: hung from one vertex, turned so that two faces and a rectangle show
  const solid = new THREE.Group();
  const spin = new THREE.Group();
  group.add(solid);
  solid.add(spin);
  const shape = vacuus(THREE, R, 0.34, 0.56);
  const topI = shape.verts.findIndex((v) => v.x === 0 && v.y > 0 && v.z > 0);
  const hang = new THREE.Quaternion().setFromUnitVectors(shape.verts[topI].clone().normalize(), V(0, 1, 0));
  const rest = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 0.42).multiply(hang);

  const frames = kit.part('frames', { width: 1.5, shadow: false });
  frames.geo(shape.geo, null, { tone: 5, angle: 18 });
  // a scribed line down the middle of every face of every bar
  const mid = 1 - (1 - shape.open) * 0.5;
  for (const f of shape.faces) {
    const o = f.v.map((i) => shape.verts[i]);
    const c = o[0].clone().add(o[1]).add(o[2]).divideScalar(3);
    frames.line(o.map((v) => c.clone().lerp(v, mid).addScaledVector(f.n, 0.012).toArray()), { closed: true });
  }
  frames.build();
  spin.add(frames.group);

  // three golden rectangles: their short sides are six of the edges
  const rects = kit.part('rects', { width: 0.9, shadow: false });
  const u = R / Math.sqrt(1 + PHI * PHI);
  const L = PHI * u, S = u;
  const planes = [
    (a, b) => [0, a * S, b * L],
    (a, b) => [a * S, b * L, 0],
    (a, b) => [b * L, 0, a * S],
  ];
  for (const at of planes) {
    rects.line([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], { closed: true });
    const n = 14;
    for (let i = 0; i < n; i += 2) {
      for (const d of [1, -1]) {
        const p = (t) => at(lerp(-1, 1, t), lerp(-d, d, t)).map((x) => x * 0.985);
        rects.line([p(i / n), p((i + 1) / n)]);
      }
    }
  }
  rects.build();
  spin.add(rects.group);

  // construction circles stay with the page: the solid turns inside them
  const circles = kit.part('circles', { width: 0.7, shadow: false });
  const ring = (r, z, from = 0, to = Math.PI * 2, n = 96) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = lerp(from, to, i / n);
      pts.push([Math.cos(a) * r, Math.sin(a) * r, z]);
    }
    circles.line(pts);
  };
  const Z = -0.4;
  ring(R, Z);
  ring(R * 1.17, Z);
  ring(R * 1.2, Z, -0.5, 2.0);
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, r0 = R * 1.17, r1 = r0 + (i % 5 ? 0.12 : 0.28);
    circles.line([[Math.cos(a) * r0, Math.sin(a) * r0, Z], [Math.cos(a) * r1, Math.sin(a) * r1, Z]]);
  }
  circles.line([[-R * 1.34, 0, Z], [R * 1.34, 0, Z]]);
  circles.line([[0, -R * 1.34, Z], [0, -R - 0.15, Z]]);
  // inscribed pentagon, the construction for the five-fold vertex
  const pent = [...Array(5)].map((_, i) => {
    const a = Math.PI / 2 + i * Math.PI * 2 / 5;
    return [Math.cos(a) * R * 1.17, Math.sin(a) * R * 1.17, Z];
  });
  circles.line(pent, { closed: true });
  circles.build();
  group.add(circles.group);

  // cord, knot and the ring it is tied through
  const cord = kit.part('cord', { width: 1.2, shadow: false });
  const top = V(0, R, 0);
  cord.tube([[0, R + 0.34, 0], [0.02, R + 3, 0], [-0.03, R + 7, 0], [0, R + 12, 0]], 0.06, { tone: 3, edges: false });
  cord.line([[0.06, R + 0.34, 0], [0.08, R + 3, 0], [0.03, R + 7, 0], [0.06, R + 12, 0]]);
  cord.geo(new THREE.SphereGeometry(0.2, 10, 8), new THREE.Matrix4().makeTranslation(0, R + 0.42, 0), { tone: 3, angle: 40 });
  cord.geo(new THREE.TorusGeometry(0.17, 0.045, 6, 20), new THREE.Matrix4().makeTranslation(top.x, R + 0.12, 0), { tone: 5, angle: 50 });
  cord.tube([[0, R + 0.34, 0.05], [0.3, R + 0.05, 0.1], [0.34, R - 0.5, 0.1], [0.5, R - 0.9, 0.12]], 0.035, { tone: 3, edges: false });
  cord.build();
  group.add(cord.group);

  // ---- the pass through: one face is turned square to the camera's line of flight ----
  const START = V(3.2, 2.6, 27);
  const axis = START.clone().normalize(); // centre toward camera
  let face = shape.faces[0], best = -2;
  for (const f of shape.faces) {
    const d = f.n.clone().applyQuaternion(rest).dot(axis);
    if (d > best) { best = d; face = f; }
  }
  const turned = new THREE.Quaternion()
    .setFromUnitVectors(face.n.clone().applyQuaternion(rest).normalize(), axis)
    .multiply(rest);
  // roll about the flight axis so the opening stands on its base, point up
  const up = shape.verts[face.v[0]].clone().addScaledVector(face.n, -shape.verts[face.v[0]].dot(face.n))
    .applyQuaternion(turned).normalize();
  const want = V(0, 1, 0).addScaledVector(axis, -axis.y).normalize();
  const roll = Math.atan2(up.clone().cross(want).dot(axis), up.dot(want));
  turned.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, roll));

  const along = (d, y = 0) => axis.clone().multiplyScalar(d).add(V(0, y, 0)).toArray();
  const cams = [{ p: 0, pos: START.toArray(), look: [0, 0.25, 0], fov: 30 }];
  // collinear until the camera is clear of the far face, so no spline can clip a bar
  const exitCams = [
    { t: 0, pos: START.toArray(), look: [0, 0.25, 0] },
    { t: 0.25, pos: along(15), look: [0, 0, 0] },
    { t: 0.5, pos: along(3.2), look: along(-8) },
    { t: 0.62, pos: along(-1), look: along(-12) },
    { t: 0.78, pos: along(-7.5), look: along(-16, -5) },
    { t: 1, pos: along(-9, -5), look: [-1.2, -26, -11] },
  ];

  const q = new THREE.Quaternion(), sway = new THREE.Quaternion();
  return {
    group,
    cams,
    exitCams,
    labels: [],
    update({ enter = 1, exit = 0, intro = 1, time = 0, reduced = false }) {
      const a = Math.min(intro, enter);
      const live = reduced ? 0 : 1 - smooth(0, 0.14, exit);
      const turn = smooth(0.02, 0.3, exit);
      q.copy(rest).slerp(turned, turn);
      sway.setFromAxisAngle(V(0, 1, 0), Math.sin(time * 0.23) * 0.16 * live);
      spin.quaternion.copy(sway).multiply(q);
      solid.rotation.z = Math.sin(time * 0.6) * 0.006 * live;

      frames.draw = smooth(0, 0.65, a);
      frames.fill = smooth(0.45, 1, a);
      rects.draw = smooth(0.35, 0.85, a) * (1 - smooth(0.02, 0.26, exit));
      circles.draw = smooth(0, 0.45, a) * (1 - smooth(0.02, 0.24, exit));
      cord.draw = smooth(0, 0.3, a) * (1 - smooth(0.0, 0.16, exit));
      cord.fill = smooth(0.2, 0.5, a) * (1 - smooth(0.0, 0.12, exit));
      cord.group.visible = exit < 0.17;
      circles.group.visible = exit < 0.25;
      rects.group.visible = exit < 0.27;
    },
  };
}
