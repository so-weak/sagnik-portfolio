// The end of the footbridge that comes apart. twin.js builds these members as separate parts and
// loosens them; about.js flies the very same parts and breaks them into the shards of the face.
// Coordinates are twin's. STAGE maps about's own frame (deck top y = 0, walking to -z) onto them.
import * as THREE from 'three';

export const CUT = -11; // parts lie beyond this x, ahead of the eye at the seam
export const STAGE = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(CUT, 5.4, -18.9);
const LOOSE = { deck: 1, rail: 0.35, tread: 0.3, beam: 0 };

function poseRigs(rigs, i, m) {
  const e = m && m.elements;
  for (const rig of rigs) for (const R of rig.ranges) {
    if (R.i !== i) continue;
    const pos = rig.geo.attributes.position.array, nor = rig.geo.attributes.normal.array;
    for (let k = R.start * 3, end = (R.start + R.count) * 3; k < end; k += 3) {
      if (!e) { pos[k] = 0; pos[k + 1] = -999; pos[k + 2] = 0; continue; }
      const x = rig.pos[k], y = rig.pos[k + 1], z = rig.pos[k + 2], a = rig.nor[k], b = rig.nor[k + 1], c = rig.nor[k + 2];
      pos[k] = e[0] * x + e[4] * y + e[8] * z + e[12];
      pos[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      pos[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      nor[k] = e[0] * a + e[4] * b + e[8] * c;
      nor[k + 1] = e[1] * a + e[5] * b + e[9] * c;
      nor[k + 2] = e[2] * a + e[6] * b + e[10] * c;
    }
    rig.dirty = true;
  }
}
function commitRigs(rigs) {
  for (const rig of rigs) if (rig.dirty) {
    rig.geo.attributes.position.needsUpdate = rig.geo.attributes.normal.needsUpdate = true;
    rig.dirty = false;
  }
}

export function makeBridge() {
  const parts = [], rigs = [];
  let cur = null, seed = 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // the largest face of a box and how thick the box is behind it
  const slab = (geo) => {
    const at = geo.attributes.position;
    if (at.count !== 24) return null;
    const faces = [];
    for (let f = 0; f < 6; f++) {
      const [a, d, b, c] = [0, 1, 2, 3].map((i) => new THREE.Vector3().fromBufferAttribute(at, f * 4 + i));
      faces.push({ q: [a, b, c, d], area: a.distanceTo(b) * a.distanceTo(d), mid: a.clone().add(c).multiplyScalar(0.5) });
    }
    let n = 2; // the top wins a tie
    for (let f = 0; f < 6; f++) if (faces[f].area > faces[n].area * 1.001) n = f;
    return { q: faces[n].q, th: faces[n].mid.distanceTo(faces[n ^ 1].mid) };
  };

  return {
    parts,
    // everything put() between fn's start and end belongs to one part
    piece(kind, fn) {
      cur = { kind, geos: [], r: rnd(), r2: rnd() };
      fn();
      const box = new THREE.Box3();
      for (const g of cur.geos) { g.geo.computeBoundingBox(); box.union(g.geo.boundingBox); }
      cur.c = box.getCenter(new THREE.Vector3());
      cur.slabs = cur.geos.map((g) => { const s = slab(g.geo); return s && { ...s, name: g.key.split('|')[1] }; }).filter(Boolean);
      parts.push(cur);
      cur = null;
    },
    take(key, geo) {
      if (cur) cur.geos.push({ key, geo });
      return !!cur;
    },
    // one mesh per layer and material, each part a range of it
    build(matFor, add) {
      const bins = new Map();
      parts.forEach((part, i) => {
        for (const { key, geo } of part.geos) {
          if (!bins.has(key)) bins.set(key, []);
          bins.get(key).push({ i, geo: geo.index ? geo.toNonIndexed() : geo });
        }
      });
      for (const [key, list] of bins) {
        const out = new THREE.BufferGeometry(), ranges = [];
        let start = 0;
        for (const { i, geo } of list) { const count = geo.attributes.position.count; ranges.push({ i, start, count }); start += count; }
        for (const name of ['position', 'normal', 'uv']) {
          const size = name === 'uv' ? 2 : 3, arr = new Float32Array(start * size);
          list.forEach(({ geo }, k) => arr.set(geo.attributes[name].array, ranges[k].start * size));
          out.setAttribute(name, new THREE.BufferAttribute(arr, size));
        }
        const mesh = new THREE.Mesh(out, matFor(key));
        mesh.frustumCulled = false;
        add(key, mesh);
        rigs.push({ geo: out, mesh, ranges, pos: out.attributes.position.array.slice(), nor: out.attributes.normal.array.slice(), dirty: false });
      }
    },
    // the loosened state at the end of twin: a little up, a little askew
    loose(i, amount, t, out) {
      const P = parts[i], near = amount * LOOSE[P.kind];
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((P.r - 0.5) * near * 0.16, (P.r2 - 0.5) * near * 0.12, (P.r2 - P.r) * near * 0.14));
      const to = P.c.clone();
      to.y += near * (0.03 + 0.17 * P.r + 0.02 * Math.sin(t * 0.7 + P.r2 * 9));
      return out.compose(to, q, new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-P.c.x, -P.c.y, -P.c.z));
    },
    // m = null takes the part away
    pose(i, m) { poseRigs(rigs, i, m); },
    commit() { commitRigs(rigs); },
    show(v) { for (const rig of rigs) rig.mesh.visible = v; },
    // the same parts with vertices of their own, for about.js to fly
    fork(group) {
      const own = rigs.map((rig) => {
        const geo = rig.geo.clone(), mesh = new THREE.Mesh(geo, rig.mesh.material);
        mesh.frustumCulled = false;
        mesh.castShadow = rig.mesh.castShadow;
        mesh.receiveShadow = true;
        group.add(mesh);
        return { ...rig, geo, mesh };
      });
      return { pose: (i, m) => poseRigs(own, i, m), commit: () => commitRigs(own) };
    },
  };
}
