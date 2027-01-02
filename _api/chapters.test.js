const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chapterNumber, summarise, createChapters } = require('./src/chapters.js');

const release = (chapter, release_date, id, name = 'Group ' + id) => ({ chapter, release_date, groups: [{ group_id: id, name }] });
const reply = (body, status = 200, headers = {}) => ({ ok: status === 200, status, headers: new Headers(headers), json: async () => body });
const ask = ids => ({ query: new URLSearchParams({ ids }) });

test('reads the last chapter out of a release label', () => {
  for (const [text, value] of [['317', 317], ['312-317', 317], ['222 + Afterword (end)', 222], ['10.5', 10.5], ['c.12', 12], ['Oneshot', null], [null, null]]) {
    assert.equal(chapterNumber(text), value, String(text));
  }
});

test('keeps official and newest English chapters apart', () => {
  const result = summarise([release('317', '2026-12-30', 1), release('321', '2026-12-22', 2), release('316', '2026-12-23', 1)], new Set([1]));
  assert.deepEqual(result.official, { chapter: 317, date: '2026-12-30', group: 'Group 1' });
  assert.deepEqual(result.any, { chapter: 321, date: '2026-12-22', group: 'Group 2' });
});

test('ignores a group that stopped long ago with different numbering', () => {
  const result = summarise([release('235', '2025-02-24', 1), release('632', '2024-07-21', 2)], new Set([1]));
  assert.equal(result.any.chapter, 235);
  assert.deepEqual(summarise([], new Set()), { official: null, any: null, recent: [] });
});

test('lists the days new chapters first came out', () => {
  const now = Date.parse('2027-01-02');
  const { recent } = summarise([
    release('52', '2026-12-30', 1), release('51', '2026-12-29', 2), release('50-51', '2026-12-23', 1),
    release('44', '2026-12-16', 2), release('49', '2026-12-16', 1), release('48', '2026-12-16', 1),
    release('20', '2026-06-01', 1), release('900', '2025-01-01', 3)
  ], new Set(), now);
  assert.deepEqual(recent, [
    { date: '2026-12-16', from: 44, chapter: 49 },
    { date: '2026-12-23', from: 50, chapter: 51 },
    { date: '2026-12-30', from: 52, chapter: 52 }
  ]);
});

test('asks once, identifies itself and answers only the tracker site', async () => {
  const calls = [];
  const handler = createChapters({ gap: 0, userAgent: 'test-agent', fetch: async (url, options) => {
    calls.push([url, options]);
    return reply(url.includes('/groups/') ? { official_publisher: true } : { results: [{ record: release('5', '2026-12-30', 7) }] });
  } });
  const first = await handler(ask('n50wl4o'));
  await handler(ask('n50wl4o'));
  assert.equal(calls.length, 2);
  assert.equal(calls[0][1].headers['User-Agent'], 'test-agent');
  assert.equal(JSON.parse(calls[0][1].body).search, '50369844984');
  assert.equal(first.jsonBody.chapters.n50wl4o.official.chapter, 5);
  assert.equal(first.headers['Access-Control-Allow-Origin'], 'https://remiuko.github.io');
});

test('refuses bad or oversized requests without calling out', async () => {
  const handler = createChapters({ gap: 0, userAgent: 'x', fetch: () => assert.fail('called out') });
  for (const ids of ['', '../etc', 'N50WL4O', Array.from({ length: 11 }, (_, i) => 'abcd' + i.toString(36)).join(',')]) {
    assert.equal((await handler(ask(ids))).status, 400, ids);
  }
});

test('stops calling when told to wait and does not cache the failure', async () => {
  let calls = 0;
  const handler = createChapters({ gap: 0, userAgent: 'x', fetch: async () => { calls++; return reply({}, 429, { 'retry-after': '60' }); } });
  const result = await handler(ask('aaaa,bbbb'));
  assert.equal(calls, 1);
  assert.deepEqual(result.jsonBody.failed, ['aaaa', 'bbbb']);
  assert.ok(result.jsonBody.retryAfter > 0);
  assert.equal(result.headers['Cache-Control'], 'no-store');
});
