// The agreed sync rules (two devices, one shared library), run from the production scripts without a browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const context = vm.createContext({});
for (const file of ['core/library-merge.js', 'core/shared-data.js', 'screens/sync/combine.js'])
  vm.runInContext(readFileSync(new URL('../js/' + file, import.meta.url), 'utf8'), context);
const plain = (value) => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const DAY = 864e5, NOW = 400 * DAY;
const title = (id, more = {}) => ({ id, title: id.toUpperCase(), added: 1, updated: 1, read: 10, status: 'Reading', cover: '', gallery: '', desc: '', latest: '', reviews: [], journal: [], reviewDraft: null, ...more });
const state = (titles, { data = {}, ...more } = {}) => ({ titles, when: {}, order: 0, pictures: {}, recover: [], ...more,
  data: { trackers: [], collections: [], views: [], name: '', showcase: [], saves: [], duels: { log: [], reset: 0 }, reading: { devices: {}, since: 0 }, ...data } });
const combine = (base, mine, theirs, options = {}) => plain(context.combineSync(plain(base) ?? null, plain(mine), plain(theirs), { now: NOW, device: 'me', ...options }));
const A = title('a'), B = title('b'), C = title('c');
const person = (t) => [t, t], auto = (t, before = 0) => [t, before];
const row = (result, id) => result.doc.titles.find((m) => m.id === id);
const ids = (result) => result.doc.titles.map((m) => m.id);
const found = (result, kind) => result.doc.recover.filter((r) => r.kind === kind);

