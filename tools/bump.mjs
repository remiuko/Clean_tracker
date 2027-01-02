#!/usr/bin/env node
// Sets every version number a change needs: VER in sw.js, the ?v= of each changed file wherever it is loaded,
// and the version in js/visuals/list.js and js/themes/list.js. Run it after editing: node tools/bump.mjs
// It compares with origin/main, and is safe to run again.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const lines = (text) => text.split('\0').filter(Boolean);
const FOLDERS = { 'js/visuals/': 'VISUALS_VERSION', 'js/themes/': 'THEMES_VERSION' };

const base = git('merge-base', process.argv[2] ?? 'origin/main', 'HEAD').trim();
const files = new Set(lines(git('ls-files', '--cached', '--others', '--exclude-standard', '-z')));
const text = new Map();
for (const file of files)
  if (['index.html', 'sw.js'].includes(file) || (/^(js|css)\/.*\.(js|css)$/.test(file) && !file.includes('/vendor/')))
    try { text.set(file, readFileSync(root + file, 'utf8')); } catch { files.delete(file); }

const before = new Map();
for (const file of text.keys())
  try { before.set(file, git('show', `${base}:${file}`)); } catch { /* new file */ }
const VER = /clean-shelf-v(\d+)/;
const next = +before.get('sw.js').match(VER)[1] + 1;
const pictures = new Set(lines(git('diff', '--name-only', '-z', base)).filter((file) => /^assets\//.test(file)));
const edited = (file) => pictures.has(file) || (text.has(file) && text.get(file) !== before.get(file));
// Files in these folders share one version, so one edit counts for all of them.
const moved = (folder) => [...text.keys()].some((file) => file.startsWith(folder) && edited(file));
const changed = (file) => edited(file) || Object.keys(FOLDERS).some((folder) => file.startsWith(folder) && moved(folder));

// Changing a number changes the file that holds it, so go round until nothing moves.
for (let again = true; again;) {
  again = false;
  const set = (file, value) => { if (text.get(file) !== value) { text.set(file, value); again = true; } };
  for (const [folder, name] of Object.entries(FOLDERS))
    if (moved(folder))
      set(folder + 'list.js', text.get(folder + 'list.js').replace(new RegExp(`(const ${name}=)\\d+`), `$1${next}`));
  for (const [source, code] of text)
    set(source, code.replace(/(["'`(])([^"'`()\s:]+\.(?:js|css|json|webp|png|svg))\?v=\d+/g, (all, quote, url) => {
      // Imports are relative to the script. Page and worker addresses are relative to the root.
      const target = [posix.dirname(source), ''].map((dir) => posix.normalize(posix.join(dir, url))).find((f) => files.has(f));
      return target && changed(target) ? `${quote}${url}?v=${next}` : all;
    }));
}
if ([...text.keys()].some(changed)) text.set('sw.js', text.get('sw.js').replace(VER, `clean-shelf-v${next}`));
for (const [file, code] of text)
  if (code !== readFileSync(root + file, 'utf8')) { writeFileSync(root + file, code); console.log('updated', file); }
console.log(`Version ${text.get('sw.js').match(VER)[1]}`);
