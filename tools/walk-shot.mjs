// One browser run of one chapter (or the real page), written as one tiled image.
//   node tools/walk-shot.mjs --chapter parkview --p 0,.1,.2 --tile out.jpg [--w 1440 --h 900]
//   node tools/walk-shot.mjs --chapter stubA,stubB --p .95,1,1.05     (p counts on: 1.05 = .05 of the second)
//   node tools/walk-shot.mjs --page --scroll 0,.1,.5 --tile out.jpg
//   node tools/walk-shot.mjs --page --at opening:.5,parkview:0 --tile out.jpg
//   node tools/walk-shot.mjs --cuts [1,2] --tile out.jpg     five frames across every cut (or the numbered ones, from 0)
//   extra: --bare (hide the page text), --life off|all|<seed> (default off), --cols n, --cell px, --reduced
import { chromium } from 'playwright';
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { bundle } from '../build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) args[a.slice(2)] = process.argv[i + 1]?.startsWith('--') || i + 1 >= process.argv.length ? true : process.argv[++i];
}
const W = +(args.w || 1440), H = +(args.h || 900);
const list = (s) => String(s).split(',').filter((x) => x !== '');
if (args.cuts) args.page = true;
if (!args.chapter && !args.page) { console.error('need --chapter <key> or --page'); process.exit(1); }
const chapters = args.page ? [] : list(args.chapter);
for (const c of chapters) if (!c.startsWith('stub') && !existsSync(path.join(ROOT, 'src/walk/chapters', `${c}.js`))) { console.error(`no src/walk/chapters/${c}.js`); process.exit(1); }

// ---- at most two browsers at once
const LOCK = path.join(os.tmpdir(), 'walk-shot-locks');
mkdirSync(LOCK, { recursive: true });
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
let slot = null;
const release = () => { if (slot) rmSync(slot, { recursive: true, force: true }); slot = null; };
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { release(); process.exit(1); });
process.on('exit', release);
for (let waited = 0; !slot; waited++) {
  for (const n of [0, 1]) {
    const dir = path.join(LOCK, `slot${n}`);
    try { mkdirSync(dir); writeFileSync(path.join(dir, 'pid'), String(process.pid)); slot = dir; break; }
    catch {
      let pid = 0;
      try { pid = +readFileSync(path.join(dir, 'pid'), 'utf8'); } catch { /* being written */ }
      if (pid && !alive(pid)) rmSync(dir, { recursive: true, force: true });
    }
  }
  if (!slot) { if (waited > 600) { console.error('no browser slot after 10 minutes'); process.exit(1); } await new Promise((r) => setTimeout(r, 1000)); }
}