test('different details changed on each device are both kept', () => {
  const r = combine(state([A]), state([{ ...A, read: 12 }]), state([{ ...A, status: 'Completed', title: 'New' }]));
  assert.deepEqual([row(r, 'a').read, row(r, 'a').status, row(r, 'a').title], [12, 'Completed', 'New']);
  assert.equal(r.doc.recover.length, 0);
});
test('the higher chapter wins, and lowering on one device works', () => {
  assert.equal(row(combine(state([A]), state([{ ...A, read: 12 }]), state([{ ...A, read: 15 }])), 'a').read, 15);
  assert.equal(row(combine(state([A]), state([{ ...A, read: 15 }]), state([{ ...A, read: 12 }])), 'a').read, 15);
  assert.equal(row(combine(state([A]), state([{ ...A, read: 3 }]), state([A])), 'a').read, 3);
});
test('the newest edit of one detail wins, and the other can be recovered', () => {
  const mine = state([{ ...A, status: 'Dropped' }], { when: { a: { status: person(50) } } });
  const theirs = state([{ ...A, status: 'Completed' }], { when: { a: { status: person(60) } } });
  let r = combine(state([A]), mine, theirs);
  assert.equal(row(r, 'a').status, 'Completed');
  assert.deepEqual([found(r, 'field')[0].value, found(r, 'field')[0].field, found(r, 'field')[0].title], ['Dropped', 'status', 'a']);
  r = combine(state([A]), theirs, mine);
  assert.equal(row(r, 'a').status, 'Completed');
  assert.equal(found(r, 'field')[0].value, 'Dropped');
  assert.deepEqual(r.doc.when.a.status, [60, 60]);
});
test('a deletion reaches the other device and can be recovered', () => {
  let r = combine(state([A, B]), state([B]), state([A, B]));
  assert.deepEqual(ids(r), ['b']);
  assert.equal(r.deleting, 1);
  assert.deepEqual(found(r, 'title')[0].value, A);
  r = combine(state([A, B]), state([A, B]), state([B]));
  assert.deepEqual(ids(r), ['b']);
  assert.equal(r.deleting, 0);
  assert.equal(found(r, 'title').length, 1);
});
test('an edit by the person beats a deletion, an AniList update does not', () => {
  const edited = (stamp) => state([{ ...A, latest: 40 }, B], { when: { a: { latest: stamp } } });
  assert.deepEqual(ids(combine(state([A, B]), state([B]), edited(person(50)))), ['a', 'b']);
  assert.deepEqual(ids(combine(state([A, B]), edited(person(50)), state([B]))), ['a', 'b']);
  assert.deepEqual(ids(combine(state([A, B]), state([B]), edited(auto(50)))), ['b']);
  assert.deepEqual(ids(combine(state([A, B]), edited(auto(50)), state([B]))), ['b']);
  // The person changed it since the last sync, then AniList did.
  assert.deepEqual(ids(combine(state([A, B]), state([B]), edited(auto(50, 45)))), ['a', 'b']);
  // No record of who: keep it.
  assert.deepEqual(ids(combine(state([A, B]), state([B]), state([{ ...A, latest: 40 }, B]))), ['a', 'b']);
});
test('chapter counts from AniList on both devices only rise, without a recovery entry', () => {
  const r = combine(state([A]), state([{ ...A, latest: 51 }], { when: { a: { latest: auto(50) } } }), state([{ ...A, latest: 50 }], { when: { a: { latest: auto(60) } } }));
  assert.equal(row(r, 'a').latest, 51);
  assert.equal(r.doc.recover.length, 0);
});
test('titles with one name added on both devices stay separate', () => {
  const r = combine(state([A]), state([A, title('n1', { title: 'Same', added: 5 })]), state([A, title('n2', { title: 'Same', added: 6 })]));
  assert.deepEqual(ids(r).sort(), ['a', 'n1', 'n2']);
  // Deleted here and added again there under a new ID.
  const again = combine(state([A, B]), state([B]), state([A, B, title('n3', { title: 'A', added: 9 })]));
  assert.deepEqual(ids(again).sort(), ['b', 'n3']);
});
test('the newest order wins, and new titles follow their old neighbour', () => {
  const mine = state([C, A, B], { order: 50 }), theirs = state([B, A, title('n'), C], { order: 60 });
  assert.deepEqual(ids(combine(state([A, B, C]), mine, theirs)), ['b', 'a', 'n', 'c']);
  assert.deepEqual(ids(combine(state([A, B, C]), { ...mine, order: 70 }, theirs)), ['c', 'a', 'n', 'b']);
  assert.deepEqual(ids(combine(state([A, B, C]), state([A, B, C]), theirs)), ['b', 'a', 'n', 'c']);
});
test('a cover changed on both keeps the newest and moves the other to the gallery', () => {
  const r = combine(state([{ ...A, cover: 'c0' }]), state([{ ...A, cover: 'c1' }], { when: { a: { cover: person(50) } }, pictures: { c1: 'h1' } }),
    state([{ ...A, cover: 'c2', gallery: 'g' }], { when: { a: { cover: person(60) } }, pictures: { c2: 'h2', g: 'h3', gone: 'h4' } }));
  assert.deepEqual([row(r, 'a').cover, row(r, 'a').gallery], ['c2', 'g,c1']);
  assert.deepEqual(r.doc.pictures, { c1: 'h1', c2: 'h2', g: 'h3' });
});
test('one review edited on both becomes two, and an edited review beats its deletion', () => {
  const review = (text, story = 5) => ({ id: 'r', t: 1, text, story }), base = state([{ ...A, reviews: [review('x')] }]);
  let r = combine(base, state([{ ...A, reviews: [review('mine')] }]), state([{ ...A, reviews: [review('theirs')] }]));
  assert.deepEqual(row(r, 'a').reviews.map((x) => x.text).sort(), ['mine', 'theirs']);
  assert.equal(new Set(row(r, 'a').reviews.map((x) => x.id)).size, 2);
  r = combine(base, state([{ ...A, reviews: [review('x', 7)] }]), state([{ ...A, reviews: [review('x', 9)] }]));
  assert.deepEqual(row(r, 'a').reviews.map((x) => x.story).sort(), [7, 9]);
  r = combine(base, state([A]), state([{ ...A, reviews: [review('kept')] }]));
  assert.deepEqual(row(r, 'a').reviews.map((x) => x.text), ['kept']);
});
test('of two drafts the newest stays and the other can be recovered', () => {
  const r = combine(state([A]), state([{ ...A, reviewDraft: { text: 'old' } }], { when: { a: { reviewDraft: person(50) } } }),
    state([{ ...A, reviewDraft: { text: 'new' } }], { when: { a: { reviewDraft: person(60) } } }));
  assert.equal(row(r, 'a').reviewDraft.text, 'new');
  assert.equal(found(r, 'field')[0].value.text, 'old');
});
test('details this version does not know are kept', () => {
  const r = combine(state([{ ...A, mood: 'x' }]), state([{ ...A, mood: 'x', read: 11 }]), state([{ ...A, mood: 'y' }]));
  assert.deepEqual([row(r, 'a').mood, row(r, 'a').read], ['y', 11]);
});

