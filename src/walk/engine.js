// The walk (ENGINE): one renderer, scroll drives the camera. Each chapter is its own world at the
// origin; around a border both are rendered, one at a time, and blended into the next.
import * as THREE from 'three';
import { createKit } from './kit.js';
import { createTimeline, vhOf } from './timeline.js';

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
// presets at the start of each chapter, for the mist stand-ins
const ENTRY_LOOK = { opening: 'evening', parkview: 'teal', babylon: 'rose', technical: 'charcoal', hiraeth: 'lines', visual: 'daylight', twin: 'overcast', about: 'dense', contact: 'ember' };
const MODES = { fade: 0, sweep: 1, radial: 2 };

export async function startEngine({ canvas, keys, loaders, createLook, createMats, createLife, look3 = false, sections = true }) {
  const root = document.documentElement;
  const fail = (e) => {
    if (e) console.error(e);
    root.classList.remove('webgl', 'walk-loading');
    root.classList.add('nogl');
    if (canvas) canvas.style.display = 'none';
  };
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { fail(); return null; }
  try { return await run(); }
  catch (e) { fail(e); return null; }

  async function run() {
    root.classList.add('webgl', 'walk-loading');
    canvas.style.opacity = '0';
    canvas.style.transition = 'opacity 1.2s ease';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.info.autoReset = false;
    // reading the shader log back blocks the page for every program (seconds in WebKit)
    renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('shaders');

    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const aspect = () => (canvas.clientWidth || innerWidth) / (canvas.clientHeight || innerHeight);
    const quality = aspect() < 0.85 || matchMedia('(pointer: coarse)').matches ? 'low' : 'high';
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1, 0.12, 900);
    scene.add(camera);
    const look = await createLook({ renderer, scene, camera, quality });
    const mats = await createMats({ renderer, quality, look });
    const kit = createKit({ renderer });
    const lifeParam = new URLSearchParams(location.search).get('life');
    const noLife = { sway() {}, cloth() {}, ripples() {}, update() {}, wind: {} };
    // one living world per chapter, in a group of its own, so it is only seen with its chapter
    function lifeFor() {
      const group = new THREE.Group();
      let life = null;
      try { life = createLife({ THREE, scene: group, camera, renderer, look, kit, quality, mode: lifeParam, reduced: reduce.matches }); }
      catch (e) { console.error('[walk] life failed', e); }
      scene.add(group);
      return { group, life: life || noLife };
    }
    const ctx = { THREE, look, mats, kit, life: noLife, quality, narrow: aspect() < 0.85, renderer };
    const tl = sections ? createTimeline(keys) : null;
    // the same formats as the real picture: Metal builds a pipeline per target format
    const warmTarget = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });

    const slots = keys.map((key, i) => ({ key, i, ch: null, state: 'idle' }));
    let portrait = aspect() < 0.85, W = 1, H = 1, dirty = true;

    // ---------- chapters ----------
    function mistChapter(slot, why) {
      if (why) console.warn(`[walk] ${slot.key}: ${why}`);
      const len = 12 * vhOf(slot.key) / 100;
      const group = new THREE.Group();
      group.add(kit.redLine([[0, slot.i ? 0 : 6], [0, -len]]));
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, len), new THREE.MeshStandardMaterial({ color: 0x2c2825, roughness: 0.55 }));
      ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.004, -len / 2); ground.receiveShadow = true;
      group.add(ground);
      const a = ENTRY_LOOK[slot.key] || 'evening', b = ENTRY_LOOK[keys[slot.i + 1]] || a;
      return {
        mist: true, group,
        cam(p, out) { out.pos.set(0, 1.65, -len * p); out.look.set(0, 1.65, -len * p - 10); out.fov = 55; },
        look: (p) => look.mix(a, b, smooth((p - 0.3) / 0.7)),
        update() {},
      };
    }

    function adopt(slot, ch) {
      ch.group.updateMatrixWorld(true);
      slot.ch = ch;
      // life.js takes the events in chapter-local metres and reads the group's world matrix
      slot.place = { key: slot.key, group: ch.group, life: ch.life || null, p: 0 };
      ch.group.visible = false;
      slot.living.group.visible = false;
      scene.add(ch.group);
      // foliage-sized meshes are not drawn a second time for the wet floor
      ch.group.traverse((o) => {
        const g = o.isMesh && o.geometry;
        if (g?.attributes.position && (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1) > 150000 && !o.userData.reflect) kit.heavy.push(o);
      });
    }

    const only = (slot) => {
      for (const s of slots) {
        if (s.ch) s.ch.group.visible = s === slot;
        if (s.living) s.living.group.visible = s === slot;
      }
    };

    // compile and upload everything while the chapter is still out of sight
    function warmAt(slot, p) {
      const prevRT = renderer.getRenderTarget();
      only(slot);
      if (slot.ch.update) slot.ch.update(p, time);
      pose(slot, p);
      look.apply(lookState(slot, p), 0);
      renderer.setRenderTarget(warmTarget);
      // creatures and weather too, so their first appearance costs nothing
      const hidden = [];
      slot.living.group.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera); // geometry, textures and shadow materials
      for (const o of hidden) o.visible = false;
      renderer.setRenderTarget(prevRT);
      lastDrawn = null;
    }
    const pause = () => new Promise((r) => setTimeout(r, 24));
    async function warm(slot) {
      slot.living.life.attach?.(slot.ch.group);
      only(slot);
      pose(slot, 0);
      look.apply(lookState(slot, 0), 0);
      const prevRT = renderer.getRenderTarget();
      renderer.setRenderTarget(warmTarget);
      // compile() walks hidden objects too: with the other chapters in the scene it would build
      // every one of their materials again for this chapter's lights
      const others = slots.filter((s) => s !== slot && s.ch).flatMap((s) => [s.ch.group, s.living.group]);
      if (others.length) scene.remove(...others);
      const job = renderer.compileAsync(scene, camera);
      if (others.length) scene.add(...others);
      renderer.setRenderTarget(prevRT);
      await Promise.race([job, new Promise((r) => setTimeout(r, 4000))]);
      slot.ch.group.traverse((o) => {
        for (const m of [].concat(o.material || [])) for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) if (m[k] && m[k].image) renderer.initTexture(m[k]);
      });
      await pause();
      await warmAll(slot);
    }
    // Metal makes a pipeline the first time something is really drawn, and WebKit waits for it: draw
    // every mesh once now, in view or not, a few at a time so that no single frame pays for all
    async function warmAll(slot) {
      const list = [];
      for (const g of [slot.ch.group, slot.living.group]) g.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) list.push(o); });
      const was = list.map((o) => [o.layers.mask, o.frustumCulled]);
      // layers, not visibility: a mesh that is left out still lets its children be drawn
      for (const o of list) o.layers.set(31);
      try {
        let spent = 0;
        for (let i = 0, n = 6; i < list.length; i += n) {
          for (let j = i; j < Math.min(i + n, list.length); j++) { list[j].layers.mask = was[j][0]; list[j].frustumCulled = false; }
          const t = performance.now();
          warmAt(slot, 0);
          spent += performance.now() - t;
          for (let j = i; j < Math.min(i + n, list.length); j++) list[j].layers.set(31);
          if (spent > 60) { await pause(); spent = 0; }
        }
      } finally {
        list.forEach((o, i) => { o.layers.mask = was[i][0]; o.frustumCulled = was[i][1]; });
      }
      warmAt(slot, 0);
    }
    async function warmRest(slot) {
      for (const p of [0.2, 0.4, 0.6, 0.8, 1]) {
        await pause();
        try { warmAt(slot, p); } catch (e) { console.warn(e); }
      }
    }

    async function buildSlot(slot) {
      slot.state = 'building';
      const t0 = performance.now();
      try {
        slot.living = lifeFor();
        let ch;
        if (!loaders[slot.key]) ch = mistChapter(slot);
        else {
          const mod = await loaders[slot.key]();
          const def = mod.default || mod;
          let timer;
          ch = await Promise.race([def.build({ ...ctx, life: slot.living.life }), new Promise((_, no) => { timer = setTimeout(() => no(new Error('build timed out')), 45000); })]);
          clearTimeout(timer);
          if (!ch || !ch.group || !ch.cam) throw new Error('build returned no group or cam');
          const probe = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 55 };
          ch.cam(0, probe);
          if (ch.update) ch.update(0, 0);
          if (ch.look) ch.look(0);
        }
        adopt(slot, ch);
      } catch (e) {
        console.error(`[walk] ${slot.key} failed`, e);
        adopt(slot, mistChapter(slot, e.message));
      }
      await pause(); // building and warming in one go would be one long freeze
      try { await warm(slot); } catch (e) { console.warn(e); }
      slot.ms = performance.now() - t0;
      slot.state = 'ready';
      dirty = true;
    }


    // build where the visitor is first, then outwards from there (chapters do not depend on each other)
    let focus = 0, reach = 0, building = null;
    function pick() {
      for (let d = 0; d <= reach; d++) for (const i of [focus + d, focus - d]) if (slots[i] && slots[i].state !== 'ready') return slots[i];
      return null;
    }
    function ensure(at, around = 0) {
      focus = at; reach = around;
      if (!building && pick()) building = (async () => {
        for (let next; (next = pick());) {
          await buildSlot(next);
          await warmRest(next);
        }
        building = null;
      })();
      return building || Promise.resolve();
    }

    // ---------- camera and light ----------
    const raw = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 55 };
    function pose(slot, p) {
      const ch = slot.ch;
      raw.fov = 55;
      const own = portrait && ch.camNarrow;
      if (own) ch.camNarrow(p, raw); else ch.cam(p, raw);
      let fov = raw.fov || 55, off = 0;
      if (portrait && !own) {
        // no portrait path of its own: wider lens, subject lifted into the upper half
        fov = Math.min(78, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 1.38)));
        off = 0.13;
      }
      camera.position.copy(raw.pos);
      camera.lookAt(raw.look);
      camera.fov = fov;
      if (off) camera.setViewOffset(W, H, 0, H * off, W, H);
      else if (camera.view) camera.clearViewOffset();
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    // always a copy (look.mix pools them)
    function lookState(slot, p) {
      const s = slot.ch.look ? slot.ch.look(p) : ENTRY_LOOK[slot.key];
      return look.mix(s, s, 0);
    }

    // ---------- one chapter, complete: camera, visibility, light, shadows, reflection ----------
    const v = new THREE.Vector3();
    let time = 0, lifeTime = 0, tick = 0, lastDrawn = null;
    function renderChapter(slot, p, dt, out) {
      only(slot);
      pose(slot, p);
      if (slot.ch.update) {
        try { slot.ch.update(p, time); }
        catch (e) { console.error(`[walk] ${slot.key} update`, e); slot.ch.update = null; }
      }
      try { look.apply(lookState(slot, p), 0); }
      catch (e) { if (!slot.lookWarned) { slot.lookWarned = true; console.error(`[walk] ${slot.key} look`, e); } }
      // the mirrored floor: the highest visible one under the eye
      let floorY = 0, best = -Infinity;
      for (const f of kit.floors) {
        let o = f, vis = true;
        let top = o;
        while (o) { if (!o.visible) { vis = false; break; } top = o; o = o.parent; }
        // a chapter still being built has floors that are not in the scene yet
        if (!vis || top !== scene) continue;
        const y = f.getWorldPosition(v).y + f.userData.reflectY;
        if (y < camera.position.y && y > best) { best = y; floorY = y; }
      }
      // a moving walk redraws shadows and reflection every other frame; stills and cuts always
      const keep = dt > 0 && lastDrawn === slot && (tick & 1) === 0;
      lastDrawn = slot;
      renderer.shadowMap.needsUpdate = !keep;
      kit.beginFrame(floorY, keep);
      look.render(dt, out);
    }

    function alive(slot, p, dt, events) {
      slot.place.p = p;
      slot.ch.group.visible = true;
      try { slot.living.life.update(dt, lifeTime, events ? [slot.place] : []); }
      catch (e) { if (!slot.lifeWarned) { slot.lifeWarned = true; console.error(`[walk] ${slot.key} life`, e); } }
    }

    // ---------- the cut ----------
    const blendU = { tA: { value: null }, tB: { value: null }, u: { value: 0 }, mode: { value: 0 }, aspect: { value: 1 }, centre: { value: new THREE.Vector2(0.5, 0.5) } };
    const blend = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: blendU, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D tA, tB; uniform float u, aspect; uniform int mode; uniform vec2 centre; varying vec2 vUv;
        void main(){
          float m = smoothstep(0., 1., u);
          if (mode == 1) { float e = mix(-.03, 1.03, u); m = 1. - smoothstep(e - .03, e + .03, vUv.x); }
          if (mode == 2) {
            float r = length((vUv - centre) * vec2(aspect, 1.));
            float far = length((max(centre, 1. - centre)) * vec2(aspect, 1.));
            float e = mix(-.03, far + .03, u * u * (3. - 2. * u));
            m = 1. - smoothstep(e - .03, e + .03, r);
          }
          gl_FragColor = vec4(mix(texture2D(tA, vUv).rgb, texture2D(tB, vUv).rgb, m), 1.);
        }`,
    }));
    blend.frustumCulled = false;
    const blendScene = new THREE.Scene(); blendScene.add(blend);
    const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // one picture per side: a render target once look.render can fill it, else a copy of the screen
    let pictures = null;
    function makePictures() {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      if (pictures && pictures.w === size.x && pictures.h === size.y) return pictures;
      pictures?.list.forEach((x) => x.dispose());
      const one = () => (look3 ? new THREE.WebGLRenderTarget(size.x, size.y, { depthBuffer: false }) : new THREE.FramebufferTexture(size.x, size.y));
      return (pictures = { w: size.x, h: size.y, list: [one(), one()] });
    }
    function side(i, slot, p, dt) {
      const x = pictures.list[i];
      if (look3) { renderChapter(slot, p, dt, x); return x.texture; }
      renderChapter(slot, p, dt);
      renderer.setRenderTarget(null);
      renderer.copyFramebufferToTexture(x);
      return x;
    }

    // frame = { a, pa, b, pb, u, type }; b is null away from a border
    const frame = { a: slots[0], pa: 0, b: null, pb: 0, u: 0, type: 'fade' };
    function draw(dt) {
      const { a, pa, b, pb, u } = frame;
      // the pictures change only in the middle of the overlap, where both cameras are at rest
      const k = !b ? 0 : THREE.MathUtils.clamp(frame.type === 'fade' ? (u - 0.42) / 0.16 : (u - 0.2) / 0.6, 0, 1);
      const second = b && k >= 0.5;
      tick++;
      renderer.info.reset();
      // events belong to the chapter that fills most of the frame
      if (!b) alive(a, pa, dt, true);
      else { alive(a, pa, second ? 0 : dt, !second); alive(b, pb, second ? dt : 0, second); }
      if (!b || k <= 0.001) renderChapter(a, pa, dt);
      else if (k >= 0.999) renderChapter(b, pb, dt);
      else {
        makePictures();
        blendU.tA.value = side(0, a, pa, dt);
        blendU.tB.value = side(1, b, pb, 0);
        blendU.u.value = k; blendU.mode.value = MODES[frame.type] || 0; blendU.aspect.value = camera.aspect;
        // the radial cut opens from where the first view is heading
        if (frame.type === 'radial') {
          pose(a, pa);
          camera.getWorldDirection(v); v.y = 0; v.normalize().multiplyScalar(100).add(camera.position).project(camera);
          blendU.centre.value.set(THREE.MathUtils.clamp(v.x * 0.5 + 0.5, 0.2, 0.8), THREE.MathUtils.clamp(v.y * 0.5 + 0.5, 0.2, 0.8));
        }
        renderer.setRenderTarget(null);
        renderer.render(blendScene, flat);
      }
    }

    // ---------- size ----------
    // never above 1.5, and lowered at most once, by the test drive before the first picture
    let dprCap = Math.min(devicePixelRatio || 1, 1.5), dpr = dprCap;
    function resize() {
      W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
      dprCap = Math.min(devicePixelRatio || 1, 1.5);
      dpr = Math.min(dpr, dprCap);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      portrait = camera.aspect < 0.85;
      camera.updateProjectionMatrix();
      look.resize(W, H, dpr);
      if (tl) tl.measure();
      dirty = true;
    }
    addEventListener('resize', resize);
    addEventListener('plan:layout', () => { if (tl) tl.measure(); dirty = true; });
    addEventListener('plan:filter', (e) => { for (const s of slots) s.ch?.filter?.(e.detail); dirty = true; });
    resize();

    let lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; fail(); });

    // ---------- scrolling ----------
    const here = {};
    let cur = 0, lastKey = '', lastBeat = -1, lastProg = -1;
    const slotOf = (key) => slots[keys.indexOf(key)];
    const clampC = (c) => Math.min(tl.maxC, Math.max(tl.minC, c));
    const target = () => (reduce.matches ? tl.beat(clampC(tl.centre())) : clampC(tl.centre()));
    // text and camera move as one: the page scrubs its type from these
    function emit(at, c) {
      let beat = 0;
      for (let i = 1; i < at.sec.beats.length; i++) if (at.q > (at.sec.beats[i - 1] + at.sec.beats[i]) / 2) beat = i;
      if (at.sec.id !== lastKey || beat !== lastBeat) {
        lastKey = at.sec.id; lastBeat = beat;
        dispatchEvent(new CustomEvent('plan:scene', { detail: { key: at.sec.el.dataset.scene || at.sec.key, index: at.sec.index, beat } }));
      }
      // under reduced motion the camera rests on beats but the text follows the real scroll
      const scroll = (reduce.matches ? clampC(tl.centre()) : c) - innerHeight / 2;
      const prog = clamp01(scroll / (tl.maxC - tl.minC || 1));
      if (Math.abs(prog - lastProg) > 0.00005) { lastProg = prog; dispatchEvent(new CustomEvent('plan:progress', { detail: prog })); }
      dispatchEvent(new CustomEvent('plan:tick', { detail: { scroll, chapter: at.sec.key, p: at.p } }));
    }

    let last = performance.now(), held = null, tuned = false;
    // the first cut would otherwise allocate its targets and compile its shaders under the visitor
    function warmCut() {
      makePictures();
      blendU.tA.value = side(0, frame.a, frame.pa, 0);
      blendU.tB.value = side(1, frame.a, frame.pa, 0);
      renderer.setRenderTarget(null);
      renderer.render(blendScene, flat);
    }
    // draw the first view a few times out of sight and keep the largest ratio that holds 60 fps
    function tune() {
      tuned = true;
      const gl2 = renderer.getContext(), one = new Uint8Array(4);
      const floor = Math.min(dprCap, quality === 'low' ? 0.85 : 1);
      for (;;) {
        const times = [];
        for (let i = 0; i < 9; i++) {
          const t0 = performance.now();
          draw(0);
          gl2.readPixels(0, 0, 1, 1, gl2.RGBA, gl2.UNSIGNED_BYTE, one);
          if (i > 3) times.push(performance.now() - t0);
        }
        times.sort((x, y) => x - y);
        if (times[1] <= 15 || dpr <= floor) return warmCut();
        dpr = Math.max(floor, dpr - 0.25);
        resize();
      }
    }

    let shown = false;
    const reveal = () => { if (shown) return; shown = true; canvas.style.opacity = '1'; root.classList.remove('walk-loading'); root.classList.add('ready'); };
    // a jump (chapter tick, link, end key) goes dark for a moment and comes up in the new place
    let dark = false;
    const blink = () => { if (!shown) return; dark = true; canvas.style.transition = 'none'; canvas.style.opacity = '0'; };
    const unblink = () => {
      if (!dark) return;
      dark = false;
      void canvas.offsetWidth;
      canvas.style.transition = 'opacity .45s ease';
      canvas.style.opacity = '1';
    };

    const ready = (key) => slotOf(key).state === 'ready';
    // fill `frame` from the timeline; false = nothing new can be drawn yet
    function compose(at) {
      const c = at.cut;
      if (c && ready(c.from) && ready(c.to)) {
        frame.a = slotOf(c.from); frame.b = slotOf(c.to); frame.pa = c.pFrom; frame.pb = c.pTo; frame.u = c.u; frame.type = c.type;
      } else {
        // the other side of a cut not built yet: stay with the one that is
        const key = c ? (ready(c.from) ? c.from : c.to) : at.key;
        if (!ready(key)) return false;
        frame.a = slotOf(key); frame.b = null; frame.u = 0;
        frame.pa = !c ? at.p : key === c.from ? c.pFrom : c.pTo;
      }
      return true;
    }

    let lastScroll = -1, restSince = 0, jumped = false, lookReady = !tl;
    function step(dt) {
      const t = held ?? target();
      const moving = Math.abs(t - cur) > 0.01;
      if (reduce.matches || held != null) cur = t;
      else {
        if (Math.abs(t - cur) > innerHeight * 1.5) { jumped = true; cur = t; dirty = true; }
        cur += (t - cur) * (1 - Math.exp(-dt * 6));
        if (Math.abs(t - cur) < 0.3) cur = t;
      }
      tl.at(cur, here);
      // this chapter first, then its neighbours; after a rest, the rest of the walk (desktop)
      if (moving) restSince = performance.now();
      ensure(slotOf(here.key).i, performance.now() - restSince > 2000 && quality === 'high' ? slots.length : 1);
      const scrolled = scrollY !== lastScroll;
      lastScroll = scrollY;
      if (reduce.matches && !dirty && !moving && !scrolled) return;
      // a far jump waits for its own chapter rather than showing the far side of a cut
      if (lookReady && (!jumped || ready(here.key)) && compose(here)) {
        if (jumped) { jumped = false; blink(); }
        if (!tuned) tune();
        draw(dt);
        dirty = false;
        reveal();
        unblink();
      } // else the last picture stays up until the chapter is built
      emit(here, cur);
    }

    let running = !!tl;
    function loop(now) {
      if (lost || !running) return;
      requestAnimationFrame(loop);
      const ms = now - last; last = now;
      if (document.hidden) return;
      const dt = Math.min(0.05, ms / 1000);
      if (!reduce.matches) { time += dt; lifeTime += dt; }
      step(dt);
    }
    reduce.addEventListener?.('change', () => { dirty = true; });

    // ---------- test hooks ----------
    const gl = renderer.getContext(), px = new Uint8Array(4);
    const info = () => ({
      key: frame.a.key, p: frame.pa, cut: frame.b ? { to: frame.b.key, p: frame.pb, u: frame.u, type: frame.type } : null,
      calls: renderer.info.render.calls, tris: renderer.info.render.triangles, dpr,
      pos: camera.position.toArray(), fov: camera.fov,
    });
    const bench = (n = 20) => {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t0 = performance.now();
      for (let i = 0; i < n; i++) { draw(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      return (performance.now() - t0) / n;
    };
    // mean brightness 0..255 of the picture just drawn, for finding flashes
    const luma = () => {
      draw(0);
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, all = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, all);
      let sum = 0, n = 0;
      for (let i = 0; i < all.length; i += 4 * 97) { sum += all[i] * 0.21 + all[i + 1] * 0.72 + all[i + 2] * 0.07; n++; }
      return sum / n;
    };
    const settle = async () => {
      if (lifeParam === 'off') time = lifeTime = 1;
      canvas.style.transition = 'none';
      await look.ready;
      if (!tuned) { draw(0); tune(); }
      // twice: textures and the reflection settle on the second
      draw(0); await new Promise((r) => setTimeout(r, 60)); draw(0);
      // with life asked for, let a few seconds of it happen before the picture is taken
      if (lifeParam && lifeParam !== 'off') for (let n = 0; n < 80; n++) { time += 0.05; lifeTime += 0.05; draw(0.05); }
      reveal();
      canvas.style.opacity = '1';
      return info();
    };
    const upTo = async (i) => { while (slots[i].state !== 'ready') await ensure(i); lookReady = true; };
    const seekC = async (c) => {
      held = c; scrollTo(0, c - innerHeight / 2);
      tl.at(c, here);
      const i = slotOf(here.key).i;
      for (const n of [i - 1, i, i + 1]) if (slots[n]) await upTo(n);
      compose(here);
      cur = c; emit(here, cur);
      return settle();
    };
    const seekChapter = async (i, p) => {
      await upTo(i);
      if (tl) return seekC(tl.cFor(keys[i], p));
      frame.a = slots[i]; frame.pa = p; frame.b = null;
      return settle();
    };
    window.__walk = {
      keys, info, bench, luma, seekChapter, slots, scene, camera, renderer,
      setRatio: (d) => { dpr = d; resize(); },
      // u of the way through the cut from chapter i into chapter i+1 (real page only)
      seekCut: async (i, u) => { await upTo(i + 1); return seekC(tl.cForCut(keys[i + 1], Math.min(0.999, Math.max(0.001, u)))); },
      build: () => ensure(0, slots.length),
      release: () => { held = null; },
      state: () => slots.map((s) => ({ key: s.key, state: s.state, mist: !!s.ch?.mist, ms: Math.round(s.ms || 0) })),
      seekScroll: async (f) => {
        const max = root.scrollHeight - innerHeight;
        await seekC(Math.min(tl.maxC, Math.max(tl.minC, f * max + innerHeight / 2)));
        held = null;
        scrollTo(0, f * max);
        cur = target();
        return info();
      },
    };
    // as used by the earlier previews
    if (tl) window.__seek = window.__walk.seekScroll;

    // ---------- start ----------
    if (tl) {
      tl.measure();
      // a reload or a #link puts the page somewhere else only around the load event: wait for that
      if (document.readyState !== 'complete') await Promise.race([new Promise((r) => addEventListener('load', r, { once: true })), new Promise((r) => setTimeout(r, 1500))]);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      tl.measure();
      cur = target();
      Promise.race([look.ready, new Promise((r) => setTimeout(r, 2500))]).then(() => { lookReady = true; dirty = true; });
      document.fonts?.ready.then(() => { tl.measure(); dirty = true; });
      requestAnimationFrame((now) => { last = now; loop(now); });
    }
    return window.__walk;
  }
}