// ---- bundle for this run only, served from memory under the project root
let code, html = null;
try {
  if (args.page) code = (await bundle()).code;
  else {
    const stubs = chapters.filter((c) => c.startsWith('stub'));
    const entry = `
      import { startEngine } from './engine.js';
      import { createLook, look3 } from 'virtual:look';
      import { createMats } from 'virtual:materials';
      import { createLife } from 'virtual:life';
      ${chapters.filter((c) => !c.startsWith('stub')).map((c) => `import ${c} from './chapters/${c}.js';`).join('\n')}
      ${stubs.length ? `import { ${stubs.join(', ')} } from './dev.js';` : ''}
      const loaders = { ${chapters.map((c) => `${c}: async () => ({ default: ${c} })`).join(', ')} };
      startEngine({ canvas: document.getElementById('world'), keys: ${JSON.stringify(chapters)}, loaders, createLook, createMats, createLife, look3, sections: false });
    `;
    code = (await bundle({ stdin: entry, minify: false })).code;
    html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="style.css"><style>html,body{margin:0;height:100%;overflow:hidden;background:#000}canvas{position:fixed;inset:0;width:100vw;height:100vh;display:block}</style><body><canvas id="world"></canvas><script src="__walk__.js"></script>`;
  }
} catch (e) {
  console.error(e.errors?.map((x) => `${x.location?.file}:${x.location?.line} ${x.text}`).join('\n') || e.message);
  process.exit(1);
}

const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
const exe = [
  'chromium-1226/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  'chromium-1226/chrome-mac/Chromium.app/Contents/MacOS/Chromium',
].map((p) => path.join(cache, p)).find(existsSync);

const work = path.join(os.tmpdir(), `walk-shot-${process.pid}`);
mkdirSync(work, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] });
const errors = [];
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, reducedMotion: args.reduced ? 'reduce' : 'no-preference' });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`.slice(0, 400)); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.stack || e.message}`.slice(0, 600)));
  page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  const BASE = 'http://127.0.0.1:8787/';
  const q = `?shaders&life=${args.life === true ? 'all' : args.life || 'off'}`;
  if (args.page) await page.route('**/app.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: code }));
  else {
    await page.route('**/__walk__.html*', (r) => r.fulfill({ contentType: 'text/html', body: html }));
    await page.route('**/__walk__.js', (r) => r.fulfill({ contentType: 'text/javascript', body: code }));
  }
  await page.goto(`${BASE}${args.page ? 'index.html' : '__walk__.html'}${q}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__walk, null, { timeout: 60000 });
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  // --cuts looks at the pictures, not the text (--bare does the same for any page run)
  if (args.cuts || args.bare) await page.addStyleTag({ content: 'body > :not(canvas):not(#__label){visibility:hidden!important}' });
  const t0 = Date.now();
  await page.evaluate(() => window.__walk.build());
  const state = await page.evaluate(() => window.__walk.state());
  console.log(`built in ${((Date.now() - t0) / 1000).toFixed(1)} s: ${state.map((s) => `${s.key}${s.mist ? '(mist)' : ''} ${s.ms}ms`).join(', ')}`);

  let shots;
  if (args.cuts) {
    const which = args.cuts === true ? state.slice(1).map((_, i) => i) : list(args.cuts).map(Number);
    shots = which.flatMap((i) => [0, 0.25, 0.5, 0.75, 1].map((u) => ({ cut: i, u, label: `${state[i].key}>${state[i + 1].key} ${u}` })));
    args.cols = args.cols || 5; args.cell = args.cell || (W < H ? 260 : 420);
  } else if (args.page && args.scroll !== undefined) shots = list(args.scroll).map((f) => ({ f: +f, label: `scroll ${f}` }));
  else if (args.at) shots = list(args.at).map((s) => { const [k, p] = s.split(':'); return { key: k, p: +p, label: s }; });
  else shots = list(args.p ?? '0,.15,.3,.45,.6,.75,.9,1').map((v) => {
    const i = Math.min(Math.max(chapters.length, 1) - 1, Math.floor(+v));
    return { i, p: +v - i, label: `${chapters[i] || ''} ${(+v - i).toFixed(3)}` };
  });

  let n = 0;
  for (const s of shots) {
    const r = await page.evaluate(async (s) => {
      const w = window.__walk;
      const info = s.cut !== undefined ? await w.seekCut(s.cut, s.u) : s.f !== undefined ? await w.seekScroll(s.f) : await w.seekChapter(s.key ? w.keys.indexOf(s.key) : s.i, s.p);
      await new Promise((res) => setTimeout(res, document.getElementById('top') ? 500 : 80));
      const ms = w.bench(15);
      return { ...w.info(), ms, luma: w.luma() };
    }, s);
    console.log(`${s.label.padEnd(20)} calls ${String(r.calls).padStart(4)}  tris ${(r.tris / 1000).toFixed(0).padStart(4)}k  frame ${r.ms.toFixed(1).padStart(5)} ms  cam ${r.pos.map((v) => v.toFixed(2))} fov ${r.fov.toFixed(0)}  luma ${r.luma.toFixed(0)}`);
    await page.evaluate((t) => {
      let d = document.getElementById('__label');
      if (!d) { d = document.createElement('div'); d.id = '__label'; d.style.cssText = 'position:fixed;right:8px;top:8px;z-index:99999;font:14px monospace;color:#fff;background:#000b;padding:2px 7px'; document.body.appendChild(d); }
      d.textContent = t;
    }, s.label);
    await page.screenshot({ path: path.join(work, `f${String(n++).padStart(3, '0')}.png`) });
  }

  const out = path.resolve(args.tile === true || !args.tile ? 'walk-shot.jpg' : args.tile);
  mkdirSync(path.dirname(out), { recursive: true });
  const narrow = W < H;
  const cols = Math.min(+(args.cols || (narrow ? 4 : 2)), n);
  const cell = +(args.cell || (narrow ? Math.min(390, W) : Math.min(720, W)));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(work, 'f%03d.png'), '-vf', `scale=${cell}:-2,tile=${cols}x${Math.ceil(n / cols)}:padding=4:color=white`, '-frames:v', '1', '-q:v', '3', out]);
  console.log(`tile: ${out} (${n} frames)`);
} catch (e) {
  failed = true;
  console.error(e.message);
} finally {
  await browser.close();
  rmSync(work, { recursive: true, force: true });
  release();
}
const uniq = [...new Set(errors)];
console.log(uniq.length ? `console (${uniq.length}):\n${uniq.slice(0, 30).join('\n')}` : 'console: clean');
process.exit(failed ? 1 : 0);