const duel = (id, timestamp) => ({ id, timestamp, aId: 'a', bId: 'b', pillar: 'art', outcome: 'A' });
const duels = (log, reset = 0) => state([A], { data: { duels: { log, reset } } });
const log = (r) => r.doc.data.duels.log.map((d) => d.id);
test('duels from both devices are put in time order, and an undone one goes from both', () => {
  const [d1, d2, d3, d4] = [duel('1', 1), duel('2', 2), duel('3', 3), duel('4', 4)];
  assert.deepEqual(log(combine(duels([d1]), duels([d1, d4]), duels([d1, d2, d3]))), ['1', '2', '3', '4']);
  assert.deepEqual(log(combine(duels([d1, d2]), duels([d1]), duels([d1, d2, d3]))), ['1', '3']);
});
test('a rankings reset clears earlier duels on both devices and keeps later ones', () => {
  const [d1, d2, d6] = [duel('1', 1), duel('2', 2), duel('6', 6)];
  const expected = ['6'];
  assert.deepEqual(log(combine(duels([d1]), duels([], 5), duels([d1, d2, d6]))), expected);
  assert.deepEqual(log(combine(duels([d1]), duels([d1, d2, d6]), duels([], 5))), expected);
  // Loading a saved history counts as a reset that brings its own duels.
  assert.deepEqual(log(combine(duels([d1]), duels([d2], 5), duels([d1, duel('3', 3), d6]))), ['2', '6']);
});
test('rating saves, trackers, collections and views from both devices are combined', () => {
  const data = (trackers, collections, views, saves, showcase = []) => state([A, B], { data: { trackers, collections, views, saves, showcase } });
  const T = { id: 't', name: 'Novel', unit: 'Chapter' };
  const r = combine(
    data([T], [{ n: 'Best', t: ['a', 'x'] }], [{ n: 'V', min: 1 }], [], [{ id: 's1' }, { id: 's2' }]),
    data([{ ...T, name: 'Books' }], [{ n: 'Best', t: ['a', 'x', 'b'] }], [], [{ name: 'One', time: 1 }], [{ id: 's2' }]),
    data([{ ...T, unit: 'Page' }, { id: 'u' }], [{ n: 'Best', t: ['a'] }, { n: 'Two', t: [] }], [{ n: 'V', min: 1 }], [{ name: 'Two', time: 2 }], [{ id: 's1' }, { id: 's2' }, { id: 's3' }]));
  const d = r.doc.data;
  assert.deepEqual(d.trackers, [{ id: 't', name: 'Books', unit: 'Page' }, { id: 'u' }]);
  assert.deepEqual(d.collections, [{ n: 'Best', t: ['a', 'b'] }, { n: 'Two', t: [] }]);
  assert.deepEqual(d.views, []);
  assert.deepEqual(d.saves.map((s) => s.name).sort(), ['One', 'Two']);
  assert.deepEqual(d.showcase.map((s) => s.id), ['s2', 's3']);
  assert.deepEqual(r.doc.recover.map((x) => x.kind).sort(), ['showcase', 'views']);
});
test('reading is counted per device and added up', () => {
  const mine = state([A], { data: { reading: { total: { d1: 9, d2: 2 }, seen: { d1: 7 }, own: { d1: 4 }, since: 50 } } });
  const theirs = state([A], { data: { reading: { devices: { me: { d1: 4 }, other: { d1: 5 } }, since: 40 } } });
  const r = combine(state([A]), mine, theirs);
  assert.deepEqual(r.doc.data.reading, { devices: { other: { d1: 5 }, me: { d1: 6, d2: 2 } }, since: 40 });
  // Running again before the first result was stored here counts nothing twice.
  assert.deepEqual(combine(state([A]), mine, r.doc).doc.data.reading, r.doc.data.reading);
});
test('combining again with the result changes nothing', () => {
  const mine = state([{ ...A, status: 'Dropped', cover: 'c1', reviews: [{ id: 'r', text: 'm' }] }, C], { when: { a: { status: person(50), cover: person(50) } } });
  const theirs = state([{ ...A, status: 'Completed', cover: 'c2', reviews: [{ id: 'r', text: 't' }] }, B], { when: { a: { status: person(60), cover: person(60) } } });
  const base = state([{ ...A, reviews: [{ id: 'r', text: 'x' }] }, B]), once = combine(base, mine, theirs);
  assert.deepEqual(combine(base, mine, once.doc).doc, once.doc);
  assert.deepEqual(combine(once.doc, { ...once.doc }, once.doc).doc, once.doc);
});

