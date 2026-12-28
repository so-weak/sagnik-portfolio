// life.js (LIFE): the living world. Wind in leaves and cloth, ripples in water, and creatures and
// weather that happen by chance. Runs on real time; never touches the camera or anything p-driven.
//
//   const life = createLife({ THREE, scene, camera, quality, seed, mode })
//       mode: undefined | 'all' (every event, at once, again and again) | 'off' | '123' (seed the dice)
//   life.update(dt, t, activeChapters)     once per frame, t in seconds
//       activeChapters: [{ key, p, group, life }]  (life = the chapter's `life` array; p = chapter progress 0..1)
//   life.attach(object3d)                  give swaying meshes matching shadows now (also done automatically)
//
// For chapters (ctx.life). All three patch built-in materials in place (not ShaderMaterial), keep earlier
// onBeforeCompile patches and work on instanced meshes. They act on EVERY mesh using that material:
// clone a shared material from ctx.mats first.
//   life.sway(material, { amount = .08, stiffness = .5, scale = 1, base = 0 })
//       amount: metres moved at the tip in a gust. scale: height in metres (mesh-local y, above `base`)
//       at which the full amount is reached; y <= base stays still. For a hanging climber use scale < 0
//       and base = its top. Instanced meshes: with `base` given, y is measured in each instance's own
//       geometry (plants rooted at their origin, whatever floor they stand on); without, in the mesh.
//   life.cloth(material, { pin = 'top' | 'bottom' | 'left' | 'right' | 'ends' | 'none', amount = .14 })
//       weighted by uv, so use a subdivided plane (about 10 x 14).
//   life.ripples(material, { tremble = 1, rain = 1 })   a flat puddle or water surface (MeshStandard/Physical)
//   life.wind    { direction, strength, gust, time } shared uniforms ({ value }), direction is a world Vector3;
//                wind.gustAt(x, z) 0..1, wind.speedAt(x, z) m/s, wind.blow(power) starts a gust
//
// A chapter returns `life: [entry, ...]`. Positions are chapter-local metres.
//   { type, chance = .5, p: [0, 1], from: [x,y,z], to: [x,y,z], area: [w,h,d], count, every: [30, 70],
//     floor: 0, duration, scale, run(k, t) }
//   crows   from = perch, to = where they make for          kite    from = centre of the circle, high up; area[0] = diameter
//   flock, gulls, pigeon   from -> to                       moths   from = lamp (to = second lamp); area[0] = orbit diameter
//   leaves, petals   from = where they let go (y near floor: a gust lifts litter); floor = ground height
//   paper   from -> to along the fence                      drizzle from = centre (none: follows the camera); area = box
//   drop    from = start above the water, or to = point on the water (area around it)   linebird from -> to
//   leaves, petals: a `to` more than 0.5 m below `from` sets the ground height too
//   gust    a strong gust of wind                           custom  run(k, t) with k from 0 to 1 over `duration` (3 s)
import * as T3 from 'three';
import { createWind } from './life/wind.js';
import { createPatcher, swayPatch, clothPatch, ripplePatch } from './life/patch.js';
import { createBirds } from './life/birds.js';
import { createFall } from './life/fall.js';
import { createAir } from './life/air.js';

const BIRDS = new Set(['crows', 'kite', 'flock', 'gulls', 'pigeon']);
const NO_P = [0, 1];

