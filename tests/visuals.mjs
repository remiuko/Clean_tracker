// Checks every effect and background in js/visuals without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

/** Loads the list and each visual the way the page does. */
function load() {
  const errors = [], page = { document: { write() {} }, console: { error: (e) => errors.push(e) } };
  page.self = page;
  const context = createContext(page);
  const run = (path) => {
    page.document.currentScript = { src: 'https://example.test/' + path };
    runInContext(read(path), context, { filename: path });
  };
  run('js/visuals/list.js');
  run('js/visuals/engine/registry.js');
  const get = (code) => runInContext(code, context);
  for (const path of get('visualScripts()')) if (path.includes('/visual.js')) run(path.split('?')[0]);
  return { errors, list: get('Object.values(VISUALS_LIST).flat()'), all: get('VISUALS.all()'), scripts: get('visualScripts(true)'), VISUALS: get('VISUALS') };
}

const { errors, list, all, scripts, VISUALS } = load();

test('the list and the folders match', () => {
  const folders = readdirSync(new URL('js/visuals', root), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'engine').map((entry) => entry.name);
  assert.deepEqual([...list].map((v) => v.name).sort(), folders.sort());
  for (const path of scripts) assert.ok(existsSync(new URL(path.split('?')[0], root)), `${path} does not exist`);
});

test('every visual is complete and has its own id', () => {
  assert.deepEqual(errors, []);
  assert.equal(all.length, list.length);
  for (const v of all) {
    assert.ok(Number.isInteger(v.id) && v.id > 0, `${v.name}: id must be a whole number`);
    for (const key of ['label', 'icon', 'fallback']) assert.ok(v[key], `${v.name}: ${key} is missing`);
    assert.ok(v.sliders?.speed && v.sliders?.amount, `${v.name}: name both sliders`);
    assert.equal(['canvas', 'shader', 'landscape', 'engine'].filter((kind) => v[kind]).length, 1,
      `${v.name}: use one of canvas, shader, landscape or engine`);
    const { standard, high, limit } = VISUALS.detail(v.id);
    assert.ok(standard > 0 && high >= standard && limit > 0, `${v.name}: detail is incomplete`);
    if (v.canvas) assert.ok(v.canvas.draw && v.canvas.lights, `${v.name}: canvas needs draw and lights`);
    if (v.engine) assert.ok(v.engine.sync && v.engine.stop, `${v.name}: engine needs sync and stop`);
  }
});

test('every picture a visual names exists', () => {
  for (const v of all) {
    const files = [...v.fallback.matchAll(/url\("(js\/[^"]+)"\)/g)].map((m) => m[1]);
    if (v.shader?.texture) files.push(v.folder + v.shader.texture);
    for (const [, file] of Object.values(v.landscape?.presets ?? {})) files.push(v.folder + file);
    for (const key of ['grade', 'worker']) if (v.landscape?.[key]) files.push(v.folder + v.landscape[key]);
    for (const file of files) assert.ok(existsSync(new URL(file, root)), `${v.name}: ${file} does not exist`);
  }
});

test('something can be shown offline', () => {
  assert.ok(VISUALS.get(VISUALS.offline) && !VISUALS.get(VISUALS.offline).artwork);
});
