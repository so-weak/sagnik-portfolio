// 02 Hiraeth Health (sheets b04, b05, b06). A last few metres of hall, the healing core at the fold, then
// the whole building on its ground, cut open as on b04, taken apart as on b05, and one room of it.
// Long axis along z, the sectional cut face at x = +8, ground floor at y = 0, piles down to -2.2.
import * as THREE from 'three';
import { Builder, materials, canvasTex, glowMat, quad, label, STILL, fit, screenAspect, gradeUniforms, setGrade, trueColour, picturePlane, pictureState, STILL_FOCUS } from './hiraeth/lib.js';
import { buildSite } from './hiraeth/site.js';

const G = -2.2; // ground under the piles
const F = 3.6; // first floor
const END = -66;
const BAYS = [[-6, -13, 'stair'], [-13, -20, 'room'], ...Array.from({ length: 7 }, (_, i) => [-36 - i * 30 / 7, -36 - (i + 1) * 30 / 7, 'room'])];
const Z0 = 15; // the hall starts here, five metres short of the core
const ROOM = -36 - 15 / 7; // middle of the room with the picture
const PIC = 2.2; // width of that picture, metres

const sm = THREE.MathUtils.smoothstep;
// the straight b04 section unfolds into the Z shaped plan of b05 as it comes apart
const foldX = (z) => -4.5 + 9 * sm(-z, 16, 44);

// soft daylight: dark in corners and under ceilings, falling off from the cut face into the rooms
function bake(x, y, z, c, key) {
  if (key === 'lamp' || key === 'sky' || key === 'warm') return;
  let k = 1;
  if (y > -0.4 && y < 7) {
    const h = ((y % F) + F) % F;
    k *= 1 - (key === 'lino' || key === 'timber' ? 0 : 0.3 * Math.exp(-h / 0.3)) - 0.26 * Math.exp(-Math.max(0, 3.2 - h) / 0.45);
  }
  if (key === 'lino') k *= 1 - 0.42 * sm(Math.abs(x), 0.8, 1.5);
  const room = Math.abs(x) > 1.6 && x < 7.9 && (z > -20 || z < -36);
  if (room && y > -0.4 && y < 7) k *= 0.55 + 0.55 * sm(Math.abs(x), 1.9, 7.9);
  if (y < -0.4) k *= 0.55 + 0.45 * sm(x, 3, 9);
  // slow unevenness, as hand-finished plaster has
  k *= 1 + (Math.sin(x * 1.7 + z * 0.9) * Math.sin(y * 2.3 - z * 0.31) * 0.5 + Math.sin(z * 0.23 + x * 0.4) * 0.5) * 0.055;
  c[0] = c[1] = c[2] = k;
  // warm bounce off the orange slab edges
  if (x > 6.4 && x < 8.2) { c[0] *= 1.04; c[2] *= 0.93; }
}