export function createLife({ THREE = T3, scene, camera, quality = 'high', seed, mode, reduced: reducedHint } = {}) {
  const query = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('life') : null;
  mode = mode ?? query ?? undefined;
  const reduced = reducedHint || typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const live = !reduced && mode !== 'off' && mode !== 'reduced';
  const all = mode === 'all';
  if (seed === undefined && mode !== undefined && /^\d+$/.test(String(mode))) seed = Number(mode);
  if (seed === undefined) seed = (Math.random() * 4294967296) >>> 0;

  let a = (seed >>> 0) + 0x9e3779b9;
  const rng = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const wind = createWind(rng, live);
  const water = {
    uWindTime: wind.uniforms.uWindTime, uWindStr: wind.uniforms.uWindStr,
    uRain: { value: 0 }, uDrops: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
  };
  const patcher = createPatcher();

  const life = { wind, seed, mode, live };
  life.sway = (material, opts) => { if (live) patcher.add(material, swayPatch(wind, opts), true); return material; };
  life.cloth = (material, opts) => { if (live) patcher.add(material, clothPatch(wind, opts), true); return material; };
  life.ripples = (material, opts) => { if (live) patcher.add(material, ripplePatch(water, opts), false); return material; };
  life.attach = (object) => { if (live && object) patcher.attach(object); };
  if (!live) { life.update = () => {}; life.running = []; return life; }

  const birds = createBirds(scene, wind, rng, quality);
  const fall = createFall(scene, wind, rng);
  const air = createAir(scene, camera, wind, water, rng, quality);

  const running = [];           // { event, key, entry, state }
  const chapters = new Map();   // key -> { states: [], group, seen, scans }
  life.running = running;
  let frame = 0;

  const world = (group, v, fallback, out) => {
    const s = v || fallback;
    out.set(s[0], s[1], s[2]);
    return group ? out.applyMatrix4(group.matrixWorld) : out;
  };
  const vFrom = new THREE.Vector3(), vTo = new THREE.Vector3(), vFloor = new THREE.Vector3(), floorLocal = [0, 0, 0], defFrom = [0, 4, -12], defTo = [0, 0, 0];

  function start(entry, group) {
    const type = entry.type;
    if (type === 'custom' || type === 'gust') {
      if (type === 'gust') wind.blow(1.3);
      const dur = entry.duration || 3;
      let age = 0, stop = false;
      return {
        update(dt, time) {
          age += dt;
          const k = stop ? 1 : Math.min(1, age / dur);
          if (entry.run) { try { entry.run(k, time); } catch (err) { console.warn('life: custom event', err); return false; } }
          return k < 1;
        },
        end() { stop = true; },
      };
    }
    group?.updateWorldMatrix(true, false);
    let f = entry.from || defFrom;
    if (type === 'drop' && entry.to) {
      // no `from`: it falls onto `to` (anywhere within `area` of it)
      const a = entry.area, t = entry.to;
      if (!entry.from) f = [t[0] + (a ? (rng() - 0.5) * a[0] : 0), t[1] + 2, t[2] + (a ? (rng() - 0.5) * a[2] : 0)];
    }
    const from = world(group, f, f, vFrom);
    floorLocal[0] = f[0]; floorLocal[2] = f[2];
    // the ground: `floor`, else 0; a `to` clearly below `from` is where things come to rest
    floorLocal[1] = entry.floor ?? (entry.to && (type === 'drop' || f[1] - entry.to[1] > 0.5) ? entry.to[1] : 0);
    const floor = world(group, floorLocal, floorLocal, vFloor).y;
    if (!entry.to) {
      // somewhere away and up, a different way each time
      const ang = rng() * 6.283;
      defTo[0] = f[0] + Math.cos(ang) * 45; defTo[1] = f[1] + (type === 'flock' || type === 'gulls' ? 2 : 10); defTo[2] = f[2] + Math.sin(ang) * 45;
    }
    const to = world(group, entry.to, defTo, vTo);
    if (BIRDS.has(type)) return birds.spawn(type, from, to, entry);
    if (type === 'leaves' || type === 'petals') return fall.spawn(type, from, entry.to && Math.hypot(entry.to[0] - f[0], entry.to[2] - f[2]) > 1 ? to : null, floor, entry);
    if (type === 'paper') return fall.spawn(type, from, entry.to ? to : null, floor, entry);
    if (type === 'drizzle') return air.drizzle(from, floor, entry, !entry.from);
    if (type === 'drop') return air.drop(from, floor);
    if (type === 'moths') return air.moths(from, entry.to ? to : null, entry);
    if (type === 'linebird') return air.linebird(from, to, entry);
    return null;
  }

  const between = (r) => r[0] + rng() * (r[1] - r[0]);

  function schedule(c, t) {
    const list = c.life || c.built?.life || c.chapter?.life;
    const group = c.group || c.built?.group || c.chapter?.group;
    const key = c.key || group?.uuid || 'chapter';
    const p = c.p ?? c.progress ?? 0;
    let ch = chapters.get(key);
    if (!ch) chapters.set(key, ch = { states: [], seen: 0, since: t, scans: 0, p: 0, group: null });
    ch.seen = frame; ch.p = p; ch.group = group;
    // swaying meshes get their shadow materials, again later for models that load late
    if (group && ch.scans < 4 && t - ch.since >= [0, 0.5, 2, 6][ch.scans]) { ch.scans++; patcher.attach(group); }
    if (!list || (group && !group.visible)) return;
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      if (!entry) continue;
      const st = ch.states[i] || (ch.states[i] = { inside: false, next: 0, busy: false });
      const r = entry.p || NO_P;
      const inside = p >= r[0] && p <= r[1];
      if (inside && !st.inside) st.next = Math.max(st.next, t + (all ? 0.2 : 0.4 + rng() * rng() * 6));
      st.inside = inside;
      if (!inside || st.busy || t < st.next) continue;
      if (!all) {
        if (running.length >= 2) { st.next = t + 2 + rng() * 4; continue; }
        if (rng() >= (entry.chance ?? 0.5)) { st.next = t + between(entry.every || [30, 70]); continue; }
      }
      const event = start(entry, group);
      if (!event) { st.next = t + 3; continue; }
      st.busy = true;
      running.push({ event, ch, entry, st });
    }
  }

  life.update = (dt, t, activeChapters) => {
    dt = Math.min(0.05, Math.max(0, dt));
    frame++;
    wind.update(t);
    if (activeChapters) for (let i = 0; i < activeChapters.length; i++) schedule(activeChapters[i], t);
    for (let i = running.length - 1; i >= 0; i--) {
      const run = running[i];
      const { ch, entry, st } = run;
      // leaving the place: finish quietly
      const r = entry.p || NO_P;
      if (ch.seen !== frame || ch.p < r[0] - 0.1 || ch.p > r[1] + 0.1) run.event.end();
      if (run.event.update(dt, t)) continue;
      st.busy = false;
      st.next = t + (all ? 4 : Math.max(8, between(entry.every || [30, 70])));
      running[i] = running[running.length - 1]; running.pop();
    }
    birds.update(dt, t);
    fall.update(dt, t);
  };

  return life;
}
