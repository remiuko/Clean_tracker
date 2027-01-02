import { test } from 'node:test';
import assert from 'node:assert/strict';
import { busyDay, byDay, describe, heat, yearCells } from '../js/screens/activity/activity.js';

test('the year runs from a Monday to today', () => {
  const cells = yearCells('2027-01-02');
  assert.equal(cells.length, 370); // 52 whole weeks, then Monday to Saturday
  assert.equal(cells[0], '2025-12-29');
  assert.equal(cells.at(-1), '2027-01-02');
  assert.equal(new Set(cells).size, cells.length);
});
test('days and entries come newest first', () => {
  const at = (...args) => new Date(2027, 0, ...args).getTime();
  const days = byDay([{ id: 'a', t: at(1, 9) }, { id: 'b', t: at(2, 8) }, { id: 'c', t: at(1, 23, 59) }]);
  assert.deepEqual([...days].map(([key, rows]) => [key, rows.map((r) => r.id).join('')]), [['2027-01-02', 'b'], ['2027-01-01', 'ca']]);
});
test('describes each kind, and shades days by how busy they were', () => {
  assert.equal(describe({ k: 'read', a: 10, b: 15 }), 'Read chapters 11–15');
  assert.equal(describe({ k: 'read', a: 10, b: 11 }), 'Read chapter 11');
  assert.equal(describe({ k: 'status', a: 'Reading', b: 'Completed' }), 'Finished');
  assert.deepEqual([0, 1, 20, 40].map((n) => heat(n, 40)), [0, 1, 2, 4]);
  assert.equal(busyDay([undefined, 0, 3, 1, 2, 3, 2, 1, 2, 3, 2, 3, 90]), 3);
});
