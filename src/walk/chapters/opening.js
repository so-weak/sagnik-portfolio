// Opening chapter: the porch of St Paul's, the nave that turns bay by bay into the Bahaus hall,
// the gateway and campus of sheets m16 to m18, ending behind one black steel pier.
import * as THREE from 'three';
import { buildNave, ground, FLOOR } from './opening/nave.js';
import { buildCampus, PIER } from './opening/campus.js';
import { loadPlants, plantMaker } from './opening/plants.js';
import { lerp, smooth, clamp01 } from './opening/geo.js';
import { START, STAGGER, DUR } from './opening/tex.js';

// The walk is authored around the porch; the chapter's origin is where the visitor first stands.
const OX = 3.4, OZ = 18;
const E = 1.65, F = FLOOR + E;
// [p, x, y, z, yaw (right positive), pitch]; beats: hero .06, list .29, title .566, story .752, sheets .913
const KEYS = [
  [0.00, 3.4, E, 18.0, -0.40, 0.14],
  [0.09, 2.3, E, 14.2, -0.30, 0.16],
  [0.16, 0.7, E, 9.0, -0.09, 0.15],
  [0.205, 0.14, 1.85, 3.0, 0.0, 0.11],
  [0.235, 0.0, F, -0.9, 0.0, 0.08],
  [0.29, 0.0, F, -7.2, 0.0, 0.10],
  [0.38, 0.35, F, -12.8, -0.09, 0.11],
  [0.45, 0.6, F, -19.5, -0.2, 0.10],
  [0.51, -0.4, F, -24.0, 0.12, 0.10],
  [0.566, 0.0, F, -31.5, -0.06, 0.10],
  [0.63, -0.1, 2.35, -48.0, -0.5, 0.09],
  [0.695, 0.8, 2.5, -58.0, -1.45, 0.08],
  [0.76, 1.0, 2.6, -59.6, -1.55, 0.08],
  [0.825, 1.3, 3.6, -69.0, -2.40, 0.05],
  [0.88, 1.8, 4.9, -81.0, -3.34, 0.02],
  [0.915, 2.4, 4.6, -81.0, -3.44, 0.015],
  [0.955, 5.4, 4.3, -79.6, -3.30, 0.01],
  [1.00, PIER.x, 4.0, PIER.z - 0.98, -Math.PI, 0.0],
];
// the storyboard clock that drives the building: compressed where nothing should linger
const CLOCK = [[0, 0], [0.2, 0.2], [0.29, 0.34], [0.38, 0.43], [0.5, 0.55], [0.566, 0.62], [0.65, 0.69], [0.752, 0.76], [0.913, 0.885], [1, 0.9]];
function clock(p) {
  p = clamp01(p);
  let i = 0;
  while (i < CLOCK.length - 2 && p > CLOCK[i + 1][0]) i++;
  const a = CLOCK[i], b = CLOCK[i + 1];
  return lerp(a[1], b[1], (p - a[0]) / (b[0] - a[0]));
}
const tangents = [1, 2, 3, 4, 5].map((c) => KEYS.map((k, i) => {
  const a = KEYS[Math.max(0, i - 1)], b = KEYS[Math.min(KEYS.length - 1, i + 1)];
  const d0 = i ? (k[c] - a[c]) / (k[0] - a[0]) : 0, d1 = i < KEYS.length - 1 ? (b[c] - k[c]) / (b[0] - k[0]) : 0;
  if (!i) return d1;
  if (i === KEYS.length - 1) return d0;
  return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);
}));
const PO = [0, 0, 0, 0, 0];
function pose(p) {
  p = clamp01(p);
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], h = b[0] - a[0], t = (p - a[0]) / h, t2 = t * t, t3 = t2 * t;
  for (let c = 0; c < 5; c++) PO[c] = (2 * t3 - 3 * t2 + 1) * a[c + 1] + (t3 - 2 * t2 + t) * h * tangents[c][i] + (-2 * t3 + 3 * t2) * b[c + 1] + (t3 - t2) * h * tangents[c][i + 1];
  return PO;
}
function aim(x, y, z, yaw, pitch, out) {
  out.pos.set(x - OX, y, z - OZ);
  const c = Math.cos(pitch) * 10;
  out.look.set(out.pos.x + Math.sin(yaw) * c, y + Math.sin(pitch) * 10, out.pos.z - Math.cos(yaw) * c);
}
function cam(p, out) {
  const [x, y, z, yaw, pitch] = pose(p);
  aim(x, y, z, yaw, pitch, out);
  out.fov = lerp(50, 54, smooth((p - 0.2) / 0.08) * (1 - smooth((p - 0.92) / 0.07)));
}
// portrait: stand back, centre the subject and tip the view down so it sits above the text
function camNarrow(p, out) {
  let [x, y, z, yaw, pitch] = pose(p);
  const s = 1 - smooth(p / 0.2);
  yaw += 0.22 * s; z += 2.5 * s; pitch -= 0.03 * s;
  const g = smooth((p - 0.83) / 0.045) * (1 - smooth((p - 0.925) / 0.055));
  // beside the academic block, stand further off so it is read as a building
  const b = smooth((p - 0.64) / 0.045) * (1 - smooth((p - 0.8) / 0.035));
  x += 5 * b; z += 2 * b;
  x = lerp(x, 3.4, g); z = lerp(z, -102, g); y = lerp(y, 7, g); yaw = lerp(yaw, -Math.PI, g);
  pitch -= 0.11 * smooth((p - 0.56) / 0.08) * (1 - smooth((p - 0.93) / 0.04));
  aim(x, y, z, yaw, pitch, out);
  out.fov = lerp(70, 62, g);
}

