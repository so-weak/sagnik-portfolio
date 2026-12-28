// Visualisation: the courtyard behind the brass jali (render m27), and six renders standing in it as
// objects. The walk comes in through the screen the hospital ends on, winds past the pictures, and
// leaves through a last screen to the bridge that the next chapter brings to life.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTex, quad, STILL, TAN, screenAspect, gradeUniforms, setGrade, trueColour, picturePlane, pictureState, JALI, jaliMaterial, jaliPanel, jaliScreen, jaliState, courtEnv } from './hiraeth/lib.js';

const sm = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;
const AZ = -72; // the low sun comes through the screens on the left
const DOOR = -58; // the last screen
const GX = 6.7; // the glass front on the right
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
      g.fillStyle = '#4a3422'; g.fillRect(0, 0, s, s);
      const rows = 10, t = s / rows;
      for (let j = 0; j < rows; j++) for (let x = -R() * t; x < s;) {
        const w = t * (0.8 + R() * 1.1), v = 134 + R() * 50;
        g.fillStyle = `rgb(${v + 9},${v},${v - 13})`;
        g.fillRect(x + 2.5, j * t + 2.5, w - 5, t - 5);
        if (x < 0) g.fillRect(x + s + 2.5, j * t + 2.5, w - 5, t - 5);
        x += w;
      }
      for (let i = 0; i < 260; i++) { // stains and grit, heaviest along the joints
        const x = R() * s, y = Math.round(R() * rows) * t + (R() - 0.5) * 16, r = 4 + R() * 22;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(62,42,24,.4)'); gr.addColorStop(1, 'rgba(62,42,24,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 26000; i++) { g.fillStyle = R() > 0.55 ? 'rgba(255,232,196,.16)' : 'rgba(40,24,12,.2)'; g.fillRect(R() * s, R() * s, 2, 2); }
    }, { repeat: true });
    const weave = canvasTex(128, 128, (g, s) => {
      g.fillStyle = '#6f5426'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 8) for (let x = 0; x < s; x += 16) {
        g.fillStyle = '#a57f35'; g.fillRect(x + ((y / 8) % 2) * 8, y + 1, 10, 6);
        g.fillStyle = '#bc9648'; g.fillRect(x + ((y / 8) % 2) * 8, y + 3, 10, 2);
      }
    }, { repeat: true });
    weave.repeat.set(5, 2);
    const jali = jaliMaterial(renderer);
    const env = courtEnv(renderer);
    const M = {
      floor: std(0xffffff, { map: stoneTex, roughness: 0.62 }),
      cushion: std(0x9a4a2c, { roughness: 0.95 }),
      grass: std(0x9a8a48, { roughness: 0.8, side: THREE.DoubleSide, emissive: 0x161002 }),
      soil: std(0x2e2016),
      brass: std(0x9c7c48, { metalness: 0.95, roughness: 0.3, envMap: env, envMapIntensity: 1.25 }),
      dark: std(0x2a2521, { metalness: 0.5, roughness: 0.4 }),
      white: std(0xefe9dc, { roughness: 0.45 }),
      plaster: std(0xb89c78),
      timber: std(0x8a5c34, { roughness: 0.6, emissive: 0x1a0d04 }),
      warm: new THREE.MeshBasicMaterial({ color: 0xffd08a }),
      room: std(0x8a5a30, { roughness: 0.7, emissive: 0x4a2a0c }),
      glass: std(0xb9bcb8, { metalness: 1, roughness: 0.03, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, envMap: env, envMapIntensity: 2.2 }),
      weave: std(0xc9bda6, { map: weave, roughness: 0.82, side: THREE.DoubleSide }),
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
    const floorGeo = quad([-7.2, 0, 8], [GX, 0, 8], [GX, 0, DOOR - 0.1], [-7.2, 0, DOOR - 0.1]);
    const fuv = floorGeo.attributes.uv, fp = floorGeo.attributes.position;
    for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fp.getX(i) / 3, fp.getZ(i) / 3);
    const floor = new THREE.Mesh(floorGeo, M.floor);
    floor.receiveShadow = true;
    group.add(floor);

    // the long screen on the left, real shadows fall from it
    for (let z = 0; z > DOOR; z -= 9.6) { // in lengths, so what is out of view is not drawn
      const wall = jaliPanel(jali, z === 0 ? 0 : -z, Math.min(-z + 9.6, -DOOR), -3, 3);
      wall.rotation.y = Math.PI / 2;
      wall.position.set(-7, 3, 0);
      group.add(wall);
    }
    for (let z = 0; z >= DOOR; z -= 4.8) box('brass', -7.12, -6.9, 0, 6.1, z - 0.07, z + 0.07);
    for (const y of [0.1, 3, 6]) box('brass', -7.1, -6.92, y - 0.07, y + 0.07, DOOR, 0);

    // entry and end walls: screen right and left of an opening, and above it
    const hw = JALI.w / 2, top = JALI.y + JALI.h / 2;
    for (const z of [0, DOOR]) {
      for (const [x0, x1, y0, y1] of [[-7, -hw, 0, 6], [hw, GX, 0, 6], [-hw, hw, top, 6]]) {
        const p = jaliPanel(jali, x0, x1, y0 - JALI.y, y1 - JALI.y);
        p.position.set(0, JALI.y, z);
        p.children[0].castShadow = false;
        group.add(p);
      }
      for (const x of [-hw, hw]) box('brass', x - 0.09, x + 0.09, 0, 6.1, z - 0.12, z + 0.04);
      box('brass', -7, GX, 6, 6.14, z - 0.12, z + 0.04);
    }
    const door = jaliScreen(jali);
    door.group.position.set(0, JALI.y, 0);
    door.group.renderOrder = 2;
    const last = jaliScreen(jali);
    last.group.position.set(0, JALI.y, DOOR);
    last.glow.visible = false;
    group.add(door.group, last.group);

    // the glass front on the right, and the lit rooms behind it
    box('timber', GX + 3.4, GX + 3.5, 0, 4.2, DOOR, 0);
    box('dark', GX, GX + 3.5, 4.2, 4.55, DOOR, 0);
    box('timber', GX, GX + 3.5, -0.1, 0.03, DOOR, 0);
    for (let z = -1.5; z > DOOR; z -= 2.6) {
      box('dark', GX - 0.07, GX + 0.07, 0, 4.2, z - 0.04, z + 0.04);
      box('room', GX + 3.25, GX + 3.4, 0, 4.2, z - 1.7, z - 0.2);
      box('warm', GX + 3.2, GX + 3.24, 0.9, 3.4, z - 1.05, z - 0.85);
      for (let k = 0; k < 7; k++) box('timber', GX + 3.1, GX + 3.3, 0, 4.2, z - 2.55 + k * 0.11, z - 2.5 + k * 0.11);
      box('warm', GX + 1, GX + 2.4, 4.14, 4.19, z - 1.35, z - 1.25);
      box('white', GX + 1.2, GX + 2.2, 0.72, 0.77, z - 2, z - 1.1);
      box('dark', GX + 1.66, GX + 1.74, 0, 0.72, z - 1.59, z - 1.51);
    }
    for (const y of [0.04, 3.1, 4.2]) box('dark', GX - 0.06, GX + 0.06, y - 0.04, y + 0.04, DOOR, 0);
    for (const y of [3.35, 3.55, 3.75, 3.95]) box('timber', GX - 0.55, GX - 0.45, y - 0.02, y + 0.05, DOOR, 0);
    group.add(new THREE.Mesh(quad([GX, 0, 0], [GX, 0, DOOR], [GX, 4.2, DOOR], [GX, 4.2, 0]), M.glass));
    // timber slats overhead on their beams: stripes among the pattern
    for (const z0 of [-7, -22, -37, -51]) {
      for (let k = 0; k < 9; k++) box('timber', -7, -1.2, 5.3, 5.42, z0 - k * 0.55 - 0.09, z0 - k * 0.55 + 0.09);
      for (const x of [-6.9, -1.3]) box('dark', x - 0.06, x + 0.06, 5.14, 5.3, z0 - 4.6, z0 + 0.3);
      for (const z of [z0, z0 - 4.4]) box('dark', -6.9, -1.3, 5.14, 5.28, z - 0.05, z + 0.05);
    }

    // ---------- the pictures and what carries each ----------
    let mirror = null; // drawn only when the water is near: it costs a second pass
    const sun = { uSun: { value: V(-1, 0.6, 0) }, uJali: { value: jali.userData.mask }, uLight: { value: 1 } };
    const lit = (map) => {
      const m = trueColour(map, grade);
      Object.assign(m.uniforms, sun);
      m.vertexShader = m.vertexShader.replace('void main(){', 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz;');
      m.fragmentShader = m.fragmentShader.replace('void main(){', `uniform vec3 uSun; uniform sampler2D uJali; uniform float uLight; varying vec3 vW;
    void main(){`).replace('/(uExp*.95), 1.);', `/(uExp*.95), 1.);
      float t=(-7.-vW.x)/uSun.x; vec3 h=vW+uSun*t;
      float open=1.-texture2D(uJali, vec2(-h.z, h.y-3.)/${JALI.tile.toFixed(2)}+.5).g;
      gl_FragColor.rgb*=mix(vec3(1.), mix(vec3(.7,.68,.76), vec3(1.14,1.02,.82), open), uLight*step(h.y,6.));`);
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
        const gl = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.9, at.y + hy + 0.4), std(0xdfe8ea, { metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.07, depthWrite: false, envMap: env, envMapIntensity: 0.5 }));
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
        const damp = canvasTex(256, 256, (g, s) => {
          g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
          for (let i = 0; i < 90; i++) {
            const a = R() * 6.28, r = 40 + R() * 62, x = s / 2 + Math.cos(a) * r, y = s / 2 + Math.sin(a) * r, d = 6 + R() * 24;
            const gr = g.createRadialGradient(x, y, 0, x, y, d);
            gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = gr; g.fillRect(x - d, y - d, d * 2, d * 2);
          }
        }, { srgb: false });
        const wet = new THREE.PlaneGeometry(w + 5, 6.4);
        wet.rotateX(-Math.PI / 2); wet.rotateY(yaw); wet.translate(at.x, 0.008, at.z + 0.4);
        const patches = new THREE.Mesh(wet, std(0x1c1006, { roughness: 0.08, metalness: 0.3, alphaMap: damp, transparent: true, opacity: 0.85, depthWrite: false, envMap: env }));
        patches.receiveShadow = true;
        group.add(patches);
        const water = new THREE.Mesh(pool, M.water);
        group.add(water);
        life?.ripples(M.water, { amount: 0.4 });
        const c = Math.cos(yaw), s = Math.sin(yaw), corner = (x, z) => [at.x + x * c + z * s, at.z + 0.4 - x * s + z * c];
        const a = w / 2 + 1.1, ring = [corner(-a, -1.7), corner(a, -1.7), corner(a, 1.7), corner(-a, 1.7)];
        mirror = kit.reflectFloor(ring, { roughness: 0.06, strength: 1, y: 0.022 });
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
      rim.rotateX(Math.PI / 2); rim.rotateY(Math.PI * 1.2); rim.translate(0, 0.89, 0); g.push(rim);
      const seat = new THREE.CylinderGeometry(0.36, 0.34, 0.1, 20); seat.translate(0, 0.47, 0); g.push(seat);
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const l = new THREE.CylinderGeometry(0.028, 0.022, 0.46, 6); l.translate(x * 0.23, 0.23, z * 0.23); g.push(l); }
      return mergeGeometries(g.map((x) => x.toNonIndexed()));
    })();
    const chairs = [];
    const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = V(1, 1, 1);
    const sit = (x, z, face) => {
      chairs.push(new THREE.Matrix4().compose(V(x, 0, z), q.setFromEuler(e.set(0, face, 0)), sc));
      const c = new THREE.SphereGeometry(0.31, 14, 8).scale(1, 0.24, 1); c.translate(x, 0.55, z); put('cushion', c);
      const b = new THREE.SphereGeometry(0.2, 12, 8).scale(1.2, 0.85, 0.4); b.rotateY(face); b.translate(x - Math.sin(face) * 0.26, 0.74, z - Math.cos(face) * 0.26); put('cushion', b);
    };
    const table = (x, z) => {
      box('white', x - 0.45, x + 0.45, 0.72, 0.78, z - 0.45, z + 0.45);
      for (const s of [-1, 1]) { box('dark', x + s * 0.3 - 0.025, x + s * 0.3 + 0.025, 0, 0.72, z - 0.3, z - 0.25); box('dark', x + s * 0.3 - 0.025, x + s * 0.3 + 0.025, 0, 0.72, z + 0.25, z + 0.3); }
    };
    const set = (x, z, n) => { table(x, z); for (let i = 0; i < n; i++) { const a = i * (Math.PI * 2 / n) + R() * 0.6; sit(x + Math.sin(a) * 0.95, z + Math.cos(a) * 0.95, a); } };
    for (const [x, z, n] of [[-0.9, -6.4, 3], [-4.4, -16.5, 3], [-1.5, -24, 2], [2.4, -33, 3], [-4.2, -43, 3], [5.2, -48, 2], [5.3, -12, 2]]) set(x, z, n);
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
    const green = std(0xd8e0a0, { map: spray, alphaTest: 0.4, emissive: 0x2c3a0c, side: THREE.DoubleSide, roughness: 0.6 });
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
    // loose-crowned trees: a leaning trunk, limbs, open clusters of leaves
    const tree = (x, z, h) => {
      const pot = new THREE.CylinderGeometry(0.55, 0.42, 0.55, 18); pot.translate(x, 0.27, z); put('plaster', pot);
      const soil = new THREE.CircleGeometry(0.52, 18); soil.rotateX(-Math.PI / 2); soil.translate(x, 0.56, z); put('soil', soil);
      const fork = V(x + (R() - 0.5) * 0.4, h * 0.6, z + (R() - 0.5) * 0.4);
      rod('bark', V(x, 0.5, z), fork, 0.07);
      for (let i = 0; i < 7; i++) {
        const tip = V(fork.x + (R() - 0.5) * 2.2, h * (0.72 + R() * 0.4), fork.z + (R() - 0.5) * 2.2);
        rod('bark', fork, tip, 0.022);
        at3(balls, tip.x, tip.y, tip.z, 0.55 + R() * 0.45);
        at3(balls, (tip.x + fork.x) / 2 + (R() - 0.5), tip.y + 0.25, (tip.z + fork.z) / 2 + (R() - 0.5), 0.4 + R() * 0.3);
      }
    };
    // tall grasses: arching blades that catch the light
    const clumpGeo = (() => {
      const list = [];
      for (let i = 0; i < 32; i++) {
        const g = new THREE.PlaneGeometry(0.026, 1, 1, 3);
        const lean = 0.15 + R() * 0.55, h = 0.65 + R() * 0.6, a = R() * 6.28;
        const p = g.attributes.position;
        for (let j = 0; j < p.count; j++) {
          const t = p.getY(j) + 0.5;
          p.setXYZ(j, p.getX(j) * (1 - t * 0.85), h * (t - t * t * lean * 0.45), lean * t * t * h + (R() * 0.002));
        }
        g.rotateY(a); g.translate((R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.3);
        g.computeVertexNormals();
        list.push(g);
      }
      return mergeGeometries(list);
    })();
    const grasses = [];
    const grass = (x, z, n = 3) => { for (let i = 0; i < n; i++) at3(grasses, x + (R() - 0.5) * 0.8, 0, z + (R() - 0.5) * 0.8, 0.8 + R() * 0.55); };
    for (let z = -3; z > DOOR; z -= 3.1) { grass(-6.4, z + R(), 3); if (R() > 0.35) grass(GX - 0.75, z - R() * 2, 3); }
    for (const [x, z, h] of [[-5.3, -10.5, 4], [5.4, -21, 3.8], [-5.2, -31, 4.2], [5.5, -40, 3.6], [-5.4, -51, 4]]) { tree(x, z, h); grass(x + 0.9, z + 0.5, 4); }
    EYES.forEach((eye, k) => { // planting close to the lens at every text, at the left edge
      const { fwd, right } = places[k];
      const p = eye.clone().addScaledVector(fwd, 3.4).addScaledVector(right, -2.75);
      if (k % 3 === 0) topiary(p.x, p.z, 1); else if (k % 3 === 1) tree(p.x - 0.3, p.z, 3.4); else { const t = new THREE.CylinderGeometry(0.42, 0.34, 0.5, 14); t.translate(p.x, 0.25, p.z); put('pot', t); }
      grass(p.x + 0.35, p.z + 0.4, 4);
      const o = eye.clone().addScaledVector(fwd, 3.2).addScaledVector(right, k % 2 ? 2.2 : -1.6);
      for (let i = 0; i < 5; i++) {
        const x = o.x + (R() - 0.5) * 1.5, z = o.z + (R() - 0.5) * 0.8, y = 3.9 + R() * 0.5;
        at3(strands, x, y, z, 0.7 + R() * 0.3);
        rod('bark', V(x, y, z), V(x, 6, z), 0.008);
      }
      rod('brass', V(-7, 6, o.z), V(9, 6, o.z), 0.05);
    });
    for (let z = -2.4; z > DOOR; z -= 2.4) { // climbers taking hold of the screen
      if (R() < 0.45) continue;
      const tall = 2 + (R() * 4) | 0;
      for (let i = 0; i < tall * 2; i++) at3(strands, -6.82, 0.5 + i * 0.55 + R() * 0.3, z + (R() - 0.5) * 1.4, 0.55 + R() * 0.45);
    }
    for (const x of [-5.6, -4.4, 4.3, 5.6]) for (const z of [DOOR + 0.5, -0.6]) for (let i = 0; i < 6; i++) at3(strands, x + (R() - 0.5), 0.5 + i * 0.6, z, 0.5 + R() * 0.5);
    const leaves = [kit.instances(ball, green, balls), kit.instances(strand, green, strands)];
    group.add(...leaves);
    const blades = kit.instances(clumpGeo, M.grass, grasses);
    blades.castShadow = false;
    group.add(blades);
    life?.sway(M.grass, { amount: 0.09, stiffness: 0.4, scale: 1.2, base: 0 });
    life?.sway(green, { amount: 0.035, stiffness: 0.6, scale: 1.4, base: 0 });

    for (const [key, list] of parts) {
      const m = new THREE.Mesh(mergeGeometries(list), M[key]);
      m.castShadow = key !== 'glass' && key !== 'warm' && key !== 'room' && key !== 'soil';
      m.receiveShadow = true;
      group.add(m);
    }

    // ---------- the bridge and the street, far beyond the last screen ----------
    const view = trueColour(bridge, grade);
    view.uniforms.uSoft = { value: 3 };
    view.uniforms.uDoor = { value: 1 };
    view.vertexShader = view.vertexShader.replace('void main(){', 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz;');
    view.fragmentShader = view.fragmentShader.replace('texture2D(map,v)', 'texture2D(map,v,uSoft)').replace('void main(){', `uniform float uSoft, uDoor; varying vec3 vW; void main(){
      if (uDoor > .5 && cameraPosition.z > ${DOOR}.) { // seen only through the doorway, never over the wall
        vec3 h = mix(cameraPosition, vW, (cameraPosition.z - (${DOOR}.)) / (cameraPosition.z - vW.z));
        if (abs(h.x) > ${(JALI.w / 2).toFixed(2)} || h.y > ${(JALI.y + JALI.h / 2).toFixed(2)}) discard;
      }`);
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
        // on a wide screen the hanging picture is seen from further left, so its title has bare court behind it
        if (!narrow && k === 3) for (const v of [eye = eye.clone(), aim]) v.addScaledVector(pl.right, -0.75);
        pos.push([p, eye.x, eye.y, eye.z]); to.push([p, aim.x, aim.y, aim.z]);
        if (!narrow && k === 3) { // and the walk lingers while the title is up
          const stay = eye.clone().addScaledVector(pl.fwd, 0.3), on = aim.clone().addScaledVector(pl.fwd, 0.3);
          pos.push([p + 0.045, stay.x, stay.y, stay.z]); to.push([p + 0.045, on.x, on.y, on.z]);
        }
        // past the screens that hold the second picture, not through one: they would fill the text's side
        const aside = !narrow && k === 1 ? 2.3 : 1.0;
        const x = Math.max(-4.6, pl.at.x - pl.w / 2 - aside), z = pl.at.z - 0.2;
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
    // phone: something close to the lens below each picture
    const near = new THREE.Group();
    const [narrowPos] = route(true);
    places.forEach((pl, k) => {
      const eye = narrowPos(BEATS[k], V(0, 0, 0));
      const spot = (ahead, side) => eye.clone().addScaledVector(pl.fwd, ahead).addScaledVector(pl.right, side);
      const c = spot(2.5, 0.42), g = spot(2.3, -0.62), face = Math.atan2(pl.fwd.x, pl.fwd.z) + 0.5; // its back to us
      const seat = new THREE.Mesh(chair, M.weave);
      seat.position.set(c.x, 0, c.z); seat.rotation.y = face; seat.scale.setScalar(1.15);
      const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 10).scale(1, 0.28, 1), M.cushion);
      cushion.position.set(c.x, 0.64, c.z);
      near.add(seat, cushion);
      for (const [dx, dz, s] of [[0, 0, 1.25], [0.25, 0.3, 1], [-0.2, -0.35, 0.9]]) {
        const t = new THREE.Mesh(clumpGeo, M.grass);
        t.position.set(g.x + dx, 0, g.z + dz); t.scale.setScalar(s); t.rotation.y = k + s * 4;
        near.add(t);
      }
    });
    near.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.add(near);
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

    const sunCam = look.sun.shadow.camera;
    const update = (p, t) => {
      time = t;
      const reach = p > 0.02 && p < 0.95 ? 19 : 28; // crisper patterns in the court
      if (sunCam.right !== reach) {
        sunCam.left = sunCam.bottom = -reach; sunCam.right = sunCam.top = reach;
        sunCam.updateProjectionMatrix();
      }
      look.sun.shadow.radius = p > 0.02 && p < 0.95 ? 1.5 : 4;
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
      beyond.visible = p > 0.926;
      mirror.visible = p > 0.6 && p < 0.93;
      near.visible = screenAspect() < 0.85 && p > 0.05 && p < 0.93;
      beyond.scale.setScalar(1 + 0.35 * (1 - sm(p, 0.965, 0.988))); // no edge of it shows on the way through
      birds.visible = p < 0.95;
      dust.position.set(Math.sin(t * 0.09) * 0.4, Math.sin(t * 0.13) * 0.2, 0);
      dust.visible = p > 0.03 && p < 0.95;
    };

    return { group, cam, camNarrow, look: lookAt, update, exit: { pos: [0, BZ], heading: 0 } };
  },
};