export default {
  key: 'hiraeth',
  async build(ctx) {
    const { kit, look, mats, life } = ctx;
    const group = new THREE.Group();
    const inner = new THREE.Group();
    inner.position.z = Z0;
    group.add(inner);
    const R = kit.rand(23);

    const M = await materials(mats, {
      plaster: ['plaster', 0xf4f1ea, { emissive: 0x45413b }],
      wall: ['plaster', 0xe4e0d6, { emissive: 0x2c2925 }],
      concrete: ['concrete', 0xbab8b2, {}],
      lino: ['concrete', 0x8f928e, {}],
      timber: ['timber', 0xd0ab7e, {}],
      steel: ['steelgrey', 0xb4bbc0, {}],
      soil: ['soil', null, {}],
      orange: [null, null, { color: 0xbd521c, roughness: 0.62 }],
      door: [null, null, { color: 0xd1921d, roughness: 0.55 }],
      blue: [null, null, { color: 0x2a55a0, roughness: 0.4, metalness: 0.3 }],
      red: [null, null, { color: 0xa33428, roughness: 0.4, metalness: 0.3 }],
      dark: [null, null, { color: 0x2b2d2f, roughness: 0.55, metalness: 0.3 }],
      white: [null, null, { color: 0xdfddd6, roughness: 0.45 }],
      linen: [null, null, { color: 0xb9c6c4, roughness: 0.9 }],
      bark: [null, null, { color: 0x6d5a48, roughness: 0.95 }],
      glass: [null, null, { color: 0x9fb4b8, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }],
      lamp: [null, null, { color: 0x000000, emissive: 0xfff0d8, emissiveIntensity: 1.25 }],
      warm: [null, null, { color: 0x1a140d, emissive: 0xf0bd7a, emissiveIntensity: 0.55, roughness: 0.2 }],
      sky: [null, null, { color: 0x000000, emissive: 0xffffff, emissiveIntensity: 0.95 }],
    });
    for (const k of ['plaster', 'wall']) M[k].userData.uniforms.uAge.value = 0.08;
    M.sky.emissiveMap = canvasTex(64, 256, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#dfe6ea'); gr.addColorStop(0.55, '#f3f1ea'); gr.addColorStop(0.72, '#aeb8a2'); gr.addColorStop(1, '#6d7760');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    });

    const b = new Builder(bake);
    const clusters = { ground: [], first: [], roof: [] };
    const ferns = [];
    const leaf = (layer, x, y, z, s) => clusters[layer].push([x, y, z, s]);

    // ---------- small fittings ----------
    const bed = (x, y, z) => {
      b.box('white', x - 1.05, x + 1.05, y + 0.32, y + 0.48, z - 0.48, z + 0.48);
      b.box('linen', x - 0.6, x + 1.02, y + 0.48, y + 0.62, z - 0.46, z + 0.46);
      b.box('white', x - 1.0, x - 0.66, y + 0.48, y + 0.68, z - 0.34, z + 0.34);
      b.box('timber', x - 1.14, x - 1.06, y, y + 1.05, z - 0.52, z + 0.52);
      for (const dx of [-0.9, 0.9]) for (const dz of [-0.4, 0.4]) b.rod('steel', [x + dx, y, z + dz], [x + dx, y + 0.32, z + dz], 0.03, undefined, 6);
      b.rod('steel', [x - 0.3, y + 0.72, z + 0.5], [x + 0.7, y + 0.72, z + 0.5], 0.018, undefined, 5);
    };
    const chair = (x, y, z) => {
      b.box('timber', x - 0.25, x + 0.25, y + 0.42, y + 0.48, z - 0.25, z + 0.25);
      b.box('timber', x - 0.25, x - 0.19, y + 0.48, y + 0.95, z - 0.25, z + 0.25);
      for (const dx of [-0.2, 0.2]) for (const dz of [-0.2, 0.2]) b.rod('dark', [x + dx, y, z + dz], [x + dx, y + 0.42, z + dz], 0.02, undefined, 5);
    };
    const pot = (layer, x, y, z, s = 1) => {
      b.rod('white', [x, y, z], [x, y + 0.45 * s, z], 0.22 * s, layer, 12);
      for (let i = 0; i < 6; i++) leaf(layer, x + (R() - 0.5) * 0.3 * s, y + (0.6 + R() * 0.7) * s, z + (R() - 0.5) * 0.3 * s, 0.55 * s);
    };
    // glazed balustrade with a timber handrail, along z at x
    const rail = (x, y, z0, z1, layer) => {
      b.box('glass', x - 0.01, x + 0.01, y + 0.12, y + 0.98, z1, z0, layer);
      b.box('timber', x - 0.04, x + 0.04, y + 1.02, y + 1.08, z1, z0, layer);
      const step = (z0 - z1) / Math.ceil((z0 - z1) / 1.3);
      for (let z = z0; z >= z1 - 0.01; z -= step) b.box('steel', x - 0.02, x + 0.02, y, y + 1.04, z - 0.02, z + 0.02, layer);
    };
    // a door leaf on a wall facing +-x, with frame, vision panel, lever handle and kick plate
    const door = (x, y, z, face) => {
      const f = (a, c) => [Math.min(x + face * a, x + face * c), Math.max(x + face * a, x + face * c)];
      b.box('dark', ...f(0, 0.05), y, y + 2.24, z - 0.62, z + 0.62);
      b.box('door', ...f(0.02, 0.075), y + 0.01, y + 2.16, z - 0.54, z + 0.54);
      b.box('glass', ...f(0.075, 0.085), y + 1.25, y + 1.9, z - 0.36, z - 0.14);
      b.box('steel', ...f(0.075, 0.14), y + 1.02, y + 1.06, z + 0.28, z + 0.44);
      b.box('steel', ...f(0.075, 0.09), y + 0.12, y + 0.34, z - 0.5, z + 0.5);
    };

    // ---------- floors and slabs ----------
    const slab = (layer, y0, y1, x0, x1, z0, z1) => b.box('concrete', x0, x1, y0, y1, z0, z1, layer);
    const edge = (layer, y0, y1, z0, z1, x = 8) => b.box('orange', x - 0.05, x + 0.07, y0 - 0.03, y1 + 0.03, z1, z0, layer);

    slab('ground', -0.35, -0.014, -8, 8, -6, END);
    slab('ground', -0.35, -0.014, -1.62, 1.62, -0.8, -6);
    edge('ground', -0.35, 0, -6, END);
    edge('ground', -0.35, 0, -6, END, -8);
    b.box('lino', -1.5, 1.5, -0.014, 0.004, -20, -0.8, 'ground');
    b.box('lino', -1.5, 1.5, -0.014, 0.004, END, -36, 'ground');
    // atrium floor: boards
    for (let x = -8; x < 8; x += 0.62) b.box('timber', x + 0.012, Math.min(8, x + 0.62), -0.014, 0.001 + R() * 0.002, -36, -20, 'ground');

    // first floor, with the two storey void of the healing core
    slab('first', 3.2, F, -8, 8, -6, -20); slab('first', 3.2, F, -8, 8, -36, END);
    slab('first', 3.2, F, -8, -5.5, -20, -36); slab('first', 3.2, F, -5.5, 8, -20, -22); slab('first', 3.2, F, -5.5, 8, -34, -36);
    for (const [z0, z1] of [[-6, -22], [-34, END]]) { edge('first', 3.2, F, z0, z1); edge('first', 3.2, F, z0, z1, -8); }
    // orange fascia round the void, and its balustrades
    b.box('orange', -5.56, -5.44, 3.18, 3.62, -34, -22, 'first');
    b.box('orange', -5.5, 8, 3.18, 3.62, -22.06, -21.94, 'first');
    b.box('orange', -5.5, 8, 3.18, 3.62, -34.06, -33.94, 'first');
    rail(-5.55, F, -22, -34, 'first');
    for (const z of [-21.95, -34.05]) {
      const x1 = z > -30 ? 6.1 : 8;
      b.box('glass', -5.5, x1, F + 0.12, F + 0.98, z - 0.01, z + 0.01, 'first');
      b.box('timber', -5.5, x1, F + 1.02, F + 1.08, z - 0.04, z + 0.04, 'first');
      for (let x = -5.5; x < x1; x += 1.45) b.box('steel', x - 0.02, x + 0.02, F, F + 1.04, z - 0.02, z + 0.02, 'first');
    }

    // ---------- roof: taller to the entry end, stepping down beyond -46 as on b04 ----------
    const roofSlab = (x0, x1, z0, z1, y0 = 6.8, y1 = 7.2) => slab('roof', y0, y1, x0, x1, z0, z1);
    roofSlab(-8, 8, -6, -21); roofSlab(-8, 8, -35, -46); roofSlab(-8, -7, -21, -35); roofSlab(7, 8, -21, -35);
    roofSlab(-8, 8, -46, END, 6.3, 6.65);
    for (const x of [8, -8]) { edge('roof', 6.8, 7.3, -6, -46, x); edge('roof', 6.3, 6.75, -46, END, x); }
    b.box('orange', -8, 8, 6.8, 7.3, -6.06, -5.94, 'roof');
    // the healing core rises to eleven metres: glazed clerestory and a beamed glass roof
    for (let z = -21; z >= -35.01; z -= 1.4) b.box('timber', -7, 7, 10.6, 11.0, z - 0.07, z + 0.07, 'roof');
    for (let x = -7; x <= 7.01; x += 1.4) b.box('white', x - 0.035, x + 0.035, 11.0, 11.08, -35, -21, 'roof');
    for (const x of [-7, 7]) {
      for (let z = -21; z >= -35.01; z -= 1.75) b.box('white', x - 0.06, x + 0.06, 7.2, 10.6, z - 0.05, z + 0.05, 'roof');
      b.box('glass', x - 0.01, x + 0.01, 7.2, 10.6, -35, -21, 'roof');
      b.box('orange', x - 0.1, x + 0.1, 7.15, 7.32, -35, -21, 'roof');
    }
    for (const z of [-21, -35]) {
      for (let x = -7; x <= 7.01; x += 1.75) b.box('white', x - 0.05, x + 0.05, 7.2, 10.6, z - 0.06, z + 0.06, 'roof');
      b.box('glass', -7, 7, 7.2, 10.6, z - 0.01, z + 0.01, 'roof');
      b.box('timber', -7, 7, 10.5, 10.7, z - 0.1, z + 0.1, 'roof');
    }

    // ---------- walls of the storeys ----------
    for (const [za, zb, kind] of BAYS) {
      const zc = (za + zb) / 2, d = za - zb;
      for (const [layer, y] of [['ground', 0], ['first', F]]) {
        const top = y + 3.2;
        b.layer = layer;
        for (const s of [1, -1]) {
          const X = (a) => a * s;
          const bx = (key, a0, a1, y0, y1, z0, z1) => b.box(key, Math.min(X(a0), X(a1)), Math.max(X(a0), X(a1)), y0, y1, z0, z1);
          // party wall with its cut edge
          bx('wall', 1.9, 8, y, top, zb, zb + 0.12);
          bx('orange', 7.92, 8.06, y, top, zb - 0.02, zb + 0.14);
          // back wall of the room, against the corridor
          bx('plaster', 1.84, 1.98, y, top, zb, za);
          bx('dark', 1.98, 2.0, y, y + 0.12, zb, za);
          const hero = s > 0 && layer === 'ground' && za === -36;
          if (kind !== 'stair' && !hero) {
            door(X(1.98), y, zc + d * 0.28, s);
            bx('dark', 1.98, 2.0, y + 1.1, y + 2.1, zc - d * 0.34, zc + d * 0.06);
            bx('warm', 2.0, 2.01, y + 1.16, y + 2.04, zc - d * 0.31, zc + d * 0.03);
            bx('lamp', 3.6, 5.8, top - 0.035, top - 0.005, zc - 0.11, zc + 0.11);
          }
        }
        if (kind === 'stair') {
          // zig-zag flights, as at the left of b04
          const z0 = za - 0.8, z1 = zb + 0.8, n = 12;
          for (let f = 0; f < 2; f++) {
            const from = f ? z1 : z0, to = f ? z0 : z1, x = f ? 4.3 : 6.4, y0 = y + f * 1.8;
            for (let i = 0; i < n; i++) {
              const zz = THREE.MathUtils.lerp(from, to, (i + 0.5) / n), yy = y0 + ((i + 1) / n) * 1.8;
              b.box('white', x - 0.75, x + 0.75, yy - 0.19, yy, zz - 0.23, zz + 0.23);
            }
            b.rod('orange', [x + 0.8, y0 - 0.05, from], [x + 0.8, y0 + 1.75, to], 0.07, undefined, 6);
            b.rod('timber', [x + 0.8, y0 + 0.95, from], [x + 0.8, y0 + 2.75, to], 0.035, undefined, 6);
            for (let i = 0; i <= 6; i++) {
              const zz = THREE.MathUtils.lerp(from, to, i / 6), yy = y0 + (i / 6) * 1.8;
              b.rod('steel', [x + 0.8, yy, zz], [x + 0.8, yy + 0.95, zz], 0.014, undefined, 4);
            }
          }
          b.box('white', 3.5, 7.2, y + 1.62, y + 1.8, zb + 0.14, z1 + 0.2);
          continue;
        }
        rail(7.9, y, za - 0.08, zb + 0.2);
        const t = layer === 'ground' && za === -36 ? -1 : Math.floor(R() * 4);
        if (t === -1) {
          bed(5.0, y, zc - 1.35); chair(3.0, y, zc + 1.45); pot(layer, 6.9, y, zc + 1.5, 1.1);
          b.box('white', 2.0, 2.5, 0, 0.75, zc - 1.95, zc - 1.35);
          b.box('lamp', 2.0, 2.04, 2.5, 2.53, zc - 1.2, zc + 1.2);
          // frame of the picture
          const hw = PIC / 2, hh = PIC / 2.045 / 2;
          b.box('timber', 1.98, 2.03, 1.55 - hh - 0.05, 1.55 + hh + 0.05, zc - hw - 0.05, zc + hw + 0.05);
        } else if (t === 0) { bed(4.6, y, zc + 0.6); chair(3.3, y, zc - 0.9); pot(layer, 6.9, y, zb + 0.6); }
        else if (t === 1) { bed(4.4, y, zc - 0.3); bed(4.4, y, zc + 1.2); }
        else if (t === 2) {
          b.box('timber', 3.2, 4.6, y + 0.72, y + 0.78, zc - 0.9, zc + 0.1);
          for (const x of [3.3, 4.5]) b.box('dark', x - 0.03, x + 0.03, y, y + 0.72, zc - 0.85, zc + 0.05);
          b.box('dark', 3.7, 3.76, y + 0.84, y + 1.24, zc - 0.7, zc - 0.1);
          chair(5.1, y, zc - 0.4); b.box('white', 2.0, 2.45, y, y + 1.9, zb + 0.3, zb + 1.5); pot(layer, 7.1, y, za - 0.6, 0.85);
        } else {
          for (let k = 0; k < 3; k++) chair(3.0, y, zc - 1 + k);
          pot(layer, 6.6, y, zc + 1.2, 1.15); pot(layer, 6.9, y, zc - 1.3, 0.8);
        }
        // rooms of the far wing, seen when the building comes apart
        bed(-4.8, y, zc + 0.5); b.box('timber', -7.95, -7.4, y, y + 0.9, zc - 1.4, zc + 0.2);
      }
    }
    // far elevation: punched windows in the outer wall of the back rooms
    for (const [layer, y] of [['ground', 0], ['first', F]]) {
      for (const [za, zb] of BAYS) {
        const zc = (za + zb) / 2;
        b.box('wall', -8, -7.86, y, y + 0.9, zb, za, layer);
        b.box('wall', -8, -7.86, y + 2.4, y + 3.2, zb, za, layer);
        b.box('wall', -8, -7.86, y + 0.9, y + 2.4, zb, zc - 1.1, layer);
        b.box('wall', -8, -7.86, y + 0.9, y + 2.4, zc + 1.1, za, layer);
        b.box('glass', -7.95, -7.93, y + 0.9, y + 2.4, zc - 1.1, zc + 1.1, layer);
        b.box('dark', -7.98, -7.9, y + 0.9, y + 2.4, zc - 0.03, zc + 0.03, layer);
      }
    }
    b.layer = 'ground';

    // ---------- the last five metres of hall ----------
    for (const s of [-1, 1]) {
      const bx = (key, a0, a1, y0, y1, za, zb) => b.box(key, Math.min(s * a0, s * a1), Math.max(s * a0, s * a1), y0, y1, zb, za, 'ground');
      bx('plaster', 1.5, 1.64, 0, 3.2, -14.2, -20);
      bx('dark', 1.485, 1.5, 0, 0.13, -14.2, -20);
      bx('timber', 1.42, 1.5, 0.86, 0.93, -14.4, -19.6);
      bx('lamp', 1.16, 1.24, 2.985, 3.0, -15.6, -19.2);
    }
    b.box('lino', -1.5, 1.5, -0.014, 0.004, -20, -14.2, 'ground');
    b.box('plaster', -1.64, 1.64, 3.0, 3.2, -20, -14.2, 'ground');
    for (const [x, key] of [[-0.75, 'blue'], [-0.25, 'blue'], [0.25, 'red'], [0.75, 'red']]) {
      b.rod(key, [x, 2.75, -14.2], [x, 2.75, -21.6], 0.06, 'ground', 14);
      b.rod(key, [x, 2.75, -21.6], [x, 3.25, -21.9], 0.06, 'ground', 14);
      for (let z = -15.4; z > -20; z -= 1.3) { b.rod('steel', [x, 2.75, z], [x, 2.75, z - 0.05], 0.072, 'ground', 14); b.box('dark', x - 0.008, x + 0.008, 2.8, 3.0, z - 0.03, z - 0.015, 'ground'); }
    }

    // ---------- the healing core ----------
    // end walls with doorways, ground storey and gallery storey
    for (const z of [-20, -36]) {
      for (const [layer, y0, y1, dh] of [['ground', 0, 3.2, 3.0], ['first', F, 6.8, 2.7]]) {
        b.box('plaster', -8, -1.55, y0, y1, z - 0.09, z + 0.09, layer);
        b.box('plaster', 1.55, 8, y0, y1, z - 0.09, z + 0.09, layer);
        b.box('plaster', -1.55, 1.55, y0 + dh, y1, z - 0.09, z + 0.09, layer);
        for (const x of [-1.6, 1.6]) b.box('timber', x - 0.07, x + 0.07, y0, y0 + dh, z - 0.13, z + 0.13, layer);
      }
      b.box('dark', -8, -1.55, 0, 0.13, z - 0.1, z + 0.1, 'ground');
      b.box('dark', 1.55, 8, 0, 0.13, z - 0.1, z + 0.1, 'ground');
    }
    // a lit glazed screen closes the far doorway
    b.box('warm', -1.55, 1.55, 0, 3.0, -36.14, -36.1, 'ground');
    for (const x of [-1.5, -0.5, 0.5, 1.5]) b.box('timber', x - 0.035, x + 0.035, 0, 3.0, -36.1, -36.03, 'ground');
    for (const y of [0.04, 2.35, 2.96]) b.box('timber', -1.55, 1.55, y - 0.035, y + 0.035, -36.1, -36.03, 'ground');
    // interior windows of the upper rooms looking into the void
    for (const x of [-6.6, -4.4, 3.0, 5.6]) {
      b.box('dark', x - 0.8, x + 0.8, F + 0.9, F + 2.35, -35.92, -35.88, 'first');
      b.box('warm', x - 0.74, x + 0.74, F + 0.96, F + 2.29, -35.88, -35.87, 'first');
      b.box('dark', x - 0.02, x + 0.02, F + 0.9, F + 2.35, -35.87, -35.85, 'first');
    }
    // far wall: tall daylit slots between timber fins
    for (const [layer, y0, y1] of [['ground', 0, 3.2], ['first', F, 6.8]]) {
      for (let z = -20; z > -35.9; z -= 2) {
        b.box('plaster', -8, -7.82, y0, y1, z - 0.7, z, layer);
        b.box('sky', -7.95, -7.93, y0 + 0.35, y1 - 0.25, z - 2, z - 0.7, layer);
        b.box('plaster', -8, -7.82, y0, y0 + 0.35, z - 2, z - 0.7, layer);
        b.box('plaster', -8, -7.82, y1 - 0.25, y1, z - 2, z - 0.7, layer);
        for (const k of [0.72, 1.15, 1.58]) b.box('timber', -7.9, -7.62, y0, y1, z - k - 0.04, z - k, layer);
      }
    }
    // slim columns under the gallery
    for (const z of [-23, -27, -31]) b.rod('white', [-5.7, 0, z], [-5.7, 3.2, z], 0.09, 'ground', 14);
    // the long stair of b04, descending along the cut face
    {
      const n = 22, z0 = -22, z1 = -30.6;
      for (let i = 0; i < n; i++) {
        const z = THREE.MathUtils.lerp(z0, z1, (i + 0.5) / n), y = F * (1 - i / n);
        b.box('timber', 6.15, 7.35, y - 0.06, y, z - 0.22, z + 0.22, 'ground');
        b.box('white', 6.2, 7.3, y - 0.2, y - 0.06, z - 0.2, z + 0.2, 'ground');
      }
      for (const x of [6.1, 7.4]) {
        b.rod('orange', [x, F - 0.2, z0], [x, -0.1, z1], 0.11, 'ground', 8);
        b.rod('timber', [x, F + 1.0, z0], [x, 1.05, z1], 0.04, 'ground', 8);
        for (let i = 0; i <= 12; i++) {
          const z = THREE.MathUtils.lerp(z0, z1, i / 12), y = F * (1 - i / 12);
          b.rod('steel', [x, y - 0.1, z], [x, y + 1.0, z], 0.014, 'ground', 4);
        }
      }
    }
    // the curved stair behind the trees, climbing to the far gallery
    {
      const cx = 3.6, cz = -34, r = 3.0, n = 24;
      const at = (s, rr, y) => [cx + Math.cos(s * Math.PI) * rr, y, cz + Math.sin(s * Math.PI) * rr];
      for (let i = 0; i < n; i++) {
        const s = (i + 0.5) / n, y = ((i + 1) / n) * F, a = s * Math.PI;
        const tread = (key, y0, y1, w, d) => {
          const g = new THREE.BoxGeometry(w, y1 - y0, d);
          g.rotateY(-a);
          g.translate(cx + Math.cos(a) * r, (y0 + y1) / 2, cz + Math.sin(a) * r);
          b.add(key, g, 'ground');
        };
        tread('timber', y - 0.06, y, 1.3, 0.43);
        tread('white', y - 0.3, y - 0.06, 1.24, 0.42);
      }
      for (const rr of [r - 0.68, r + 0.68]) {
        const pts = (dy) => Array.from({ length: 13 }, (_, i) => at(i / 12, rr, (i / 12) * F + dy));
        b.tube('white', pts(-0.12), 0.13, 'ground', 8);
        b.tube('orange', pts(-0.3), 0.05, 'ground', 6);
        b.tube('timber', pts(1.05), 0.045, 'ground', 8);
        for (let i = 0; i <= 24; i++) { const p = at(i / 24, rr, (i / 24) * F); b.rod('steel', p, [p[0], p[1] + 1.05, p[2]], 0.013, 'ground', 4); }
      }
    }
    // planted beds: low timber-topped walls, soil, ferns and shrubs
    const beds = [[3.4, -27.2, 1.9], [-3.3, -30.2, 1.7], [4.6, -31.6, 1.0], [-6.4, -33.4, 1.0], [0.4, -32.6, 1.0]];
    for (const [x, z, r] of beds) {
      b.rod('concrete', [x, 0, z], [x, 0.34, z], r, 'ground', 36);
      b.rod('soil', [x, 0.34, z], [x, 0.38, z], r - 0.1, 'ground', 36);
      const rim = new THREE.TorusGeometry(r - 0.02, 0.07, 6, 48);
      rim.rotateX(Math.PI / 2); rim.translate(x, 0.36, z);
      b.add('timber', rim, 'ground');
      for (let i = 0; i < r * r * 11; i++) {
        const a = R() * 6.28, q = Math.sqrt(R()) * (r - 0.1);
        ferns.push([x + Math.cos(a) * q, 0.34, z + Math.sin(a) * q, 0.45 + R() * 0.5, R() * 6.28]);
      }
      for (let i = 0; i < r * 14; i++) {
        const a = R() * 6.28, q = Math.sqrt(R()) * r * 0.85;
        leaf('ground', x + Math.cos(a) * q, 0.45 + R() * 0.3, z + Math.sin(a) * q, 0.5 + R() * 0.3);
      }
    }
    // trees: tapered trunks, forking limbs, crowns of real leaves
    const limb = (a, c, r0, r1) => {
      const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c);
      const g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(C), 9, 1, true);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), C.clone().sub(A).normalize()));
      g.translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2);
      b.add('bark', g, 'ground');
    };
    const tree = (x, z, h, rr) => {
      const fork = [x + 0.12, h * 0.45, z - 0.06];
      limb([x, 0.3, z], fork, h * 0.028, h * 0.018);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.1 + R(), e = [x + Math.cos(a) * rr * (0.35 + R() * 0.5), h * (0.66 + R() * 0.24), z + Math.sin(a) * rr * (0.35 + R() * 0.5)];
        limb(fork, e, h * 0.014, 0.012);
        for (let k = 0; k < 16 + h * 3; k++) {
          const u = R() * 6.28, v = R() * 2 - 1, q = Math.cbrt(R()) * rr * 0.55, s = Math.sqrt(1 - v * v);
          leaf('ground', e[0] + Math.cos(u) * s * q, e[1] + v * q * 0.7, e[2] + Math.sin(u) * s * q, 0.62 + R() * 0.4);
        }
      }
    };
    tree(3.2, -27.4, 8.6, 2.5);
    tree(-3.2, -30.4, 6.2, 1.9);
    tree(4.6, -31.6, 3.5, 1.1);
    tree(-6.4, -33.4, 3.0, 0.9);
    // benches and people in the core
    for (const [x, z] of [[2.4, -29.6], [-2.6, -27.2]]) {
      b.box('timber', x - 0.9, x + 0.9, 0.4, 0.47, z - 0.25, z + 0.25, 'ground');
      for (const dx of [-0.7, 0.7]) b.box('concrete', x + dx - 0.08, x + dx + 0.08, 0, 0.4, z - 0.22, z + 0.22, 'ground');
    }

    // ---------- glazed face of the core (drawn back while the camera passes through) ----------
    for (const [y0, y1] of [[0, 3.2], [3.6, 6.8]]) {
      for (let z = -20; z >= -36.01; z -= 2) b.box('dark', 7.9, 8.02, y0, y1, z - 0.04, z + 0.04, 'curtain');
      b.box('dark', 7.9, 8.02, y0 + 2.45, y0 + 2.52, -36, -20, 'curtain');
      b.box('glass', 7.95, 7.97, y0, y1, -36, -20, 'curtain');
    }

    // ---------- under the building: piles, ground beams, recessed lit undercroft ----------
    for (let z = -7; z > END; z -= 3.3) {
      for (const x of [7.4, 3, -1.5, -7.4]) {
        b.rod('concrete', [x, G, z], [x, -0.35, z], 0.19, 'found', 10);
        b.box('concrete', x - 0.45, x + 0.45, G, G + 0.14, z - 0.45, z + 0.45, 'found');
      }
    }
    for (let z = -8; z > END + 3; z -= 3.4) {
      b.box('wall', 4.2, 4.4, G, -0.35, z - 1.1, z, 'found');
      b.box(R() > 0.45 ? 'warm' : 'dark', 4.22, 4.3, G + 0.15, -0.55, z - 3.4, z - 1.1, 'found');
      for (const k of [1.9, 2.6]) b.box('dark', 4.3, 4.36, G, -0.35, z - k - 0.03, z - k, 'found');
    }

    // ---------- roof plant, planting, lamps (b04) ----------
    b.layer = 'roof';
    const ahu = (x, z, w, h, d, y = 7.2) => {
      b.box('steel', x - w / 2, x + w / 2, y + 0.18, y + 0.18 + h, z - d / 2, z + d / 2);
      for (const dz of [-d / 2 + 0.12, d / 2 - 0.12]) b.box('dark', x - w / 2, x + w / 2, y, y + 0.18, z + dz - 0.06, z + dz + 0.06);
      for (let k = 1; k < 6; k++) b.box('dark', x + w / 2, x + w / 2 + 0.015, y + 0.18 + (h * k) / 6, y + 0.21 + (h * k) / 6, z - d / 2 + 0.15, z - 0.1);
      b.box('dark', x + w / 2, x + w / 2 + 0.02, y + 0.3, y + h, z + 0.15, z + 0.19);
    };
    ahu(3, -10, 2.4, 1.5, 3.0); ahu(4.5, -16, 1.6, 0.9, 1.8); ahu(-2, -12, 2.2, 1.2, 2.6); ahu(3.4, -38, 2.6, 1.1, 4.2); ahu(-3, -42, 2, 1.4, 2); ahu(5, -43.5, 1.4, 0.8, 1.4);
    for (const [x, y, z0, z1, r] of [[6, 7.75, -8, -19, 0.28], [1.6, 7.65, -10, -22, 0.22], [6.2, 7.7, -34, -45, 0.28], [0.8, 8.05, -36, -44, 0.2]]) {
      b.tube('steel', [[x - 1.6, y - 0.2, z0 + 0.3], [x - 0.2, y + 0.1, z0], [x, y, z0 - 1.2], [x, y, (z0 + z1) / 2], [x, y, z1 + 1.2], [x - 0.3, y + 0.15, z1], [x - 1.8, y - 0.3, z1 - 0.2]], r, 'roof', 10);
      for (let z = z0 - 1.5; z > z1 + 1.2; z -= 1.4) {
        const t = new THREE.TorusGeometry(r + 0.012, 0.022, 5, 16); t.translate(x, y, z); b.add('steel', t);
        b.box('dark', x - 0.05, x + 0.05, 7.2, y - r, z - 0.05, z + 0.05);
      }
    }
    for (const [a, c] of [[-6.6, -10], [-12.5, -22.5], [-34, -46]]) {
      b.box('soil', 7.1, 7.75, 7.2, 7.38, c, a);
      for (let z = a; z > c; z -= 0.28) leaf('roof', 7.4 + (R() - 0.5) * 0.3, 7.45 + R() * 0.12, z, 0.45 + R() * 0.2);
    }
    for (let z = -47; z > END + 1; z -= 4.4) {
      b.rod('dark', [6.8, 6.65, z], [6.8, 8.3, z], 0.035, 'roof', 6);
      const g = new THREE.SphereGeometry(0.11, 10, 8); g.translate(6.8, 8.36, z); b.add('lamp', g);
    }
    for (const [x, z] of [[-4, -8], [-5.5, -40], [-2, -64]]) { const y = z < -46 ? 6.65 : 7.2; b.box('wall', x - 1.2, x + 1.2, y, y + 1.4, z - 1.4, z + 1.4); b.box('orange', x - 1.26, x + 1.26, y + 1.4, y + 1.5, z - 1.46, z + 1.46); }
    for (let i = 0; i < 40; i++) leaf('roof', -6.6 + R() * 1.6, 7.5 + R() * 1.0, -16 - R() * 2.4, 0.7);

    // ---------- services in the ceiling voids: the layers between the floors in b05 ----------
    for (const [layer, y] of [['hvacG', 2.98], ['hvac1', 6.55]]) {
      for (const [x, key] of [[-0.7, 'blue'], [0.7, 'red']]) {
        const xm = x < 0 ? -6.6 : -6.0;
        for (const [a, c, at] of [[-6, -20.3, x], [-20.3, -35.7, xm], [-35.7, END + 1, x]]) {
          b.box('steel', at - 0.22, at + 0.22, y - 0.09, y + 0.09, c, a, layer);
        }
        for (const z of [-20.3, -35.7]) b.box('steel', Math.min(x, xm), Math.max(x, xm), y - 0.08, y + 0.08, z - 0.2, z + 0.2, layer);
        for (const [za, zb] of BAYS) {
          const z = (za + zb) / 2 + x;
          b.box(key, Math.min(x, x * 9), Math.max(x, x * 9), y - 0.05, y + 0.07, z - 0.09, z + 0.09, layer);
          for (const k of [3.2, 6.2]) b.box('steel', Math.sign(x) * k - 0.22, Math.sign(x) * k + 0.22, y - 0.14, y - 0.05, z - 0.22, z + 0.22, layer);
        }
      }
      b.box('steel', -7.6, -5.9, y - 0.3, y + 0.35, -11.5, -9, layer);
      b.box('steel', 5.4, 7.0, y - 0.3, y + 0.35, -52, -49.5, layer);
    }

    const layers = b.build(kit, M);
    const warmth = canvasTex(64, 64, (g) => {
      const r = g.createRadialGradient(32, 14, 2, 32, 20, 40);
      r.addColorStop(0, '#fff'); r.addColorStop(1, '#000');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    });
    const glow = glowMat(warmth, 0xffb261, 0.3);
    const rooms = [];
    for (const [layer, y] of [['ground', 0], ['first', F]]) {
      const list = BAYS.filter(([za, , kind]) => kind === 'room' && !(layer === 'ground' && za === -36)).map(([za, zb]) => quad([2.03, y + 0.05, za - 0.15], [2.03, y + 0.05, zb + 0.2], [2.03, y + 3.15, zb + 0.2], [2.03, y + 3.15, za - 0.15]));
      const m = new THREE.Mesh(kit.merge(list), glow);
      layers[layer].add(m);
      rooms.push(m);
    }
    for (const l of Object.values(layers)) inner.add(l);

    // ---------- leaves and ferns ----------
    const leafTex = await kit.texture('assets/3d/opening/plants/shrub_03.webp');
    const leafGeo = (() => {
      const rects = [[28, 22, 135, 135], [163, 63, 260, 172], [16, 160, 158, 310], [245, 310, 383, 455], [237, 196, 301, 280]];
      const pos = [], uv = [], nor = [], idx = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), o = new THREE.Vector3();
      const Q = kit.rand(5);
      for (let i = 0; i < 26; i++) {
        const [x0, y0, x1, y1] = rects[i % rects.length];
        const s = 0.085 + Q() * 0.05;
        o.set(Q() - 0.5, (Q() - 0.5) * 0.7, Q() - 0.5).multiplyScalar(0.58);
        q.setFromEuler(e.set(-1.2 + Q() * 1.4, Q() * 6.28, Q() - 0.5));
        const base = pos.length / 3;
        for (const [a, c, U, V] of [[-1, -1, x0, y1], [1, -1, x1, y1], [1, 1, x1, y0], [-1, 1, x0, y0]]) {
          v.set(a * s, c * s, Math.abs(a) * s * 0.35).applyQuaternion(q).add(o);
          pos.push(v.x, v.y, v.z); uv.push(U / 512, 1 - V / 512);
          v.copy(o).normalize().multiplyScalar(0.6).y += 0.8; v.normalize(); nor.push(v.x, v.y, v.z);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setIndex(idx);
      return g;
    })();
    const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.6, emissive: 0x141f08 });
    const frondGeo = (() => {
      const pos = [], idx = [];
      const Q = kit.rand(9);
      for (let f = 0; f < 11; f++) {
        const a = (f / 11) * 6.28 + Q() * 0.5, len = 0.6 + Q() * 0.45, lift = 0.5 + Q() * 0.45, n = 11;
        const ca = Math.cos(a), sa = Math.sin(a);
        const P = (t, w) => {
          const r = t * len, y = Math.sin(t * 2.3) * lift * len - t * t * 0.12;
          return [ca * r - sa * w, y, sa * r + ca * w];
        };
        for (let i = 0; i < n; i++) {
          const t = 0.12 + (i / n) * 0.88, w = 0.13 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.85) + 0.015;
          for (const s of [-1, 1]) {
            const base = pos.length / 3;
            pos.push(...P(t, 0), ...P(t + 0.1, s * w), ...P(t + 0.075, 0));
            idx.push(base, base + 1, base + 2);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    })();
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x506a2c, side: THREE.DoubleSide, roughness: 0.65, emissive: 0x0b1305 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x6f6a42, side: THREE.DoubleSide, roughness: 0.8 });
    life?.sway(leafMat, { amount: 0.022, stiffness: 0.8, scale: 0.6, base: 0 });
    life?.sway(frondMat, { amount: 0.03, stiffness: 0.6, scale: 0.5, base: 0 });
    const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), tint = new THREE.Color();
    const scatter = (geo, mat, list, layer, place) => {
      if (!list.length) return;
      const m = kit.instances(geo, mat, list.map((it) => { const [rot, s] = place(it); return mx.compose(pv.set(it[0], it[1], it[2]), q.setFromEuler(rot), sv.setScalar(s)).clone(); }));
      list.forEach((_, i) => m.setColorAt(i, tint.setHSL(0.21 + R() * 0.09, 0.1 + R() * 0.25, 0.48 + R() * 0.3)));
      if (!layers[layer]) { layers[layer] = new THREE.Group(); inner.add(layers[layer]); }
      layers[layer].add(m);
    };
    for (const layer of ['ground', 'first', 'roof']) scatter(leafGeo, leafMat, clusters[layer], layer, (it) => [eu.set((R() - 0.5) * 0.6, R() * 6.28, (R() - 0.5) * 0.6), it[3]]);
    scatter(frondGeo, frondMat, ferns, 'ground', (it) => [eu.set(0, it[4], 0), it[3]]);

    // ---------- soft light: shafts through the lantern, light on the corridor floor ----------
    const shaftTex = canvasTex(64, 256, (g) => {
      const v = g.createLinearGradient(0, 0, 0, 256);
      v.addColorStop(0, '#000'); v.addColorStop(0.18, '#fff'); v.addColorStop(1, '#000');
      g.fillStyle = v; g.fillRect(0, 0, 64, 256);
      g.globalCompositeOperation = 'multiply';
      const h = g.createLinearGradient(0, 0, 64, 0);
      h.addColorStop(0, '#000'); h.addColorStop(0.5, '#fff'); h.addColorStop(1, '#000');
      g.fillStyle = h; g.fillRect(0, 0, 64, 256);
    });
    const soft = new THREE.Group();
    const shaftMat = glowMat(shaftTex, 0xffedcb, 0.085);
    for (let i = 0; i < 9; i++) {
      const x = -3.5 + R() * 8, z = -24 - R() * 9, w = 0.5 + R() * 1.2;
      soft.add(new THREE.Mesh(quad([x - 2.6, 0, z - 0.6], [x - 2.6 + w, 0, z - 0.6], [x + 1.4 + w * 0.6, 10.8, z + 1], [x + 1.4, 7.3, z + 1]), shaftMat));
    }
    const spot = canvasTex(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      r.addColorStop(0, '#fff'); r.addColorStop(1, '#000');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    });
    inner.add(soft);
    // dust hanging in the light
    const dustPos = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) dustPos.set([-5 + R() * 11, R() * 7, -22 - R() * 13], i * 3);
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: spot, color: 0xfff3da, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    inner.add(dust);
    // one leaf that now and then lets go of the tall tree
    const fallen = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshStandardMaterial({ map: leafTex.clone(), alphaTest: 0.45, side: THREE.DoubleSide, color: 0xd2b46a }));
    fallen.material.map.repeat.set(107 / 512, 113 / 512);
    fallen.material.map.offset.set(28 / 512, 1 - 135 / 512);
    fallen.visible = false;
    inner.add(fallen);

    // ---------- the ground the building stands on ----------
    const site = buildSite({ kit, M, leafTex, frondGeo, grassMat, life, G });
    inner.add(site);
    life?.sway(grassMat, { amount: 0.05, stiffness: 0.4, scale: 0.4, base: 0 });

    // ground floor plan, redrawn from b05 (pixels of the sheet crop: u along the building, v across)
    const P = (u, v) => [(v - 205) * 0.095 + 1.5, -5 - (u - 40) * 0.048];
    const lines = [];
    const path = (...pts) => lines.push(pts.map((p) => P(...p)));
    const box = (u0, v0, u1, v1) => path([u0, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0]);
    path([40, 28], [480, 28], [600, 85], [690, 118], [730, 28], [1285, 28], [1285, 178], [805, 178], [780, 188], [770, 205], [780, 222], [805, 232], [1285, 232], [1285, 378], [890, 378], [830, 345], [640, 250], [622, 256], [520, 256], [505, 232], [40, 232], [40, 28]);
    path([40, 180], [505, 180], [522, 192], [524, 215], [505, 230]);
    box(40, 232, 332, 378); box(332, 232, 500, 305); box(410, 232, 500, 290); box(40, 100, 105, 192); box(665, 250, 770, 300); box(1225, 215, 1285, 270); box(1045, 32, 1285, 150);
    const row = (u0, u1, v0, v1, step) => { box(u0, v0, u1, v1); for (let u = u0 + step; u < u1 - step * 0.4; u += step) path([u, v0], [u, v1]); };
    row(125, 375, 30, 62, 62); row(120, 280, 76, 115, 30); row(295, 470, 76, 115, 30); row(110, 320, 130, 178, 36);
    row(735, 1000, 30, 68, 37); row(772, 1025, 80, 122, 37); row(800, 1025, 135, 178, 37);
    row(820, 1285, 232, 270, 56); row(842, 1270, 285, 322, 45); row(880, 1280, 336, 378, 40);
    for (let k = 0; k < 4; k++) path([484 + k * 30, 36 + k * 15], [478 + k * 30, 92 + k * 15]);
    path([1065, 40], [1135, 100], [1135, 145]); path([1265, 40], [1180, 100], [1180, 145]); path([1100, 40], [1100, 75], [1210, 75], [1210, 40]);
    const plan = kit.planLines(lines, { width: 0.2, y: G + 0.02, color: 0xa87a2e });
    inner.add(plan);

    // ---------- the picture on the wall of one ward room ----------
    const grade = gradeUniforms();
    const still = await kit.texture('assets/img/m23.webp', { srgb: false });
    still.anisotropy = 8;
    const picture = new THREE.Mesh(picturePlane(PIC, PIC / 2.045, STILL), trueColour(still, grade));
    picture.rotation.y = Math.PI / 2;
    picture.position.set(2.035, 1.55, ROOM);
    layers.ground.add(picture);

    // ---------- the part names of the exploded axonometric: one column down the side ----------
    const eye = new THREE.Vector3(74.5, 35, Z0), aim = new THREE.Vector3(2.5, 12, -35 + Z0);
    const aspect = screenAspect(), tall = aspect < 0.85;
    if (tall) { // the same pull back as camNarrow
      eye.sub(aim).multiplyScalar(1.7).add(aim);
      aim.y -= eye.distanceTo(aim) * 0.13;
    }
    const ahead = aim.clone().sub(eye).normalize(), side = ahead.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), above = side.clone().cross(ahead);
    const half = Math.tan(THREE.MathUtils.degToRad(tall ? 26 : 20)), AT = 20;
    // beside the building on a wide screen, in the sky above it on a tall one
    const names = ['Structural Core', 'HVAC Systems', 'Furniture Systems', 'Healing Core', 'Foundations and Piles'].map((text, i) => {
      const s = label(text, AT * half * 0.056);
      const nx = tall ? -0.5 : 0.6, ny = tall ? 0.86 - i * 0.075 : 0.6 - i * 0.255;
      s.position.copy(eye).addScaledVector(ahead, AT).addScaledVector(side, AT * half * aspect * nx).addScaledVector(above, AT * half * ny);
      group.add(s);
      return s;
    });

    // fold: keep the straight positions and shear them when the building opens into its plan
    const folding = [];
    for (const name of ['ground', 'first', 'hvacG', 'hvac1', 'roof', 'found', 'curtain']) {
      for (const m of layers[name].children) {
        if (!m.isMesh) continue;
        if (m.isInstancedMesh) folding.push({ m, inst: m.instanceMatrix.array, base: Float32Array.from(m.instanceMatrix.array) });
        else folding.push({ m, base: Float32Array.from(m.geometry.attributes.position.array) });
      }
    }
    let folded = 0;
    const fold = (e) => {
      if (e === folded || (e > 0 && e < 1 && Math.abs(e - folded) < 0.001)) return;
      folded = e;
      for (const f of folding) {
        if (f.inst) {
          for (let i = 12; i < f.base.length; i += 16) f.inst[i] = f.base[i] + e * foldX(f.base[i + 2]);
          f.m.instanceMatrix.needsUpdate = true;
          f.m.computeBoundingSphere();
        } else {
          const a = f.m.geometry.attributes.position;
          for (let i = 0; i < f.base.length; i += 3) a.array[i] = f.base[i] + e * foldX(f.base[i + 2]);
          a.needsUpdate = true;
          f.m.geometry.computeBoundingSphere();
        }
      }
    };

    // ---------- camera: p, position, look, fov (building coordinates) ----------
    const keys = [
      [0, 0, 1.65, -15, 0, 1.65, -27, 55],
      [0.07, 0, 1.65, -19.4, 0.1, 2.1, -30, 55],
      [0.18, -1.6, 2.3, -21.8, 0.8, 3.2, -31, 56],
      [0.31, -3.8, 2.7, -22.8, 0.6, 3.4, -31.5, 58],
      [0.375, 2.6, 3.2, -27, -4, 2.4, -31.5, 52],
      [0.41, 14, 5.0, -28, -2, 2.0, -31, 44],
      [0.48, 36, 6.0, -2, -5, 2.6, -23, 40],
      [0.55, 37, 6.4, -9, -4, 2.6, -25, 40],
      [0.635, 74.5, 35, 1, 2.5, 12, -35, 40],
      [0.675, 75, 35, -1, 2.5, 12, -35, 40],
      [0.74, 36, 6.4, -50, 2, 2.6, -26, 40],
      [0.86, 33, 5.6, -53, 2, 2.4, -27, 40],
      [0.915, 16, 2.8, ROOM - 0.4, 2, 1.6, ROOM, 46],
      [0.955, 7.4, 1.7, ROOM, 2, 1.55, ROOM, 50],
      [1, 3.2, 1.55, ROOM, 2, 1.55, ROOM, 50],
    ];
    const posPath = kit.path(keys.map((k) => [k[0], k[1], k[2], k[3] + Z0]));
    const lookPath = kit.path(keys.map((k) => [k[0], k[4], k[5], k[6] + Z0]));
    const fovAt = (p) => {
      let i = 0;
      while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
      return THREE.MathUtils.lerp(keys[i][7], keys[i + 1][7], sm(p, keys[i][0], keys[i + 1][0]));
    };
    // the last stretch settles exactly on the framing the next chapter opens with
    const settle = new THREE.Vector3();
    const place = (p, out, aspect) => {
      posPath(p, out.pos);
      lookPath(p, out.look);
      out.fov = fovAt(p);
      const w = sm(p, 0.94, 1);
      if (w > 0) {
        const d = fit(PIC, PIC / 2.045, aspect) * 1.02;
        const dz = aspect < 0.85 ? -(STILL_FOCUS - 0.5) * PIC : 0; // screen right is -z here
        out.pos.lerp(settle.set(2.035 + d, 1.55, ROOM + Z0 + dz), w);
        out.look.lerp(settle.set(2.035, 1.55, ROOM + Z0 + dz), w);
      }
    };
    const cam = (p, out) => place(p, out, screenAspect());
    const camNarrow = (p, out) => {
      place(p, out, screenAspect());
      const outside = sm(p, 0.4, 0.47) * (1 - sm(p, 0.86, 0.92));
      if (outside > 0) out.pos.sub(out.look).multiplyScalar(1 + outside * 0.7).add(out.look);
      out.look.y -= out.pos.distanceTo(out.look) * 0.13 * (1 - sm(p, 0.9, 0.97));
      out.fov = THREE.MathUtils.lerp(Math.min(78, out.fov * 1.3), 50, sm(p, 0.9, 0.97));
    };

    const P0 = look.presets;
    const core = { ...P0.daylight, sunEl: 52, sunAz: 62, sunInt: 3.6, hemiInt: 0.95, envInt: 0.4, mist: 0.004, mistH: 3, shaft: 0.85, exposure: 0.98, contrast: 0.36, fogDensity: 0.004, bloomTh: 1.1 };
    // a low warm sun from the left of the camera, cool sky in the shade, a little haze behind
    const open = { ...P0.daylight, fogColor: [0.80, 0.76, 0.70], fogDensity: 0.0026, mist: 0.001, mistH: 3, floorY: G, sunAz: 155, sunEl: 17, sunColor: [1.0, 0.74, 0.47], sunInt: 5.2, hemiSky: [0.62, 0.72, 0.95], hemiGround: [0.42, 0.36, 0.26], hemiInt: 0.85, envInt: 0.35, glow: 0.25, shaft: 0.25, contrast: 0.34, vignette: 0.26, monoAmt: 0.03, exposure: 1.0, shadowTint: [0.004, 0.012, 0.03] };
    const framed = pictureState(P0);
    const shaded = { ...core };
    let cloud = 0; // a cloud crossing the sun, set by the life event
    const lookAt = (p) => {
      const outside = sm(p, 0.375, 0.44) * (1 - sm(p, 0.88, 0.93));
      shaded.sunInt = core.sunInt * (1 - 0.6 * cloud);
      shaded.shaft = core.shaft * (1 - 0.8 * cloud);
      shaded.exposure = core.exposure * (1 - 0.1 * cloud);
      if (p > 0.93) return look.mix(core, framed, sm(p, 0.93, 0.99));
      return look.mix(shaded, open, outside);
    };

    const events = [
      { type: 'custom', chance: 0.5, p: [0.06, 0.36], every: [14, 30], run(k) { cloud = k >= 1 ? 0 : Math.sin(Math.max(0, k) * Math.PI); } },
      {
        type: 'custom', chance: 0.4, p: [0.1, 0.36], every: [10, 24],
        run(k) {
          fallen.visible = k > 0 && k < 1;
          fallen.position.set(2.0 - k * 1.2 + Math.sin(k * 17) * 0.25, 5.6 - 5.4 * k, -26.2 + Math.cos(k * 11) * 0.2);
          fallen.rotation.set(Math.sin(k * 23) * 1.2, k * 9, Math.cos(k * 19));
        },
      },
    ];

    const sunCam = look.sun.shadow.camera;
    let reach = 28;
    const update = (p, t) => {
      setGrade(grade, lookAt(p));
      const e = sm(p, 0.57, 0.63) * (1 - sm(p, 0.68, 0.73));
      fold(e);
      layers.ground.position.y = 4.5 * e;
      layers.curtain.position.y = 4.5 * e;
      layers.hvacG.position.y = 9.0 * e;
      layers.first.position.y = 13.0 * e;
      layers.hvac1.position.y = 17.5 * e;
      layers.roof.position.y = 21.5 * e;
      for (const s of names) { s.visible = e > 0.9 && p > 0.63 && p < 0.68; s.material.opacity = sm(p, 0.63, 0.642) * (1 - sm(p, 0.668, 0.68)); }
      for (const m of rooms) m.visible = p > 0.36 && p < 0.94;
      layers.curtain.visible = !(p > 0.355 && p < 0.43) && !(p > 0.89 && p < 0.935);
      plan.draw = sm(p, 0.5, 0.62) * (1 - sm(p, 0.71, 0.76));
      const outside = p > 0.36 && p < 0.94;
      site.visible = outside;
      // seen from far off, the shadow box has to hold the whole building
      const want = outside && p > 0.4 && p < 0.9 ? 66 : 28;
      if (want !== reach) {
        reach = want;
        sunCam.left = sunCam.bottom = -want; sunCam.right = sunCam.top = want;
        sunCam.updateProjectionMatrix();
      }
      dust.visible = p < 0.38;
      if (dust.visible) { dust.position.y = Math.sin(t * 0.11) * 0.25; dust.position.x = Math.sin(t * 0.07) * 0.3; }
      soft.visible = p < 0.4;
      shaftMat.opacity = 0.085 * (1 - sm(p, 0.34, 0.4)) * (1 - 0.8 * cloud);
    };

    return { group, cam, camNarrow, look: lookAt, update, life: events, exit: { pos: [2.035, ROOM + Z0], heading: Math.PI / 2 } };
  },
};
