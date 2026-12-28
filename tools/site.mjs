// npm run site: writes the deployable site to dist/. Unlike `npm run build` it is strict:
// anything missing, misspelt (GitHub Pages minds upper and lower case) or local-only fails.
// It is served from a sub-path, so every URL must be relative.
import { rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync, copyFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { bundle, KEYS } from '../build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const fail = (list) => { console.error(`site: not deployable\n  ${[...new Set(list)].join('\n  ')}`); process.exit(1); };
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
// exact on-disk spellings, so existence checks are case-sensitive even on macOS
const walk = (dir) => (existsSync(path.join(ROOT, dir)) ? readdirSync(path.join(ROOT, dir), { withFileTypes: true }) : [])
  .flatMap((e) => (e.name === '.DS_Store' ? [] : e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));

rmSync(DIST, { recursive: true, force: true });

let built;
try { built = await bundle(); }
catch (e) { fail([`bundling failed: ${e.errors?.map((x) => `${x.location?.file}:${x.location?.line} ${x.text}`).join('; ') || e.message}`]); }
const { code, found, life } = built;
const errors = [];
for (const k of KEYS) if (!found.includes(k)) errors.push(`chapter missing: ${k}`);
if (!life) errors.push('life is off (src/walk/.life-ready or life.js)');
if (!existsSync(path.join(ROOT, 'src/walk/.look3-ready'))) errors.push('src/walk/.look3-ready is missing');

// ---- import paths in the source must match the file names exactly (Linux build)
const sources = walk('src');
const ignored = (f) => spawnSync('git', ['check-ignore', '-q', f], { cwd: ROOT }).status === 0;
for (const file of sources.filter((f) => f.endsWith('.js') && !ignored(f))) {
  for (const [, spec] of read(file).matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const target = path.posix.join(path.posix.dirname(file), spec);
    if (!sources.includes(target)) errors.push(`${file}: import '${spec}' does not match a file name`);
    // a file git ignores builds here but is not in a fresh checkout
    else if (ignored(target)) errors.push(`${file}: import '${spec}' is ignored by git (.gitignore)`);
  }
}

// ---- what goes in: pages, all pictures and 3D files (many paths are composed at run time),
// and the fonts that something actually names
const html = read('index.html'), css = read('style.css');
const texts = { 'index.html': html, 'style.css': css, 'app.js': code };
const all = walk('assets');
const named = Object.values(texts).join('\n');
const assets = all.filter((f) => !f.startsWith('assets/fonts/') || f.endsWith('.txt') || named.includes(f));
const have = new Set([...assets, 'index.html', 'style.css', 'app.js']);
const need = (f, from) => { if (!have.has(f)) errors.push(`${from}: ${f} does not exist (check upper and lower case)`); };

// ---- literal references
for (const [name, text] of Object.entries(texts)) {
  for (const m of text.matchAll(/assets\/[\w\-./]*/g)) {
    const ref = m[0];
    // "dir/" or "dir/prefix${n}" is the start of a composed path: its folder must exist
    if (ref.endsWith('/') || text[m.index + ref.length] === '$') {
      const dir = ref.slice(0, ref.lastIndexOf('/') + 1);
      if (!assets.some((f) => f.startsWith(dir))) errors.push(`${name}: folder ${dir} does not exist`);
    } else need(ref.replace(/\.+$/, ''), name);
  }
  if (/(?:\b(?:src|href)=["']|url\(\s*["']?)\/(?!\/)/.test(text)) errors.push(`${name}: root-relative URL`);
  const local = text.match(/.{0,40}(?:\blocalhost\b|127\.0\.0\.1|\/Users\/).{0,40}/);
  if (local) errors.push(`${name}: local-only string: ${local[0]}`);
}
for (const [, url] of html.matchAll(/\s(?:src|href)="([^"]*)"/g)) {
  if (url && !/^(#|data:|mailto:|tel:|https?:|\/)/.test(url)) need(url.split(/[?#]/)[0], 'index.html');
}
for (const [, url] of css.matchAll(/url\(\s*['"]?([^'")]+)/g)) {
  if (!/^(#|data:|https?:|\/)/.test(url)) need(url.split(/[?#]/)[0], 'style.css');
}

// ---- composed references, mirroring the loaders in src/walk
const src = (f) => read(`src/walk/${f}`);
const composed = (from, files) => { if (!files.length) errors.push(`tools/site.mjs: found no paths in ${from}; update the check`); files.forEach((f) => need(f, from)); };
const TEX = 'assets/3d/shared/tex/', SKY = 'assets/3d/shared/sky/', PLANTS = 'assets/3d/opening/plants/';
// materials.js: DEFS names a texture set; steel has no colour map
composed('materials.js', [...new Set([...src('materials.js').matchAll(/^\s*\w+:\s*\['(\w+)',\s*\{/gm)].map((m) => m[1]))]
  .flatMap((set) => (set === 'steel' ? ['n', 'r'] : ['d', 'n', 'r']).map((s) => `${TEX}${set}_${s}.webp`)));
// parkview: facade materials name their texture as map: 'brick_d'
composed('chapters/parkview', sources.filter((f) => /\/chapters\/parkview(\.js$|\/)/.test(f))
  .flatMap((f) => [...read(f).matchAll(/\bmap:\s*['"](\w+_[dnr])['"]/g)].map((m) => `${TEX}${m[1]}.webp`)));
// look.js: one photograph and one .hdr per sky in HOME
composed('look.js', [...(src('look.js').match(/const HOME = \{([^}]*)\}/)?.[1] ?? '').matchAll(/(\w+):/g)]
  .flatMap((m) => [`${SKY}${m[1]}.webp`, `${SKY}${m[1]}.hdr`]));
// chapters/opening/plants.js: plants.json lists the plants
need(`${PLANTS}plants.json`, 'plants.js');
if (have.has(`${PLANTS}plants.json`)) {
  composed('plants.json', [`${PLANTS}tree.webp`, ...Object.keys(JSON.parse(read(`${PLANTS}plants.json`))).flatMap((n) => [`${PLANTS}${n}.webp`, `${PLANTS}${n}.bin`])]);
}
// chapters/visual.js: assets/img/m<n>.webp, n is the first value of every PICTURES entry
composed('chapters/visual.js', [...(src('chapters/visual.js').match(/const PICTURES = \[\n([\s\S]*?)\n\];/)?.[1] ?? '').matchAll(/^\s*\[(\d+),/gm)]
  .map((m) => `assets/img/m${m[1]}.webp`));

if (errors.length) fail(errors);

// ---- write
for (const f of assets) {
  mkdirSync(path.dirname(path.join(DIST, f)), { recursive: true });
  copyFileSync(path.join(ROOT, f), path.join(DIST, f));
}
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);
let page = html;
for (const [name, text] of [['style.css', css], ['app.js', code]]) {
  const link = new RegExp(`((?:src|href)=")${name.replace('.', '\\.')}(\\?[^"]*)?"`);
  if (!link.test(page)) fail([`index.html does not link ${name}`]);
  page = page.replace(link, `$1${name}?v=${hash(text)}"`);
  writeFileSync(path.join(DIST, name), text);
}
writeFileSync(path.join(DIST, 'index.html'), page);

const sizes = walk('dist').map((f) => [f, statSync(path.join(ROOT, f)).size]).sort((a, b) => b[1] - a[1]);
const kb = (n) => `${(n / 1024).toFixed(0).padStart(6)} kB`;
console.log(`dist/: ${sizes.length} files, ${(sizes.reduce((n, [, s]) => n + s, 0) / 1048576).toFixed(1)} MB. Ten largest:`);
for (const [f, s] of sizes.slice(0, 10)) console.log(`${kb(s)}  ${f}`);
