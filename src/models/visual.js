// The print room under the table: six renders pegged to a drying line, blank sheets
// receding behind, a Leonardo screw press and rolling press in the gloom.
import PRINTS from '../generated/prints.js';

const W = 3.5;              // photograph width
const H = W * 9 / 16;
const PAD = 0.09;           // white border
const GAP = 4.1;            // spacing along the line
const Y = 4.3;              // height of the line
const X = (k) => (k - 2.5) * GAP;
const Z = (k) => (k % 2 ? -0.35 : 0.25);

export default function build(kit) {
  const { THREE, smooth, clamp, lerp, rand } = kit;
  const group = new THREE.Group();
  const rng = rand(23);

  // ---- the line, posts and pegs ----
  const rope = kit.part('line', { width: 1.1, shadow: false });
  const sag = (x, z0 = 0) => {
    const t = (x + 11.7) / 23.4;
    return [x, Y + 0.09 - Math.sin(t * Math.PI) * 0.1, z0];
  };
  const pts = [sag(-11.85)];
  for (let k = 0; k < 6; k++) {
    for (const dx of [-W / 2, 0, W / 2]) pts.push([X(k) + dx, Y + 0.07 - (dx ? 0 : 0.05), Z(k)]);
  }
  pts.push(sag(11.85));
  for (let i = 1; i < pts.length; i++) rope.beam(pts[i - 1], pts[i], 0.035, 0.035, { tone: 3 });
  for (const x of [-11.85, 11.85]) {
    rope.box(0.24, Y + 0.5, 0.24, x, 0, 0, { tone: 5 });
    rope.box(0.9, 0.16, 0.9, x, 0, 0, { tone: 5 });
    rope.beam([x, 1.2, 0], [x - Math.sign(x) * 0.0, 0.16, -1.1], 0.12, 0.12, { tone: 5 });
  }
  rope.build();
  group.add(rope.group);

  // ---- the six prints ----
  const paperMat = () => new THREE.MeshBasicMaterial({ color: 0xf1e8d2, side: THREE.DoubleSide, transparent: true, toneMapped: false });
  const loader = typeof Image !== 'undefined';
  const sheets = PRINTS.map((print, k) => {
    const pivot = new THREE.Group();
    pivot.position.set(X(k), Y, Z(k));
    group.add(pivot);
    // sheets hang with a slight belly toward the viewer
    const curve = (geo) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / (W / 2 + PAD);
        const v = clamp(-p.getY(i) / (H + PAD * 2), 0, 1);
        p.setZ(i, p.getZ(i) + (1 - u * u) * v * 0.07);
      }
      return geo;
    };
    const card = new THREE.PlaneGeometry(W + PAD * 2, H + PAD * 2, 10, 6);
    card.translate(0, -(H / 2 + PAD), 0);
    const face = new THREE.PlaneGeometry(W, H, 10, 6);
    face.translate(0, -(H / 2 + PAD), 0.012);
    const back = new THREE.Mesh(curve(card), paperMat());
    let tex = null;
    if (loader) {
      const img = new Image();
      tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      img.onload = () => {
        tex.needsUpdate = true;
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('plan:layout'));
      };
      img.src = print.src;
    }
    const photo = new THREE.Mesh(curve(face), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
    back.renderOrder = 4;
    photo.renderOrder = 5;
    pivot.add(back, photo);
    return { pivot, back, photo, phase: rng() * 6.28 };
  });

  // wooden pegs over the white border, two to a sheet
  const pegs = kit.part('pegs', { width: 1, shadow: false });
  for (let k = 0; k < 6; k++) {
    for (const s of [-1, 1]) {
      const x = X(k) + s * (W / 2 - 0.22), z = Z(k) + 0.06;
      pegs.box(0.07, 0.34, 0.1, x - 0.042, Y - 0.1, z, { tone: 5, rz: -0.03 });
      pegs.box(0.07, 0.34, 0.1, x + 0.042, Y - 0.1, z, { tone: 5, rz: 0.03 });
      pegs.box(0.19, 0.05, 0.13, x, Y + 0.02, z, { tone: 2 });
    }
  }
  pegs.build();
  group.add(pegs.group);

  // ---- further lines with blank sheets, fading into the dark ----
  const rows = [{ z: -4.2, y: 5.1, ghost: 0.45 }, { z: -8.6, y: 5.9, ghost: 0.72 }];
  const blanks = rows.map((row, j) => {
    const part = kit.part('blank' + j, { width: 0.8, shadow: false });
    part.beam([-11.9, row.y, row.z], [11.9, row.y, row.z], 0.03, 0.03, { tone: 2 });
    for (let x = -11 + j * 0.8; x < 10.5; x += 2.5 + rng() * 0.8) {
      const w = 1.2 + rng() * 0.9, h = 0.9 + rng() * 1.3, tilt = (rng() - 0.5) * 0.06;
      part.box(w, h, 0.03, x + 0.4, row.y - h - 0.03, row.z + 0.02, { tone: rng() > 0.6 ? 1 : 0, rz: tilt });
      // faint pencilled elevation on each
      const bx = x + 0.4, by = row.y - h * 0.72, bz = row.z + 0.05, a = w * 0.3, b = h * 0.3;
      part.line([[bx - a, by, bz], [bx - a, by + b, bz], [bx, by + b * 1.6, bz], [bx + a, by + b, bz], [bx + a, by, bz]], { closed: true });
      for (const s of [-1, 1]) part.box(0.1, 0.2, 0.08, x + 0.4 + s * w * 0.35, row.y - 0.1, row.z + 0.05, { tone: 5 });
    }
    for (const x of [-11.9, 11.9]) part.box(0.16, row.y + 0.2, 0.16, x, 0, row.z, { tone: 2 });
    part.build();
    group.add(part.group);
    return { part, ghost: row.ghost };
  });

  // ---- presses on the floor ----
  const press = kit.part('press', { width: 1, shadow: true });
  const rolling = (cx, cz) => {
    for (const s of [-1, 1]) {
      press.box(0.22, 1.9, 0.9, cx + s * 1.25, 0, cz, { tone: 5 });
      press.box(0.5, 0.16, 1.5, cx + s * 1.25, 0, cz, { tone: 5 });
    }
    for (const [y, r] of [[0.75, 0.34], [1.5, 0.4]]) {
      press.cyl(r, r, 2.28, 18, cx + 1.14, y, cz, { tone: 1, rz: Math.PI / 2 });
    }
    press.box(3.6, 0.1, 1.1, cx, 1.06, cz, { tone: 0 });
    press.box(2.8, 0.14, 0.2, cx, 1.95, cz, { tone: 5 });
    const hx = cx + 1.55;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 4 + 0.3, c = Math.cos(a) * 0.75, s = Math.sin(a) * 0.75;
      press.beam([hx, 1.5 - s, cz - c], [hx, 1.5 + s, cz + c], 0.08, 0.08, { tone: 5 });
    }
  };
  const screw = (cx, cz) => {
    for (const s of [-1, 1]) press.box(0.28, 3.1, 0.4, cx + s * 1.0, 0, cz, { tone: 5 });
    press.box(2.5, 0.4, 0.6, cx, 3.0, cz, { tone: 5 });
    press.box(2.5, 0.3, 1.2, cx, 0.8, cz, { tone: 5 });
    press.box(1.7, 0.22, 1.0, cx, 1.5, cz, { tone: 1 });
    press.cyl(0.14, 0.14, 1.35, 10, cx, 1.7, cz, { tone: 2 });
    for (let i = 0; i < 12; i++) press.circle(0.19, cx, 1.95 + i * 0.085, cz);
    press.beam([cx - 1.2, 2.0, cz + 0.6], [cx + 1.2, 2.0, cz - 0.6], 0.09, 0.09, { tone: 5 });
  };
  rolling(-6.2, -2.4);
  screw(2.0, -2.6);
  rolling(8.2, -2.4);
  // floor boards
  for (let z = -10; z <= 4; z += 2) press.line([[-12, 0.01, z], [12, 0.01, z]]);
  press.build();
  group.add(press.group);

  // ---- cameras: one stop square-on to each sheet ----
  const cy = Y - PAD - H / 2;
  const cams = PRINTS.map((_, k) => ({
    p: k / 5,
    pos: [X(k) + 0.22, cy + 0.12, Z(k) + 7.6],
    look: [X(k), cy - 0.08, Z(k)],
    fov: 30,
  }));

  return {
    group,
    cams,
    labels: [],
    update({ p = 0, enter = 1, time = 0, reduced = false }) {
      const at = clamp(p, 0, 1) * 5;
      sheets.forEach((s, k) => {
        const away = smooth(0.12, 0.9, Math.abs(at - k));
        // only the sheet being looked at is lit; its neighbours sit in the dark
        const light = lerp(1, 0.2, away);
        const arrive = smooth(0.35 + k * 0.03, 0.8 + k * 0.03, enter);
        s.photo.material.color.setScalar(light);
        s.photo.material.opacity = arrive;
        s.back.material.color.setHex(0xf1e8d2).multiplyScalar(light);
        s.back.material.opacity = smooth(0.2 + k * 0.03, 0.6 + k * 0.03, enter);
        const still = reduced ? 0 : 1;
        const drop = (1 - arrive) * 0.5;
        s.pivot.rotation.x = -drop + still * Math.sin(time * 0.9 + s.phase) * 0.02;
        s.pivot.rotation.z = still * Math.sin(time * 0.55 + s.phase * 2) * 0.004;
      });
      rope.draw = smooth(0, 0.4, enter);
      rope.fill = smooth(0.3, 0.7, enter);
      pegs.draw = smooth(0.3, 0.7, enter);
      pegs.fill = smooth(0.5, 0.9, enter);
      press.draw = smooth(0.1, 0.8, enter);
      press.fill = smooth(0.5, 1, enter);
      press.ghost = 0.25;
      blanks.forEach(({ part, ghost }) => {
        part.draw = smooth(0, 0.7, enter);
        part.fill = smooth(0.4, 1, enter);
        part.ghost = ghost;
      });
    },
  };
}