test('a first connection combines everything, deletes nothing and uses the chosen device', () => {
  const mine = state([{ ...A, read: 5, status: 'Dropped' }, C], { data: { reading: { total: { d1: 9, d2: 1 }, since: 5 }, name: 'Me' } });
  const theirs = state([{ ...A, read: 20 }, B], { data: { reading: { devices: { other: { d1: 7, d2: 3 } }, since: 9 }, name: 'You' } });
  let r = combine(null, mine, theirs, { side: 'mine' });
  assert.deepEqual(ids(r).sort(), ['a', 'b', 'c']);
  assert.deepEqual([row(r, 'a').read, row(r, 'a').status], [5, 'Dropped']);
  assert.deepEqual(r.counts, { same: 0, differ: 1, mine: 1, theirs: 1, twins: 0 });
  assert.deepEqual(found(r, 'field').map((x) => [x.field, x.value]).sort(), [['read', 20], ['status', 'Reading']]);
  assert.deepEqual(r.doc.data.reading.devices, { other: { d1: 7, d2: 3 }, me: { d1: 2 } });
  assert.equal(r.doc.data.name, 'Me');
  r = combine(null, mine, theirs, { side: 'theirs' });
  assert.deepEqual([row(r, 'a').read, row(r, 'a').status, r.doc.data.name], [20, 'Reading', 'You']);
});
test('a first connection keeps duels from before the other device reset', () => {
  assert.deepEqual(log(combine(null, duels([duel('6', 6)], 5), duels([duel('1', 1)]), { side: 'mine' })), ['1', '6']);
});
test('a first connection keeps both versions of a review and every picture', () => {
  const r = combine(null, state([{ ...A, cover: 'c1', reviews: [{ id: 'r', text: 'm' }] }]), state([{ ...A, cover: 'c2', reviews: [{ id: 'r', text: 't' }] }]), { side: 'mine' });
  assert.deepEqual(row(r, 'a').reviews.map((x) => x.text).sort(), ['m', 't']);
  assert.deepEqual([row(r, 'a').cover, row(r, 'a').gallery], ['c1', 'c2']);
});
test('recovery entries expire after 30 days', () => {
  const old = { t: NOW - 31 * DAY, kind: 'title', title: 'x', value: {} }, recent = { ...old, t: NOW - 29 * DAY, title: 'y' };
  const s = state([A], { recover: [old, recent] });
  assert.deepEqual(combine(s, state([A]), s).doc.recover.map((x) => x.title), ['y']);
});

test('activity from both devices is listed once, in time order, and is never offered for putting back', () => {
  const e = (id, t, b) => ({ id, t, m: 'a', n: 'A', k: 'read', a: 0, b });
  const log = (...activity) => state([A], { data: { activity } });
  const r = combine(log(e('x', 1, 1), e('old', 0, 1)), log(e('x', 5, 3), e('mine', 2, 1)), log(e('x', 4, 2), e('old', 0, 1), e('theirs', 3, 1)));
  assert.deepEqual(r.doc.data.activity.map((x) => x.id), ['mine', 'theirs', 'x']);
  assert.equal(r.doc.data.activity.at(-1).b, 3);
  assert.equal(r.doc.recover.length, 0);
  // A shared library from before there was activity.
  assert.equal(combine(state([A]), log(e('x', 1, 1)), state([A])).doc.data.activity.length, 1);
});
