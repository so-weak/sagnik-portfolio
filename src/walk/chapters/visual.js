// Visualisation: the courtyard behind the brass jali (render m27), and six renders standing in it as
// objects. The walk comes in through the screen the hospital ends on, winds past the pictures, and
// leaves through a last screen to the bridge that the next chapter brings to life.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTex, quad, STILL, TAN, screenAspect, gradeUniforms, setGrade, trueColour, picturePlane, pictureState, JALI, jaliMaterial, jaliPanel, jaliScreen, jaliState } from './hiraeth/lib.js';

const sm = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;
const AZ = -72; // the low sun comes through the screens on the left
const DOOR = -58; // the last screen
const BW = 36, BH = (BW * 629) / 1111, BZ = -84; // the bridge, far behind it
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// [sheet, crop in pixels of the sheet, width in metres, heading of the walk there, turn of the picture]
const PICTURES = [
  [23, STILL, 3.8, -0.1, -0.22],
  [24, [808, 62, 1585, 478], 3.6, 0.12, 0.24],
  [25, [0, 140, 1600, 900], 4.3, -0.12, -0.26],
  [26, [0, 170, 798, 790], 3.0, 0.12, 0.22],
  [27, [0, 4, 1600, 896], 4.0, -0.1, -0.3],
  [28, [803, 190, 1600, 810], 3.3, 0.08, 0.2],
];
const EYES = [V(0.8, 2.0, -3), V(-1.3, 1.95, -11.5), V(1.4, 2.1, -20), V(-1.4, 1.95, -29), V(1.3, 2.1, -38), V(-0.4, 2.0, -47)];
const BEATS = [0.1, 0.26, 0.42, 0.58, 0.74, 0.9];

