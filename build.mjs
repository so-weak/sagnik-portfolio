// npm run build: bundles src/walk/main.js to app.js. Only chapters that exist and compile are
// wired in; the rest walk as mist. `npm run watch` rebuilds when anything under src changes.
import * as esbuild from 'esbuild';
import { existsSync, watch, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const WALK = path.join(ROOT, 'src/walk');
export const KEYS = ['opening', 'parkview', 'babylon', 'technical', 'hiraeth', 'visual', 'twin', 'about', 'contact'];

const why = (e) => e.errors?.map((x) => `${x.location?.file}:${x.location?.line} ${x.text}`).join('\n') || e.message;
async function compiles(file) {
  if (!existsSync(file)) return false;
  try { await esbuild.build({ entryPoints: [file], bundle: true, write: false, format: 'esm', logLevel: 'silent' }); return true; }
  catch (e) { console.warn(`! left out ${path.relative(ROOT, file)}: ${why(e)}`); return false; }
}

export async function bundle({ stdin, minify = true } = {}) {
  const look = await compiles(path.join(WALK, 'look.js'));
  const mats = await compiles(path.join(WALK, 'materials.js'));
  const life = existsSync(path.join(WALK, '.life-ready')) && await compiles(path.join(WALK, 'life.js'));
  const found = [];
  for (const k of KEYS) if (await compiles(path.join(WALK, 'chapters', `${k}.js`))) found.push(k);
  if (!look || !mats) throw new Error('look.js / materials.js do not compile');
  const virtual = {
    name: 'walk-virtual',
    setup(b) {
      b.onResolve({ filter: /^virtual:/ }, (a) => ({ path: a.path.slice(8), namespace: 'walk' }));
      b.onLoad({ filter: /.*/, namespace: 'walk' }, (a) => {
        const contents = {
          chapters: `export default {${found.map((k) => `${k}: () => import('./chapters/${k}.js')`).join(',')}};`,
          look: `export { createLook } from './look.js';\nexport const look3 = ${existsSync(path.join(WALK, '.look3-ready'))};`,
          materials: "export { createMats } from './materials.js';",
          life: life ? "export { createLife } from './life.js';" : "export { createStandInLife as createLife } from './dev.js';",
        }[a.path];
        return { contents, resolveDir: WALK, loader: 'js' };
      });
    },
  };
  const out = await esbuild.build({
    ...(stdin ? { stdin: { contents: stdin, resolveDir: WALK, loader: 'js' } } : { entryPoints: [path.join(WALK, 'main.js')] }),
    bundle: true, format: 'iife', minify, write: false, plugins: [virtual], logLevel: 'silent', target: 'es2022',
  });
  return { code: out.outputFiles[0].text, found, life };
}

async function build() {
  try {
    const { code, found, life } = await bundle();
    writeFileSync(path.join(ROOT, '.app.js.tmp'), code);
    renameSync(path.join(ROOT, '.app.js.tmp'), path.join(ROOT, 'app.js'));
    console.log(`${new Date().toTimeString().slice(0, 8)} app.js ${(code.length / 1024).toFixed(0)} kB  life:${life ? 'yes' : 'stand-in'}  chapters: ${found.join(' ') || 'none'}`);
  } catch (e) {
    console.error('build failed, app.js left as it was:', why(e));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await build();
  if (process.argv.includes('--watch')) {
    let timer, busy = false, again = false;
    const run = async () => {
      if (busy) { again = true; return; }
      busy = true;
      await build();
      busy = false;
      if (again) { again = false; run(); }
    };
    watch(path.join(ROOT, 'src'), { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(run, 700); });
  }
}
