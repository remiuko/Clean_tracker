// Three-way library merge, run from the production script without a browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const context = vm.createContext({});
vm.runInContext(readFileSync(new URL('../js/core/library-merge.js', import.meta.url), 'utf8'), context);
const plain = value => JSON.parse(JSON.stringify(value));
const merge = (...sides) => plain(context.mergeLibrary(...sides.map(plain)).map(entry => entry.value));
const title = (name, added, more = {}) => ({ title: name, added, read: 1, updated: added, reviews: [], ...more });
const names = rows => rows.map(row => row.title);
const A = title('A', 1), B = title('B', 2), C = title('C', 3);

test('keeps edits to different titles', () => {
  const rows = merge([A, B], [{ ...A, read: 5 }, B], [A, { ...B, read: 7 }]);
  assert.deepEqual(rows.map(row => row.read), [5, 7]);
});
test('keeps different fields of one title, and the newest date', () => {
  const [row] = merge([A], [{ ...A, read: 5, updated: 10 }], [{ ...A, genre: 'Action', updated: 20 }]);
  assert.deepEqual([row.read, row.genre, row.updated], [5, 'Action', 20]);
});
test('the saving tab wins when both change one field', () => {
  assert.equal(merge([A], [{ ...A, read: 5 }], [{ ...A, read: 7 }])[0].read, 5);
});
test('keeps additions from both sides, and adds a shared one once', () => {
  assert.deepEqual(names(merge([A], [A, B], [A, C])).sort(), ['A', 'B', 'C']);
  assert.deepEqual(names(merge([A], [A, B], [A, B])), ['A', 'B']);
});
test('applies a deletion, but keeps a title the other side edited', () => {
  assert.deepEqual(names(merge([A, B], [B], [A, B])), ['B']);
  assert.deepEqual(names(merge([A, B], [A, B], [B])), ['B']);
  assert.deepEqual(merge([A, B], [B], [{ ...A, read: 9 }, B])[0].read, 9);
  assert.deepEqual(merge([A, B], [{ ...A, read: 9 }, B], [B])[0].read, 9);
});
test('follows a rename', () => {
  const rows = merge([A, B], [{ ...A, title: 'Z' }, B], [{ ...A, read: 9 }, B]);
  assert.deepEqual([rows.length, rows[0].title, rows[0].read], [2, 'Z', 9]);
});
test('keeps a new order from either side and places additions beside their neighbour', () => {
  assert.deepEqual(names(merge([A, B], [B, A], [A, C, B])), ['B', 'A', 'C']);
  assert.deepEqual(names(merge([A, B], [A, C, B], [B, A])), ['B', 'A', 'C']);
});
test('an edit in this tab does not hide a new order from the other', () => {
  const rows = merge([A, B, C], [{ ...A, read: 5 }, B, C], [C, B, A]);
  assert.deepEqual(names(rows), ['C', 'B', 'A']);
  assert.equal(rows[2].read, 5);
});
test('keeps two notes saved at the same moment', () => {
  const base = { ...A, journal: [{ t: 5, text: 'x' }, { t: 5, text: 'y' }] };
  const [row] = merge([base], [{ ...base, journal: [...base.journal, { t: 6, text: 'z' }] }], [{ ...base, journal: [] }]);
  assert.deepEqual(row.journal.map(x => x.text), ['z']);
  const [both] = merge([base], [{ ...base, journal: [...base.journal, { t: 6, text: 'z' }] }],
    [{ ...base, journal: [{ t: 4, text: 'w' }, ...base.journal] }]);
  assert.deepEqual(both.journal.map(x => x.text).sort(), ['w', 'x', 'y', 'z']);
});
test('handles titles that share a name and date', () => {
  const twin = { ...A, read: 2 };
  const rows = merge([A, twin], [A, { ...twin, read: 3 }], [{ ...A, genre: 'Drama' }, twin]);
  assert.deepEqual(rows.map(row => [row.read, row.genre]), [[1, 'Drama'], [3, undefined]]);
});
test('combines reviews and notes instead of choosing a side', () => {
  const r = (id, text) => ({ id, t: 1, text });
  const base = { ...A, reviews: [r('1', 'one'), r('2', 'two')], journal: [] };
  const [row] = merge([base],
    [{ ...base, reviews: [r('1', 'mine'), r('3', 'three')], journal: [{ t: 5, text: 'x' }] }],
    [{ ...base, reviews: [r('1', 'theirs'), r('2', 'two'), r('4', 'four')], journal: [{ t: 6, text: 'y' }] }]);
  assert.deepEqual(row.reviews.map(x => x.text).sort(), ['four', 'mine', 'theirs', 'three']);
  assert.deepEqual(row.journal.map(x => x.text).sort(), ['x', 'y']);
});
test('combines images added on both sides', () => {
  const base = { ...A, gallery: 'a,b' };
  const [row] = merge([base], [{ ...base, gallery: 'b,c' }], [{ ...base, gallery: 'a,b,d' }]);
  assert.deepEqual(row.gallery.split(',').sort(), ['b', 'c', 'd']);
});
test('gives each title an ID that never depends on its position or name', () => {
  const rows = plain([A, B, { ...B, title: 'Twin' }, { title: 'Undated' }]);
  assert.equal(context.assignIds(rows), true);
  assert.deepEqual(rows.map(row => row.id), ['a1', 'a2:B', 'a2:Twin', 'tUndated']);
  assert.equal(context.assignIds(rows), false);
  rows[0].title = 'Renamed';
  rows.push({ ...rows[0], title: 'Copy', added: 9 }, { ...rows[3] });
  assert.equal(context.assignIds(rows), true);
  assert.deepEqual(rows.map(row => row.id), ['a1', 'a2:B', 'a2:Twin', 'tUndated', 'a9', 'tUndated~']);
});
test('matches titles by ID, and keeps IDs a tab with an older version dropped', () => {
  const a = { ...A, id: 'a1' }, b = { ...B, id: 'a2' };
  const [row, ...rest] = merge([a, b], [{ ...a, title: 'Z', added: 5 }, b], [{ ...a, read: 9 }, b]);
  assert.deepEqual([row.title, row.read, row.id, rest.length], ['Z', 9, 'a1', 1]);
  const kept = merge([a, b], [a, { ...b, read: 4 }], [{ ...A, read: 3, id: '' }, { ...B, id: '' }]);
  assert.deepEqual(kept.map(r => [r.id, r.read]), [['a1', 3], ['a2', 4]]);
  assert.deepEqual(names(merge([a, b], [b], [{ ...A, id: '' }, { ...B, id: '' }])), ['B']);
});
