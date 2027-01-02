#!/usr/bin/env node
// Starts a new effect or theme that already works, ready to edit.
//   node tools/new.mjs canvas "Northern Lights"     an effect drawn with a 2D canvas: lines, dots, shapes
//   node tools/new.mjs shader "Northern Lights"     an effect drawn on the graphics chip: clouds, water, light
//   node tools/new.mjs theme "Night Market"
// Then edit the new folder, and run node tools/bump.mjs.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = process.env.TRACKER_ROOT ?? fileURLToPath(new URL('../', import.meta.url));
const [kind, name] = process.argv.slice(2);
const key = (name ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const stop = (message) => { console.error(message); process.exit(1); };
if (!['canvas', 'shader', 'theme'].includes(kind) || !key) stop('Use: node tools/new.mjs canvas|shader|theme "Name"');

const home = root + (kind === 'theme' ? 'js/themes/' : 'js/visuals/'), folder = home + key + '/';
if (existsSync(folder)) stop(`${folder} already exists.`);
const starter = (file) => readFileSync(new URL('starters/' + file, import.meta.url), 'utf8')
  .replaceAll('NAME', name.replace(/['\\]/g, '\\$&')).replaceAll('KEY', key);
const list = home + 'list.js', listed = readFileSync(list, 'utf8');

if (kind === 'theme') {
  mkdirSync(folder);
  writeFileSync(folder + 'theme.js', starter('theme.js'));
  writeFileSync(folder + 'theme.css', starter('theme.css'));
  writeFileSync(list, listed.replace(/(\{ name:[^\n]*\})\n\];/, `$1,\n  { name:'${key}' }\n];`));
} else {
  // Ids are in people's settings, so go past every one ever used instead of filling gaps.
  const ids = readdirSync(home, { withFileTypes: true }).filter((entry) => entry.isDirectory())
    .map((entry) => home + entry.name + '/visual.js').filter(existsSync)
    .map((file) => +readFileSync(file, 'utf8').match(/\bid:(\d+)/)?.[1] || 0);
  mkdirSync(folder);
  writeFileSync(folder + 'visual.js', starter(kind + '.js').replace('ID', Math.max(...ids) + 1));
  writeFileSync(list, listed.replace(/(effects:\[[\s\S]*?\})\n {2}\]/, `$1,\n    { name:'${key}' }\n  ]`));
}
if (readFileSync(list, 'utf8') === listed) stop(`Add { name:'${key}' } to ${list} yourself.`);
console.log(`Made ${folder}\nEdit it, then run: node tools/bump.mjs`);
