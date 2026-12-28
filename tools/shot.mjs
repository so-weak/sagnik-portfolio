#!/usr/bin/env node
// Screenshots of one model (--scene) or of the real page (--page). Safe to run concurrently.
//   node tools/shot.mjs --scene twin --p 0.33 [--enter 1] [--exit 0] [--theme blueprint]
//        [--intro 1] [--side right|left] [--labels] [--w 1440 --h 900] --out /path.png
//   node tools/shot.mjs --page --section project-twin --beat 1 [--w --h] [--full] --out x.png
import { build } from 'esbuild';
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) continue;
  const k = argv[i].slice(2);
  args[k] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
}
const num = (k, d) => (args[k] === undefined ? d : Number(args[k]));
const w = num('w', 1440), h = num('h', 900);
const out = path.resolve(args.out || path.join(os.tmpdir(), 'shot.png'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shot-'));

export function executablePath() {
  try { if (fs.existsSync(chromium.executablePath())) return undefined; } catch {}
  const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  const dirs = fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => b.split('-')[1] - a.split('-')[1]);
  for (const d of dirs) {
    for (const rel of [
      'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
      'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
    ]) {
      const p = path.join(cache, d, rel);
      if (fs.existsSync(p)) return p;
    }
  }
  return undefined;
}

const browserArgs = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--allow-file-access-from-files'];

let browser, server, failed = false;
const logs = [];
try {
  let url;
  const params = {
    scene: args.scene, p: num('p', 0), enter: num('enter', 1), exit: num('exit', 0), intro: num('intro', 1),
    theme: args.theme || { twin: 'blueprint', technical: 'blueprint', visual: 'umber', contact: 'red' }[args.scene] || 'vellum',
    side: args.side || null, labels: !!args.labels, time: num('time', 0), w, h, dpr: num('dpr', 1), wait: num('wait', 500),
  };
  if (!args.page) {
    if (!args.scene) throw new Error('--scene <key> or --page required');
    const model = args.model ? path.resolve(args.model) : path.join(root, 'src/models', `${args.scene}.js`);
    await build({
      entryPoints: [path.join(root, 'src/dev/shot-entry.js')], bundle: true, format: 'iife', outfile: path.join(tmp, 'shot.js'),
      logLevel: 'error', nodePaths: [path.join(root, 'node_modules')],
      plugins: [{ name: 'model', setup(b) { b.onResolve({ filter: /^virtual:model$/ }, () => ({ path: model })); } }],
    });
    fs.writeFileSync(path.join(tmp, 'index.html'),
      `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden}canvas{width:${w}px;height:${h}px;display:block}</style>` +
      `<canvas id="c"></canvas><script>window.__params=${JSON.stringify(params)}</script><script src="shot.js"></script>`);
    url = 'file://' + path.join(tmp, 'index.html');
  } else {
    // serve the project, with a freshly bundled app.js so nothing in the folder is touched
    await build({
      entryPoints: [path.join(root, 'src/main.js')], bundle: true, format: 'iife', outfile: path.join(tmp, 'app.js'), logLevel: 'error',
    });
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.svg': 'image/svg+xml' };
    server = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p === '/') p = '/index.html';
      if (p === '/favicon.ico') { res.writeHead(204); return res.end(); }
      const file = p === '/app.js' ? path.join(tmp, 'app.js') : path.join(root, p);
      if (!file.startsWith(root) && !file.startsWith(tmp)) { res.writeHead(403); return res.end(); }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    url = `http://127.0.0.1:${server.address().port}/index.html`;
  }

  browser = await chromium.launch({ executablePath: executablePath(), args: browserArgs });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: params.dpr, reducedMotion: args.reduced ? 'reduce' : 'no-preference' });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => logs.push(`[requestfailed] ${r.url()}`));
  await page.goto(url);
  if (!args.page) {
    await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 30000 });
    const err = await page.evaluate(() => window.__error);
    if (err) throw new Error(err);
    console.log(JSON.stringify(await page.evaluate(() => window.__stats)));
  } else {
    await page.waitForTimeout(700);
    if (args.section) {
      const ok = await page.evaluate(({ section, beat }) => {
        const s = document.getElementById(section);
        if (!s) return false;
        const b = s.querySelectorAll('.beat')[beat] || s;
        const r = b.getBoundingClientRect();
        const y = r.top + scrollY + Math.min(r.height, innerHeight) / 2 - innerHeight / 2;
        window.scrollTo({ top: y, behavior: 'instant' });
        return true;
      }, { section: args.section, beat: num('beat', 0) });
      if (!ok) logs.push(`[shot] no section #${args.section}`);
    }
    if (args.y !== undefined) await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), num('y', 0));
    await page.waitForTimeout(num('wait', 2200));
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out, fullPage: !!args.full });
  console.log(out);
} catch (e) {
  failed = true;
  console.error(e.message || e);
} finally {
  await browser?.close();
  server?.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  if (logs.length) console.log(logs.slice(0, 30).join('\n'));
  process.exit(failed ? 1 : 0);
}
