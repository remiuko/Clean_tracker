import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthCells, releaseDays, shiftMonth } from '../js/screens/calendar/calendar.js';

test('months start on Monday and fill whole weeks', () => {
  const january = monthCells('2027-01');
  assert.equal(january.indexOf('2027-01-01'), 4); // a Friday
  assert.equal(january.length, 35);
  assert.equal(january.at(-1), '2027-01-31');
  assert.ok(monthCells('2028-02').includes('2028-02-29'));
});

test('moves across years', () => {
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
});

test('groups by day, with unread titles first', () => {
  const days = releaseDays([{ title: 'A', al: 1, read: 5 }, { title: 'B', al: 2, read: '' }, { title: 'C', al: 3 }],
    { 1: [['2027-01-01', 5, 5]], 2: [['2026-12-30', 3, 4], ['2027-01-01', 5, 5]] });
  assert.deepEqual(days.get('2027-01-01').map((x) => [x.m.title, x.done]), [['B', false], ['A', true]]);
  assert.equal(days.get('2026-12-30').length, 1);
});