export default {
  key: 'opening',
  async build(ctx) {
    const mats = ctx.mats, kit = ctx.kit || {};
    const [plaster, paving, concrete, plants] = await Promise.all([mats.loadSet('plaster'), mats.loadSet('paving'), mats.loadSet('concrete'), loadPlants()]);
    const steel = await mats.loadSet('steel');

    const progress = { value: 0 };
    const offset = new THREE.Vector3(OX, 0, OZ);
    // limestone that turns into something else as the front passes down the nave
    const stone = (o) => mats.surface(plaster, { free: true, scale: 0.42, bump: 0.8, age: 1, contrast: 0.9, rough: 0.95, tint: 0xe6e2da, joint: [1.05, 0.42, 0.13], offset, progress, start: START, stagger: STAGGER, dur: DUR, ...o });
    // sets a tint so that the surface's average albedo is exactly the colour asked for
    const pale = (m, key, hex) => {
      const c = m.userData.uniforms[key].value.setHex(hex), a = plaster.mean;
      c.setRGB(c.r / a.r, c.g / a.g, c.b / a.b);
      return m;
    };
    const get = async (n, o) => { const m = await mats.make(n, o); m.userData.uniforms && (m.userData.uniforms.uOff.value.copy(offset)); return m; };
    const M = {
      stone: stone({ to: 0xe4e1d8, toContrast: 0.6 }),
      trim: stone({ to: 0xe4e1d8, tint: 0xe2dccf, joint: [0.6, 0.6, 0.05], age: 0.85 }),
      steel: stone({ to: 0x131417, toFlat: true, toSet: steel, toRough: 0.55, toMetal: 0.55 }),
      vault: stone({ to: 0xdcd9d1, tint: 0xbfb4a4, side: THREE.DoubleSide, age: 0.6, joint: [0.7, 0.3, 0.12] }),
      floor: mats.surface(paving, { offset, progress, start: START, stagger: STAGGER, dur: DUR, scale: 0.42, tint: 0x9a9286, wet: 0.35, age: 0.35, to: 0x9d9c96, toSet: concrete, toScale: 0.3 }),
      old: stone({ bump: 1.5, contrast: 1.1, joint: [1.05, 0.42, 0.24] }),
      yard: await get('asphalt', { tint: 0x6e6b66, wet: 0.0, rough: 1 }),
      oldDark: stone({ tint: 0x8d8880 }),
      court: mats.surface(paving, { offset, scale: 0.4, tint: 0x948a7e, wet: 0.7, age: 0.55, contrast: 0.9 }),
      walk: mats.surface(paving, { offset, scale: 0.34, tint: 0x6f6d69, wet: 0, rough: 1, age: 0.25, contrast: 0.8 }),
      // pale rammed earth: faint level layers, no board joints
      earth: pale(mats.surface(plaster, { offset, scale: 0.36, contrast: 0.45, age: 0.1, bump: 0.35, joint: [60, 0.23, 0.09], free: true }), 'uTint', 0xd9c7a8),
      gate: pale(stone({ to: 0xffffff, toContrast: 0.45, toLayers: 0.09 }), 'uTo', 0xd8ccb6),
      glow: new THREE.MeshStandardMaterial({ color: 0x5a3c24, emissive: 0xffa75a, emissiveIntensity: 0.75, roughness: 0.9 }),
      asphalt: await get('asphalt', { tint: 0xa09a94 }), gravel: await get('gravel'), soil: await get('soil'), concrete: await get('concrete'),
      plaster: await get('plaster'), grey: await get('concrete', { tint: 0x9a9892 }), timber: await get('timber'),
      black: await get('steelblack'), iron: await get('steelblack'), pier: await get('steelblack', { tint: 0xc8c8c8 }),
      glass: await get('glass'),
      roof: await get('steelblack', { tint: 0xb89a86 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x0d0b09, roughness: 1 }),
      red: new THREE.MeshStandardMaterial({ color: 0x8e1b10, roughness: 0.5 }),
      lamp: new THREE.MeshStandardMaterial({ color: 0x3a3026, emissive: 0xffc98a, emissiveIntensity: 2.2 }),
      pool: new THREE.MeshStandardMaterial({ color: 0x0e1a1c, metalness: 0.85, roughness: 0.04, envMapIntensity: 0.9 }),
    };

    const group = new THREE.Group(); group.name = 'opening';
    const inner = new THREE.Group(); inner.position.set(-OX, 0, -OZ); group.add(inner);
    // lettering is painted into textures, so the face must have arrived first
    if (document.fonts) await Promise.all(['500 148px Jost', '300 31px Jost'].map((f) => document.fonts.load(f).catch(() => {})));
    const nave = buildNave(inner, M, kit.heavy);
    const plant = plantMaker(plants, ctx.life, kit.heavy);
    const campus = buildCampus(inner, M, kit, plant);
    // warm light bouncing round the hall, carried just ahead of the walker
    const bounce = new THREE.PointLight(0xffc492, 0, 20, 1.6); inner.add(bounce);
    const warm = new THREE.Color(0xffc492), cool = new THREE.Color(0xeef0ea);
    group.traverse((o) => { if (o.isMesh && o.material === M.glass) o.castShadow = false; });

    // dust turning in the light of the porch and the nave
    const dustU = { uTime: { value: 0 }, uO: { value: 0 }, uSize: { value: 1 } };
    {
      const n = ctx.quality === 'low' ? 400 : 900, pos = new Float32Array(n * 3), R = plant.R;
      for (let i = 0; i < n; i++) pos.set([(R() - 0.5) * 7.4, FLOOR + 0.3 + R() * 4.6, 3 - R() * 46], i * 3);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const dust = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: dustU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `uniform float uTime, uSize; varying float a;
          void main(){
            vec3 p=position; float k=position.x*7.1+position.z*3.3;
            p+=vec3(sin(uTime*.11+k), sin(uTime*.083+k*1.7), cos(uTime*.097+k*.6))*.35;
            vec4 mv=modelViewMatrix*vec4(p,1.);
            gl_Position=projectionMatrix*mv;
            gl_PointSize=clamp(uSize*14./-mv.z, 1., 5.);
            a=smoothstep(.6,2.5,-mv.z)*(1.-smoothstep(10.,24.,-mv.z))*(.4+.6*sin(uTime*.5+k*3.));
          }`,
        fragmentShader: `uniform float uO; varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.83,.6)*max(a,0.)*uO*smoothstep(.5,.1,d),1.); }`,
      }));
      dust.frustumCulled = false; inner.add(dust);
    }

    const L = ctx.look, P = L.presets;
    // the evening sun stands behind the walker's left shoulder, as the windows and porch were built for it
    const evening = { ...P.evening, sunAz: -116, sunEl: 23, sunColor: [1.0, 0.7, 0.42], sunInt: 5.6, hemiSky: [0.46, 0.62, 1.0], hemiInt: 0.72, envInt: 0.26, contrast: 0.42, shadowTint: [0.0, 0.008, 0.03], fogDensity: 0.0024, mist: 0.005, mistH: 1.6 };
    const hall = { ...evening, sunColor: [1.0, 0.76, 0.5], hemiSky: [0.8, 0.82, 0.92], hemiInt: 1.3, envInt: 0.4, fogDensity: 0.009, mist: 0.008, shaft: 1.7, glow: 0.12, exposure: 1.14, sunInt: 3.4 };
    const porch = { pos: null };

    // over the court the cloud breaks and a low sun reaches the walls
    const court = { ...P.teal, sky: 'golden', skyTint: [0.95, 0.99, 1.05], sunAz: 62, sunEl: 17, sunColor: [1.0, 0.66, 0.38], sunInt: 5.4, hemiSky: [0.5, 0.66, 1.0], hemiGround: [0.34, 0.3, 0.22], hemiInt: 1.1, envInt: 0.36, fogColor: [0.72, 0.68, 0.66], fogDensity: 0.0022, mist: 0.003, mono: [1, 1, 1], monoAmt: 0, shadowTint: [0.0, 0.008, 0.028], contrast: 0.38, exposure: 1.06, glow: 0.15 };
    const state = (at) => {
      const p = clock(at);
      if (p >= 0.885) return court;
      const inside = smooth((p - 0.2) / 0.07) * (1 - smooth((p - 0.52) / 0.14));
      const a = { ...L.mix(evening, hall, inside) };
      for (const k in a) if (Array.isArray(a[k])) a[k] = a[k].slice();
      return L.mix(a, court, smooth((p - 0.52) / 0.14));
    };

    const ev = (type, o) => ({ type, ...o });
    const at = (x, y, z) => [x - OX, y, z - OZ];
    return {
      group,
      cam, camNarrow,
      look: state,
      update(p, t = 0) {
        dustU.uTime.value = t; dustU.uSize.value = ctx.renderer ? ctx.renderer.getPixelRatio() : 1;
        dustU.uO.value = 0.55 * smooth((p - 0.1) / 0.1) * (1 - smooth((p - 0.46) / 0.12));
        // clouds and mist lean with the same wind as the leaves
        const wd = ctx.life && ctx.life.wind && ctx.life.wind.direction;
        if (wd && ctx.look.wind) ctx.look.wind.copy(wd.value);
        const w = clock(p);
        progress.value = w;
        nave.update(w);
        campus.update(w);
        // on a tall screen the pier would stand across the lettering, so it comes up only at the end
        if (ctx.narrow) { const f = smooth((p - 0.935) / 0.025); campus.pier.visible = f > 0; campus.pier.position.y = -8.3 * (1 - f); }
        const z = pose(p)[2];
        const inside = smooth((-z - 1) / 6) * (1 - smooth((p - 0.5) / 0.12));
        bounce.intensity = 14 * inside;
        bounce.color.copy(warm).lerp(cool, smooth((p - 0.4) / 0.16));
        bounce.position.set(1.2, 4.2, Math.max(z - 7, -46));
      },
      exit: { pos: [PIER.x - OX, PIER.z - 0.98 - OZ], heading: -Math.PI / 2 },
      life: [
        ev('crows', { chance: 0.6, p: [0.02, 0.15], from: at(11.5, 24, -17), to: at(-20, 34, -40), count: 9 }),
        ev('kite', { chance: 0.35, p: [0, 0.18], from: at(-10, 32, -30), area: [30, 6, 30] }),
        ev('leaves', { chance: 0.5, p: [0, 0.18], from: at(-7, 0.1, 9), to: at(8, 0.6, 6), area: [6, 1, 8], count: 60 }),
        ev('pigeon', { chance: 0.25, p: [0.27, 0.45], from: at(-3.4, 5, -20), to: at(3.4, 4.4, -26), count: 1 }),
        ev('flock', { chance: 0.5, p: [0.66, 0.92], from: at(-30, 15, -50), to: at(30, 19, -60), count: 24 }),
      ],
    };
  },
};
