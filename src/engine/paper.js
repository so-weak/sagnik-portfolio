// Procedural paper: one tileable texture (grain, fibres, mottle, stains) shared by
// the background and every ink surface, so models melt into the sheet.
import * as THREE from 'three';

const SIZE = 512;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// periodic value noise
function noiseLayer(period, rand) {
  const grid = Float32Array.from({ length: period * period }, rand);
  const s = (t) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * period, y = v * period;
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = s(x - xi), fy = s(y - yi);
    const g = (i, j) => grid[(((j % period) + period) % period) * period + (((i % period) + period) % period)];
    const a = g(xi, yi) + (g(xi + 1, yi) - g(xi, yi)) * fx;
    const b = g(xi, yi + 1) + (g(xi + 1, yi + 1) - g(xi, yi + 1)) * fx;
    return a + (b - a) * fy;
  };
}

export function createPaperTexture() {
  const rand = rng(1452);
  const n = SIZE * SIZE;
  const grain = new Float32Array(n);
  for (let i = 0; i < n; i++) grain[i] = rand();
  const fibre = new Float32Array(n).fill(0.5);
  const put = (x, y, d) => {
    const i = (((y | 0) + SIZE) % SIZE) * SIZE + (((x | 0) + SIZE) % SIZE);
    fibre[i] = Math.max(0, Math.min(1, fibre[i] + d));
  };
  for (let k = 0; k < 2600; k++) {
    let x = rand() * SIZE, y = rand() * SIZE, a = rand() * Math.PI * 2;
    const len = 5 + rand() * 22, d = rand() < 0.62 ? -(0.12 + rand() * 0.3) : 0.1 + rand() * 0.25;
    const bend = (rand() - 0.5) * 0.25;
    for (let j = 0; j < len; j++) {
      const t = 1 - Math.abs((j / len) * 2 - 1) * 0.6;
      put(x, y, d * t); put(x + 0.6, y, d * t * 0.4);
      a += bend; x += Math.cos(a); y += Math.sin(a);
    }
  }
  const m1 = noiseLayer(4, rand), m2 = noiseLayer(11, rand), m3 = noiseLayer(29, rand);
  const s1 = noiseLayer(7, rand), s2 = noiseLayer(23, rand);
  const data = new Uint8Array(n * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, u = x / SIZE, v = y / SIZE;
      const g = (grain[i] + grain[(i + 1) % n] + grain[(i + SIZE) % n]) / 3;
      const mottle = m1(u, v) * 0.55 + m2(u, v) * 0.3 + m3(u, v) * 0.15;
      // foxing blots with a slightly stronger tide line
      const blot = s1(u, v) * 0.72 + s2(u, v) * 0.28;
      const body = Math.max(0, Math.min(1, (blot - 0.66) / 0.16));
      const ring = Math.max(0, 1 - Math.abs(blot - 0.68) / 0.022);
      data[i * 4] = Math.max(0, Math.min(255, (0.5 + (g - 0.5) * 1.6) * 255));
      data[i * 4 + 1] = fibre[i] * 255;
      data[i * 4 + 2] = mottle * 255;
      data[i * 4 + 3] = Math.min(1, body * 0.5 + ring * 0.5) * 255;
    }
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
