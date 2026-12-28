// Hanging gardens: leaf and blossom sprigs of real geometry, instanced, growing by a threshold.
import * as THREE from 'three';

// a sprig: n small leaves round a short stem, about 0.3 m across
function sprigGeometry(R, { n = 10, len = 0.14, wide = 0.1, spread = 0.13 }) {
  const pos = [], nor = [], uvs = [], col = [], idx = [];
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), o = new THREE.Vector3(), nm = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    o.set((R() - 0.5) * 2, (R() - 0.5) * 1.6, (R() - 0.5) * 2).multiplyScalar(spread);
    e.set((R() - 0.5) * 2.2, R() * 6.283, (R() - 0.5) * 2.2); q.setFromEuler(e);
    const l = len * (0.7 + R() * 0.6), w = wide * (0.7 + R() * 0.6), s = 0.66 + R() * 0.45, base = pos.length / 3;
    // one bent card: the leaf's outline comes from its picture
    for (const [x, y, z, u, t] of [[0, 0, 0, 0.5, 0], [w / 2, l * 0.5, w * 0.16, 1, 0.5], [0, l, -l * 0.16, 0.5, 1], [-w / 2, l * 0.5, w * 0.16, 0, 0.5]]) {
      v.set(x, y, z).applyQuaternion(q).add(o); pos.push(v.x, v.y, v.z); uvs.push(u, t); col.push(s, s, s);
      nm.set(x > 0 ? -0.4 : x < 0 ? 0.4 : 0, 0, 1).applyQuaternion(q);
      // bend normals upwards and outwards so the clump shades as a volume
      nm.addScaledVector(v.copy(o).normalize(), 0.7).y += 0.5; nm.normalize(); nor.push(nm.x, nm.y, nm.z);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

// the card sits on its corners in uv space as a diamond, so the picture is drawn to that diamond
function leafTexture(R, petals) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  if (petals) {
    // three papery bracts round a small pale flower, as bougainvillea
    for (let i = 0; i < 3; i++) {
      g.save(); g.translate(64, 64); g.rotate(i * 2.094 + 0.3);
      const gr = g.createLinearGradient(0, 0, 0, -48); gr.addColorStop(0, '#a8a8a8'); gr.addColorStop(1, '#ffffff');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-34, -14, -26, -44, 0, -50); g.bezierCurveTo(26, -44, 34, -14, 0, 0); g.fill();
      g.strokeStyle = 'rgba(90,90,90,.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -44); g.stroke(); g.restore();
    }
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(64, 64, 6, 0, 7); g.fill();
  } else {
    const gr = g.createLinearGradient(0, 128, 128, 0); gr.addColorStop(0, '#9a9a9a'); gr.addColorStop(1, '#ffffff');
    g.fillStyle = gr; g.beginPath(); g.moveTo(64, 126); g.bezierCurveTo(4, 108, 6, 40, 64, 2); g.bezierCurveTo(122, 40, 124, 108, 64, 126); g.fill();
    g.strokeStyle = 'rgba(230,240,200,.75)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(64, 126); g.quadraticCurveTo(60, 60, 64, 8); g.stroke();
    g.lineWidth = 1.1; g.strokeStyle = 'rgba(70,70,70,.4)';
    for (let i = 0; i < 6; i++) for (const d of [-1, 1]) { const y = 112 - i * 17; g.beginPath(); g.moveTo(63, y); g.quadraticCurveTo(64 + d * 20, y - 8, 64 + d * (34 - i * 3), y - 24); g.stroke(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(80,60,30,${R() * 0.25})`; g.globalCompositeOperation = 'source-atop'; g.beginPath(); g.arc(R() * 128, R() * 128, 1 + R() * 5, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const LEAF = [0x3f7426, 0x55922e, 0x6fa838, 0x2e6024, 0x86b040, 0x4c8030, 0x3a6c2c];
const BLOOM = [0xc22a58, 0xe0527e, 0xb01830, 0xd8303c, 0xe98aa4, 0x9c2468];

export class Garden {
  constructor(seed = 3) {
    let a = seed * 16807 % 2147483647;
    this.R = () => (a = (a * 16807) % 2147483647) / 2147483647;
    this.leaves = []; this.blooms = [];
  }
  // item: position, scale, growth threshold 0..1
  leaf(x, y, z, s = 1, th = this.R(), tone) { this.leaves.push([x, y, z, s, th, tone ?? (this.R() * LEAF.length) | 0]); }
  bloom(x, y, z, s = 1, th = this.R(), tone) { this.blooms.push([x, y, z, s, th, tone ?? (this.R() * BLOOM.length) | 0]); }
  // a clump filling an ellipsoid
  clump(x, y, z, rx, ry, rz, n, { bloom = 0, th0 = 0, th1 = 1, s = 1, tone } = {}) {
    for (let i = 0; i < n; i++) {
      let u, v, w;
      do { u = this.R() * 2 - 1; v = this.R() * 2 - 1; w = this.R() * 2 - 1; } while (u * u + v * v + w * w > 1);
      const th = th0 + (th1 - th0) * this.R();
      const k = s * (0.65 + this.R() * 0.6);
      if (this.R() < bloom) this.bloom(x + u * rx, y + v * ry + ry * 0.12, z + w * rz, k * 0.85, th, tone);
      else this.leaf(x + u * rx, y + v * ry, z + w * rz, k, th);
    }
  }
  // a trailing strand hanging from (x,y,z), leaning out by (ox,oz)
  strand(x, y, z, len, { ox = 0, oz = 0, bloom = 0.1, th0 = 0, s = 0.8 } = {}) {
    const n = Math.ceil(len / 0.11), phase = this.R() * 6;
    for (let i = 0; i < n; i++) {
      const t = i / n, out = Math.min(1, t * 4);
      const px = x + ox * out + Math.sin(phase + t * 7) * 0.07, py = y - t * len, pz = z + oz * out + Math.cos(phase + t * 6) * 0.07;
      const th = Math.min(0.98, th0 + t * (1 - th0));
      if (this.R() < bloom) this.bloom(px, py, pz, s * 0.7, th);
      else this.leaf(px, py, pz, s * (1 - t * 0.45), th);
    }
  }
  build(THREE_, { sway, quality = 'high', shadow = true } = {}) {
    const R = this.R, group = new THREE.Group();
    const keep = quality === 'low' ? 0.6 : 1;
    const layers = [];
    const make = (items, palette, geo, emissive, name, map) => {
      const list = items.filter(() => R() < keep);
      const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, vertexColors: true, roughness: 0.58, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.6 });
      // a little light through the leaf: add a share of its own colour
      mat.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${emissive.toFixed(3)};`);
      };
      mat.customProgramCacheKey = () => 'bab-leaf' + emissive;
      sway?.(mat, { amount: 0.035, stiffness: 0.4, scale: 1 });
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      mesh.name = name; mesh.castShadow = shadow; mesh.receiveShadow = true;
      const data = new Float32Array(list.length * 8);
      const q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), m = new THREE.Matrix4(), p = new THREE.Vector3(), sc = new THREE.Vector3();
      list.forEach((it, i) => {
        const [x, y, z, s, th, tone] = it;
        e.set((R() - 0.5) * 0.7, R() * 6.283, (R() - 0.5) * 0.7); q.setFromEuler(e);
        data.set([x, y, z, s, th, 0, 0, 0], i * 8);
        data[i * 8 + 5] = e.x; data[i * 8 + 6] = e.y; data[i * 8 + 7] = e.z;
        mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q, sc.setScalar(s)));
        c.setHex(palette[tone]).multiplyScalar(0.8 + R() * 0.4);
        mesh.setColorAt(i, c);
      });
      mesh.computeBoundingSphere();
      group.add(mesh);
      layers.push({ mesh, data, last: -1 });
    };
    make(this.leaves, LEAF, sprigGeometry(R, { n: 11 }), 0.12, 'leaves', leafTexture(R, false));
    make(this.blooms, BLOOM, sprigGeometry(R, { n: 12, len: 0.085, wide: 0.085, spread: 0.085 }), 0.2, 'blossom', leafTexture(R, true));
    const q = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    // g 0..1; only rewrites matrices when g moves
    group.userData.grow = (g) => {
      for (const l of layers) {
        if (Math.abs(g - l.last) < 0.002 && !(g >= 1 && l.last < 1)) continue;
        l.last = g;
        const d = l.data;
        for (let i = 0, j = 0; j < d.length; i++, j += 8) {
          let k = (g * 1.15 - d[j + 4]) / 0.15;
          k = k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
          e.set(d[j + 5], d[j + 6], d[j + 7]); q.setFromEuler(e);
          l.mesh.setMatrixAt(i, m.compose(p.set(d[j], d[j + 1], d[j + 2]), q, sc.setScalar(d[j + 3] * k + 1e-4)));
        }
        l.mesh.instanceMatrix.needsUpdate = true;
        l.mesh.visible = g > 0.001;
      }
    };
    return group;
  }
}