export default {
  key: 'visual',
  async build(ctx) {
    const { kit, look, renderer, life } = ctx;
    const group = new THREE.Group();
    const R = kit.rand(61);
    const grade = gradeUniforms();
    const aniso = renderer.capabilities.getMaxAnisotropy();
    const load = async (url) => { const t = await kit.texture(url, { srgb: false }); t.anisotropy = aniso; return t; };
    const sheets = await Promise.all(PICTURES.map(([n]) => load(`assets/img/m${n}.webp`)));
    const bridge = await load('assets/3d/hiraeth/bridge-b07.webp');
    const leafTex = await kit.texture('assets/3d/opening/plants/shrub_03.webp');

    // ---------- where each picture stands: right of centre in the view at its text ----------
    const places = PICTURES.map(([, c, w, head, turn], k) => {
      const h = (w * (c[3] - c[1])) / (c[2] - c[0]);
      const fw = w / h > 1.5 ? 0.6 : 0.52; // share of a 16:10 frame it takes up
      const d = w / (fw * 2 * TAN * 1.6);
      const fwd = V(Math.sin(head), 0, -Math.cos(head)), right = V(Math.cos(head), 0, Math.sin(head));
      const at = EYES[k].clone().addScaledVector(fwd, d).addScaledVector(right, 0.25 * TAN * 1.6 * d);
      at.y = [1.85, 2.05, 2.0, 2.15, h / 2 + 0.06, h / 2 + 0.12][k];
      return { w, h, d, fwd, right, at, yaw: -head + turn };
    });

    // ---------- materials ----------
    const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
    const stoneTex = canvasTex(1024, 1024, (g, s) => {
      g.fillStyle = '#6d6258'; g.fillRect(0, 0, s, s);
      const n = 6, t = s / n;
      for (let j = 0; j < n; j++) for (let i = -1; i < n; i++) {
        const v = 138 + R() * 46;
        g.fillStyle = `rgb(${v + 12},${v},${v - 16})`;
        g.fillRect(i * t + (j % 2) * t * 0.5 + 3, j * t + 3, t - 6, t - 6);
      }
      for (let i = 0; i < 14000; i++) { g.fillStyle = R() > 0.5 ? 'rgba(255,240,215,.14)' : 'rgba(40,28,18,.16)'; g.fillRect(R() * s, R() * s, 2, 2); }
    }, { repeat: true });
    const weave = canvasTex(128, 128, (g, s) => {
      g.fillStyle = '#b57c0c'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 8) for (let x = 0; x < s; x += 16) {
        g.fillStyle = '#efb41c'; g.fillRect(x + ((y / 8) % 2) * 8, y + 1, 9, 6);
        g.fillStyle = '#ffd04a'; g.fillRect(x + ((y / 8) % 2) * 8, y + 2, 9, 2);
      }
    }, { repeat: true });
    weave.repeat.set(5, 2);
    const jali = jaliMaterial();
    const M = {
      floor: std(0xffffff, { map: stoneTex, roughness: 0.55 }),
      brass: std(0xb88d3e, { metalness: 0.6, roughness: 0.32, emissive: 0x1c1204 }),
      dark: std(0x2a2521, { metalness: 0.5, roughness: 0.4 }),
      white: std(0xefe9dc, { roughness: 0.45 }),
      plaster: std(0xd9ccb4),
      timber: std(0x8a5c34, { roughness: 0.6, emissive: 0x1a0d04 }),
      warm: new THREE.MeshBasicMaterial({ color: 0xffdca6 }),
      glass: std(0xcfdde0, { metalness: 0.9, roughness: 0.04, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 3 }),
      weave: std(0xffffff, { map: weave, roughness: 0.65, side: THREE.DoubleSide, emissive: 0x2a1a00 }),
      pot: std(0x8d5a41, { roughness: 0.9 }),
      bark: std(0x5a4532, { roughness: 0.95 }),
      water: std(0x1d2b27, { metalness: 0.2, roughness: 0.05, envMapIntensity: 1.5 }),
    };
    const parts = new Map();
    const put = (key, g) => { if (!parts.has(key)) parts.set(key, []); parts.get(key).push(g.index ? g.toNonIndexed() : g); };
    const box = (key, x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); put(key, g); };
    const rod = (key, a, b, r) => {
      const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 8);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      put(key, g);
    };

    // ---------- floor, walls ----------
    const floorGeo = quad([-7.2, 0, 8], [9.2, 0, 8], [9.2, 0, DOOR - 0.1], [-7.2, 0, DOOR - 0.1]);
    const fuv = floorGeo.attributes.uv, fp = floorGeo.attributes.position;
    for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fp.getX(i) / 4.2, fp.getZ(i) / 4.2);
    const floor = new THREE.Mesh(floorGeo, M.floor);
    floor.receiveShadow = true;
    group.add(floor);

    // the long screen on the left, real shadows fall from it
    const wall = jaliPanel(jali, 0, 0.1 - DOOR, -3, 3);
    wall.rotation.y = Math.PI / 2;
    wall.position.set(-7, 3, 0);
    group.add(wall);
    for (let z = 0; z >= DOOR; z -= 4.8) box('brass', -7.12, -6.9, 0, 6.1, z - 0.07, z + 0.07);
    for (const y of [0.1, 3, 6]) box('brass', -7.1, -6.92, y - 0.07, y + 0.07, DOOR, 0);

    // entry and end walls: screen right and left of an opening, and above it
    const hw = JALI.w / 2, top = JALI.y + JALI.h / 2;
    for (const z of [0, DOOR]) {
      for (const [x0, x1, y0, y1] of [[-7, -hw, 0, 6], [hw, 9, 0, 6], [-hw, hw, top, 6]]) {
        const p = jaliPanel(jali, x0, x1, y0 - JALI.y, y1 - JALI.y);
        p.position.set(0, JALI.y, z);
        group.add(p);
      }
      for (const x of [-hw, hw]) box('brass', x - 0.09, x + 0.09, 0, 6.1, z - 0.12, z + 0.04);
      box('brass', -7, 9, 6, 6.14, z - 0.12, z + 0.04);
    }
    const door = jaliScreen(jali);
    door.group.position.set(0, JALI.y, 0);
    door.group.renderOrder = 2;
    const last = jaliScreen(jali);
    last.group.position.set(0, JALI.y, DOOR);
    last.glow.visible = false;
    group.add(door.group, last.group);

    // the glass front on the right with the warm room behind it
    box('timber', 11.9, 12, 0, 4.2, DOOR, 0);
    box('plaster', 9, 12, 4.2, 4.8, DOOR, 0);
    box('timber', 9, 12, -0.1, 0.02, DOOR, 0);
    for (let z = -1.5; z > DOOR; z -= 2.6) {
      box('dark', 8.93, 9.07, 0, 4.2, z - 0.04, z + 0.04);
      box('plaster', 11.7, 11.9, 0, 4.2, z - 1.5, z - 1.1);
      box('warm', 11.84, 11.89, 0.8, 3.6, z - 0.9, z - 0.55);
      box('warm', 10, 11.4, 4.17, 4.2, z - 0.06, z + 0.06);
      box('white', 10.2, 11.2, 0.7, 0.76, z - 2, z - 1);
    }
    for (const y of [0.04, 3.1, 4.2]) box('dark', 8.94, 9.06, y - 0.04, y + 0.04, DOOR, 0);
    const pane = new THREE.Mesh(quad([9, 0, 0], [9, 0, DOOR], [9, 4.2, DOOR], [9, 4.2, 0]), M.glass);
    group.add(pane);

    // ---------- the pictures and what carries each ----------
    const sun = { uSun: { value: V(-1, 0.6, 0) }, uJali: { value: jali.alphaMap }, uLight: { value: 1 } };
    const lit = (map) => {
      const m = trueColour(map, grade);
      Object.assign(m.uniforms, sun);
      m.vertexShader = m.vertexShader.replace('void main(){', 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz;');
      m.fragmentShader = m.fragmentShader.replace('void main(){', `uniform vec3 uSun; uniform sampler2D uJali; uniform float uLight; varying vec3 vW;
    void main(){`).replace('/(uExp*.95), 1.);', `/(uExp*.95), 1.);
      float t=(-7.-vW.x)/uSun.x; vec3 h=vW+uSun*t;
      float open=1.-texture2D(uJali, vec2(-h.z, h.y-3.)/${JALI.tile.toFixed(2)}+.5).g;
      gl_FragColor.rgb*=mix(vec3(1.), mix(vec3(.86,.85,.87), vec3(1.2,1.1,.92), open), uLight*step(h.y,6.));`);
      return m;
    };
    places.forEach((pl, k) => {
      const { w, h, at, yaw } = pl;
      const g = new THREE.Group();
      g.position.copy(at);
      g.rotation.y = yaw;
      const pic = new THREE.Mesh(picturePlane(w, h, PICTURES[k][1]), lit(sheets[k]));
      pic.position.z = 0.072;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.14), k % 2 ? M.dark : M.brass);
      slab.castShadow = true;
      g.add(slab, pic);
      group.add(g);
      g.updateMatrix();
      const P = (x, y, z) => V(x, y, z).applyMatrix4(g.matrix);
      const hx = w / 2, hy = h / 2;
      if (k === 0) { // a brass easel
        for (const s of [-1, 1]) rod('brass', P(s * hx * 0.45, hy + 0.35, -0.12), P(s * hx * 0.85, -at.y, -0.08), 0.045);
        rod('brass', P(0, hy + 0.3, -0.14), P(0, -at.y, -1.3), 0.045);
        rod('brass', P(-hx - 0.15, -hy - 0.11, 0.14), P(hx + 0.15, -hy - 0.11, 0.14), 0.05);
      } else if (k === 1) { // held between two leaves of screen
        for (const s of [-1, 1]) {
          const leaf = jaliPanel(jali, -0.5, 0.5, -at.y, 4.4 - at.y);
          leaf.position.set(s * (hx + 0.62), 0, -0.05);
          leaf.rotation.y = -s * 0.35;
          g.add(leaf);
          rod('brass', P(s * (hx + 0.07), 0, 0), P(s * (hx + 0.16), 0, 0), 0.05);
          rod('brass', P(s * (hx + 0.14), -at.y, 0), P(s * (hx + 0.14), 4.4 - at.y, 0), 0.04);
        }
      } else if (k === 2) { // behind a sheet of glass in steel shoes
        const gl = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.9, at.y + hy + 0.4), M.glass);
        gl.position.set(0, (hy + 0.4 - at.y) / 2, 0.55);
        g.add(gl);
        for (const s of [-1, 1]) { rod('dark', P(s * (hx + 0.45), -at.y, 0.55), P(s * (hx + 0.45), hy + 0.4, 0.55), 0.025); rod('dark', P(s * hx * 0.6, -hy, 0), P(s * hx * 0.6, -at.y, 0), 0.05); }
        rod('dark', P(-hx - 0.45, hy + 0.4, 0.55), P(hx + 0.45, hy + 0.4, 0.55), 0.025);
      } else if (k === 3) { // hanging on cables
        for (const s of [-1, 1]) rod('dark', P(s * hx * 0.85, hy, 0), P(s * hx * 0.85, 6.2 - at.y, 0), 0.012);
        rod('brass', P(-hx - 1.5, 6.2 - at.y, 0), P(hx + 1.5, 6.2 - at.y, 0), 0.06);
        for (const s of [-1, 1]) rod('brass', P(s * (hx + 1.5), 6.2 - at.y, 0), P(s * (hx + 1.5), -at.y, 0), 0.05);
      } else if (k === 4) { // leaning on a low wall by the chairs
        g.position.y += 0.0;
        g.rotation.order = 'YXZ'; g.rotation.x = -0.09;
        const c = P(0, 0, -0.42);
        const bench = new THREE.BoxGeometry(w + 0.6, at.y + 0.2, 0.4);
        bench.rotateY(yaw); bench.translate(c.x, (at.y + 0.2) / 2, c.z);
        put('plaster', bench);
      } else { // standing in the water
        const pool = new THREE.PlaneGeometry(w + 2.2, 3.4);
        pool.rotateX(-Math.PI / 2); pool.rotateY(yaw); pool.translate(at.x, 0.015, at.z + 0.4);
        const water = new THREE.Mesh(pool, M.water);
        group.add(water);
        life?.ripples(M.water, { amount: 0.4 });
        const c = Math.cos(yaw), s = Math.sin(yaw), corner = (x, z) => [at.x + x * c + z * s, at.z + 0.4 - x * s + z * c];
        const a = w / 2 + 1.1, ring = [corner(-a, -1.7), corner(a, -1.7), corner(a, 1.7), corner(-a, 1.7)];
        const mirror = kit.reflectFloor(ring, { roughness: 0.06, strength: 1, y: 0.022 });
        group.add(mirror);
        ring.forEach(([x, z], i) => { const [x2, z2] = ring[(i + 1) % 4]; rod('plaster', V(x, 0.05, z), V(x2, 0.05, z2), 0.07); });
      }
    });

    // ---------- chairs, tables ----------
    const chair = (() => {
      const g = [];
      const shell = new THREE.CylinderGeometry(0.42, 0.34, 0.42, 20, 3, true, Math.PI * 0.3, Math.PI * 1.4);
      shell.translate(0, 0.68, 0); g.push(shell);
      const rim = new THREE.TorusGeometry(0.42, 0.035, 6, 24, Math.PI * 1.4);
      rim.rotateX(Math.PI / 2); rim.rotateY(Math.PI * 0.2); rim.translate(0, 0.89, 0); g.push(rim);
      const seat = new THREE.CylinderGeometry(0.36, 0.34, 0.1, 20); seat.translate(0, 0.47, 0); g.push(seat);
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const l = new THREE.CylinderGeometry(0.028, 0.022, 0.46, 6); l.translate(x * 0.23, 0.23, z * 0.23); g.push(l); }
      return mergeGeometries(g.map((x) => x.toNonIndexed()));
    })();
    const chairs = [];
    const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = V(1, 1, 1);
    const sit = (x, z, face) => chairs.push(new THREE.Matrix4().compose(V(x, 0, z), q.setFromEuler(e.set(0, face, 0)), sc));
    const table = (x, z) => {
      box('white', x - 0.45, x + 0.45, 0.72, 0.78, z - 0.45, z + 0.45);
      for (const s of [-1, 1]) { box('dark', x + s * 0.3 - 0.025, x + s * 0.3 + 0.025, 0, 0.72, z - 0.3, z - 0.25); box('dark', x + s * 0.3 - 0.025, x + s * 0.3 + 0.025, 0, 0.72, z + 0.25, z + 0.3); }
    };
    const set = (x, z, n) => { table(x, z); for (let i = 0; i < n; i++) { const a = i * (Math.PI * 2 / n) + R() * 0.6; sit(x + Math.sin(a) * 0.95, z + Math.cos(a) * 0.95, a); } };
    for (const [x, z, n] of [[-0.6, -6, 3], [-3.9, -8.6, 2], [1.6, -14.2, 3], [-4.6, -18, 3], [-1.4, -23.5, 3], [3.6, -27, 2], [1.6, -33, 3], [-4.4, -35, 2], [-1.8, -42, 3], [5.6, -44, 3], [1.2, -52.5, 2], [-4.2, -52, 3], [6.8, -8, 2], [6.6, -19, 3], [-5, -27, 2]]) set(x, z, n);
    const seats = kit.instances(chair, M.weave, chairs);
    group.add(seats);

    // ---------- clipped trees in pots, climbing green ----------
    const spray = canvasTex(256, 256, (g) => {
      const rects = [[28, 22, 135, 135], [163, 63, 260, 172], [16, 160, 158, 310], [245, 310, 383, 455]];
      const k = leafTex.image.width / 512;
      for (let i = 0; i < 90; i++) {
        const [x0, y0, x1, y1] = rects[i % 4];
        const a = R() * 6.28, r = Math.sqrt(R()) * 104, s = 24 + R() * 18;
        g.save(); g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); g.rotate(R() * 6.28);
        g.drawImage(leafTex.image, x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k, -s / 2, -s / 2, s, s);
        g.restore();
      }
    });
    const green = std(0xd8e0a0, { map: spray, alphaTest: 0.4, emissive: 0x141c04, side: THREE.DoubleSide, roughness: 0.6 });
    const clump = (n, rx, ry, size) => {
      const list = [], v = V(0, 0, 0);
      for (let i = 0; i < n; i++) {
        do v.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < 0.25);
        const g = new THREE.PlaneGeometry(size, size);
        const nrm = v.clone().normalize();
        g.applyQuaternion(new THREE.Quaternion().setFromEuler(e.set((R() - 0.5) * 2, R() * 6.28, (R() - 0.5) * 2)));
        g.translate(v.x * rx, v.y * ry, v.z * rx);
        const a = g.attributes.normal;
        for (let j = 0; j < a.count; j++) a.setXYZ(j, nrm.x, nrm.y * 0.7 + 0.3, nrm.z);
        list.push(g);
      }
      return mergeGeometries(list);
    };
    const ball = clump(230, 0.46, 0.4, 0.2), strand = clump(90, 0.2, 0.85, 0.19);
    const balls = [], strands = [];
    const at3 = (list, x, y, z, s) => list.push(new THREE.Matrix4().compose(V(x, y, z), q.setFromEuler(e.set(0, R() * 6.28, 0)), V(s, s, s)));
    const topiary = (x, z, s = 1) => {
      const pot = new THREE.CylinderGeometry(0.34 * s, 0.24 * s, 0.6 * s, 16); pot.translate(x, 0.3 * s, z); put('pot', pot);
      rod('bark', V(x, 0.5 * s, z), V(x, 2.4 * s, z), 0.04 * s);
      for (const [y, r] of [[1.05, 1], [1.8, 0.85], [2.45, 0.62]]) at3(balls, x, y * s, z, r * s);
    };
    EYES.forEach((eye, k) => { // one close to the lens at every text, at the left edge
      const { fwd, right } = places[k];
      const p = eye.clone().addScaledVector(fwd, 3.4).addScaledVector(right, -2.75);
      topiary(p.x, p.z, k % 2 ? 1.05 : 0.95);
      const o = eye.clone().addScaledVector(fwd, 3.2).addScaledVector(right, k % 2 ? 2.2 : -1.6);
      for (let i = 0; i < 5; i++) {
        const x = o.x + (R() - 0.5) * 1.5, z = o.z + (R() - 0.5) * 0.8, y = 3.9 + R() * 0.5;
        at3(strands, x, y, z, 0.7 + R() * 0.3);
        rod('bark', V(x, y, z), V(x, 6, z), 0.008);
      }
      rod('brass', V(-7, 6, o.z), V(9, 6, o.z), 0.05);
    });
    for (let z = -5; z > DOOR; z -= 6.5) { topiary(-6, z - R() * 2, 0.9 + R() * 0.3); topiary(8, z - 3, 0.9 + R() * 0.3); }
    for (let z = -2.4; z > DOOR; z -= 4.8) for (let i = 0; i < 4; i++) at3(strands, -6.75, 5.2 - i * 0.8 - R() * 0.3, z + (R() - 0.5) * 0.9, 0.8 + R() * 0.4);
    for (const x of [-5.2, 4.4, 6.6]) for (const z of [DOOR + 1.2, -1.2]) topiary(x, z, 1.1);
    const leaves = [kit.instances(ball, green, balls), kit.instances(strand, green, strands)];
    group.add(...leaves);
    life?.sway(green, { amount: 0.035, stiffness: 0.6, scale: 1.4, base: 0 });

    for (const [key, list] of parts) {
      const m = new THREE.Mesh(mergeGeometries(list), M[key]);
      m.castShadow = key !== 'glass' && key !== 'warm';
      m.receiveShadow = true;
      group.add(m);
    }

    // ---------- the bridge and the street, far beyond the last screen ----------
    const view = trueColour(bridge, grade);
    view.uniforms.uSoft = { value: 3 };
    view.fragmentShader = view.fragmentShader.replace('texture2D(map,v)', 'texture2D(map,v,uSoft)').replace('void main(){', 'uniform float uSoft; void main(){');
    const beyond = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), view);
    beyond.position.set(0, JALI.y, BZ);
    group.add(beyond);

    const birds = kit.birds(9, { spread: 9, size: 0.45, seed: 5 });
    birds.position.set(0, 13, -40);
    group.add(birds);

    // dust turning in the light
    const dot = canvasTex(32, 32, (g) => {
      const r = g.createRadialGradient(16, 16, 0, 16, 16, 15);
      r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    });
    const motes = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) motes.set([-6 + R() * 12, 0.3 + R() * 4, -2 - R() * 55], i * 3);
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motes, 3));
    const dust = new THREE.Points(moteGeo, new THREE.PointsMaterial({ map: dot, color: 0xffd99a, size: 0.035, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
    group.add(dust);

    // ---------- camera ----------
    // one winding line: a stand before each picture, and a step aside to get round it
    const route = (narrow) => {
      const pos = [[0, 0, JALI.y, JALI.dist], [0.035, 0, JALI.y, 2.2]], to = [[0, 0, JALI.y, 0], [0.035, 0, 2, -3]];
      places.forEach((pl, k) => {
        const p = BEATS[k];
        let eye = EYES[k], aim = eye.clone().addScaledVector(pl.fwd, 6);
        aim.y = lerp(2, pl.at.y, 0.45);
        if (narrow) { // nearly the width of the phone, in its upper half
          const d = pl.w * 1.8;
          eye = pl.at.clone().addScaledVector(pl.fwd, -d);
          eye.y = Math.max(2.3, pl.at.y + 0.5);
          aim = pl.at.clone(); aim.y -= d * 0.24;
        }
        pos.push([p, eye.x, eye.y, eye.z]); to.push([p, aim.x, aim.y, aim.z]);
        const x = Math.max(-4.6, pl.at.x - pl.w / 2 - 1.0), z = pl.at.z - 0.2;
        const next = BEATS[k + 1] ?? 0.99;
        if (k < 5) { pos.push([(p + next) / 2, x, 2.05, z]); to.push([(p + next) / 2, lerp(x, EYES[k + 1].x, 0.7), 1.8, z - 7]); }
        else { pos.push([0.945, Math.min(-0.6, x), 2.05, z]); to.push([0.945, 0, 2, DOOR - 4]); }
      });
      const end = BZ + (BH / (2 * TAN)) * 0.95 * 1.02;
      pos.push([0.966, 0, JALI.y, DOOR - 0.6], [0.985, 0, JALI.y, end], [1, 0, JALI.y, end]);
      to.push([0.966, 0, JALI.y, BZ], [0.985, 0, JALI.y, BZ], [1, 0, JALI.y, BZ]);
      return [kit.path(pos), kit.path(to), end];
    };
    const wide = route(false), tall = route(true);
    const where = (p, out, [pos, to], aspect) => {
      pos(p, out.pos); to(p, out.look); out.fov = 50;
      const w = sm(p, 0.965, 0.985);
      if (w > 0) { // the bridge fills the frame as the next chapter expects it, whatever the screen
        const d = Math.min(BW / (2 * TAN * aspect), BH / (2 * TAN)) * 0.95 * 1.02;
        out.pos.lerp(V(0, JALI.y, BZ + d), w);
        out.look.lerp(V(0, JALI.y, BZ), w);
      }
    };
    const cam = (p, out) => where(p, out, wide, screenAspect());
    const camNarrow = (p, out) => {
      where(p, out, tall, screenAspect());
      out.fov = 50 + 18 * sm(p, 0.035, 0.09) * (1 - sm(p, 0.93, 0.965)); // a wider lens between the two screens
    };

    const P0 = look.presets;
    const sunlit = jaliState(P0, AZ);
    const framed = pictureState(P0);
    const moving = { ...sunlit };
    let time = 0;
    const lookAt = (p) => {
      const free = sm(p, 0.02, 0.1); // the light starts exactly as the hospital left it, then wanders
      moving.sunAz = AZ + Math.sin(time * 0.09) * 4 * free;
      moving.sunEl = sunlit.sunEl + Math.sin(time * 0.063) * 1.6 * free;
      if (p < 0.93) return look.mix(sunlit, moving, 1);
      if (p < 0.97) return look.mix(moving, framed, sm(p, 0.94, 0.97));
      return look.mix(framed, 'overcast', sm(p, 0.97, 1) * 0.3);
    };

    const update = (p, t) => {
      time = t;
      const state = lookAt(p);
      setGrade(grade, state);
      const az = (moving.sunAz * Math.PI) / 180, el = (moving.sunEl * Math.PI) / 180;
      sun.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
      sun.uLight.value = sm(p, 0.02, 0.08);
      door.glow.material.opacity = 1 - sm(p, 0, 0.03);
      door.glow.visible = p < 0.03;
      const a = sm(p, 0.012, 0.075), b = sm(p, 0.925, 0.968);
      for (const [s, i] of [[-1, 0], [1, 1]]) {
        door.leaves[i].position.x = s * a * (hw - 0.05);
        door.leaves[i].position.z = -a * 0.12;
        last.leaves[i].position.x = s * b * (hw - 0.05);
        last.leaves[i].position.z = -b * 0.12;
      }
      view.uniforms.uSoft.value = 2.5 * (1 - sm(p, 0.95, 0.985));
      beyond.visible = p > 0.6;
      beyond.scale.setScalar(1 + 0.35 * (1 - sm(p, 0.965, 0.988))); // no edge of it shows on the way through
      birds.visible = p < 0.95;
      dust.position.set(Math.sin(t * 0.09) * 0.4, Math.sin(t * 0.13) * 0.2, 0);
      dust.visible = p > 0.03 && p < 0.95;
    };

    return { group, cam, camNarrow, look: lookAt, update, exit: { pos: [0, BZ], heading: 0 } };
  },
};
