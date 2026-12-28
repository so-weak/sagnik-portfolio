// Single-model harness. `virtual:model` is resolved by tools/shot.mjs.
import * as THREE from 'three';
import build from 'virtual:model';
import { createKit, createGlobals } from '../kit.js';
import { createBackground } from '../engine/background.js';
import { newPose, samplePath, copyPose } from '../engine/camera.js';

const q = window.__params;
const CENTRED = ['hero', 'about', 'contact'];

async function main() {
  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  const dpr = q.dpr || 1;
  renderer.setPixelRatio(dpr);
  renderer.setSize(q.w, q.h, false);
  const globals = createGlobals();
  globals.setSize(q.w, q.h, dpr);
  globals.setTheme(q.theme);
  if (q.w < 960) globals.uniforms.uLineScale.value = 0.85;
  const scene = new THREE.Scene();
  scene.add(createBackground(globals));
  const kit = createKit({ globals, ground: CENTRED.includes(q.scene) ? -6.5 : 0 });
  const model = build(kit);
  scene.add(model.group);

  const state = { p: q.p, enter: q.enter, exit: q.exit, intro: q.intro, time: q.time, reduced: false };
  model.update(state);

  const pose = newPose();
  samplePath(model.cams, q.p, pose);
  if (q.exit > 0 && model.exitCams?.length) {
    const end = newPose();
    copyPose(end, pose);
    const keys = [{ t: 0, pos: end.pos.toArray(), look: end.look.toArray(), fov: end.fov }, ...model.exitCams.filter((k) => k.t > 0)];
    samplePath(keys, q.exit, pose, 't');
  }
  const camera = new THREE.PerspectiveCamera(pose.fov, q.w / q.h, 0.3, 900);
  camera.position.copy(pose.pos);
  camera.lookAt(pose.look);
  // same framing as the page: the subject sits in the middle of its half
  if (q.side === 'right') camera.setViewOffset(q.w, q.h, -q.w * 0.22, 0, q.w, q.h);
  if (q.side === 'left') camera.setViewOffset(q.w, q.h, q.w * 0.22, 0, q.w, q.h);

  const draw = () => { model.update(state); renderer.render(scene, camera); };
  draw();
  await new Promise((r) => setTimeout(r, q.wait ?? 500)); // let textures decode
  draw();
  requestAnimationFrame(() => {
    draw();
    const stats = {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      parts: kit.parts.length,
      segments: kit.parts.reduce((s, p) => s + (p.segments || 0), 0),
      modelTriangles: kit.parts.reduce((s, p) => s + (p.triangles || 0), 0),
      unbuilt: kit.parts.filter((p) => !p.built).map((p) => p.name),
    };
    // CPU + GPU cost of one frame, forced to finish with a pixel read
    const gl = renderer.getContext();
    const px = new Uint8Array(4);
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    stats.frameMs = +((performance.now() - t0) / 20).toFixed(2);
    if (q.labels && model.labels) drawLabels(model, camera, q);
    window.__stats = stats;
    window.__ready = true;
  });
}

function drawLabels(model, camera, q) {
  model.group.updateMatrixWorld(true);
  for (const l of model.labels) {
    if (l.show && (q.p < l.show[0] - 1e-3 || q.p > l.show[1] + 1e-3)) continue;
    const part = model.group.getObjectByName(l.part);
    const v = new THREE.Vector3(...l.at);
    if (part) part.localToWorld(v);
    v.project(camera);
    const d = document.createElement('div');
    d.textContent = (part ? '' : '[no part] ') + l.text;
    d.style.cssText = `position:absolute;left:${((v.x + 1) / 2) * q.w}px;top:${((1 - v.y) / 2) * q.h}px;font:13px sans-serif;background:#fff;color:#000;border-left:3px solid #c00;padding:0 3px;white-space:nowrap`;
    document.body.appendChild(d);
  }
}

main().catch((e) => { console.error(e.stack || String(e)); window.__error = String(e.stack || e); });
