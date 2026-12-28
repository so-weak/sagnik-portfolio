// Small drawn textures: the leading of the glass and lettering on real signs.
import * as THREE from 'three';
export const START = 0.362, STAGGER = 0.017, DUR = 0.105;
let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });
function tex(c, srgb) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Leaded glass: quarries with small value changes, used as a multiplier on the pane colour.
export function leadedGlass() {
  const c = canvas(128, 1024), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 1024);
  for (let y = -64; y < 1088; y += 64) for (let x = -32; x < 160; x += 64) {
    for (const [ox, oy] of [[0, 0], [32, 32]]) {
      const v = 120 + rnd() * 135 | 0;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath(); g.moveTo(x + ox, y + oy - 32); g.lineTo(x + ox + 32, y + oy); g.lineTo(x + ox, y + oy + 32); g.lineTo(x + ox - 32, y + oy); g.fill();
      g.strokeStyle = '#14100e'; g.lineWidth = 4; g.stroke();
    }
  }
  g.lineWidth = 10; g.strokeStyle = '#14100e';
  g.strokeRect(5, 0, 118, 1024);
  for (let y = 120; y < 1024; y += 240) g.strokeRect(0, y, 128, 2);
  return tex(c, true);
}

export function textTexture(w, h, draw) {
  const c = canvas(w, h);
  draw(c.getContext('2d'), w, h);
  const t = tex(c, true);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

