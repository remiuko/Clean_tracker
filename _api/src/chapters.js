// Latest English chapters from MangaUpdates, which refuses requests from browsers.
// Nothing about the caller is stored: answers are only held in memory, by series.
const API = 'https://api.mangaupdates.com/v1';
const SITE = 'https://remiuko.github.io';
const MAX_IDS = 10;
const KEEP = 60 * 60 * 1000;
const KEEP_GROUP = 7 * 24 * KEEP;
const GAP = 600; // MangaUpdates allows about two searches a second.
const RECENT = 60 * 24 * 60 * 60 * 1000;
const CALENDAR = 120 * 24 * 60 * 60 * 1000;
const MAX_KEPT = 5000;

class Busy extends Error {
  constructor(seconds) { super('MangaUpdates is busy'); this.seconds = seconds; }
}

// "312-317" is 312 to 317 and "222 + Afterword (end)" is 222.
function chapterRange(text) {
  const match = /^\s*(?:ch?\.?\s*)?(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?/i.exec(String(text ?? ''));
  if (!match) return null;
  const first = +match[1], last = Math.max(first, +(match[2] || 0));
  return { first, last };
}

const chapterNumber = text => chapterRange(text)?.last ?? null;

// The days a new chapter first came out, oldest first. A slower group reaching an old chapter is not new.
function recentDays(releases, groupIds, since) {
  const days = new Map();
  for (const release of releases) {
    const range = chapterRange(release.chapter), time = Date.parse(release.release_date);
    if (!range || Number.isNaN(time) || !(release.groups || []).some(group => groupIds.has(group.group_id))) continue;
    days.set(time, [...(days.get(time) || []), { ...range, date: release.release_date }]);
  }
  const recent = [];
  let highest = -1;
  for (const [time, all] of [...days].sort((a, b) => a[0] - b[0])) {
    const fresh = all.filter(item => item.last > highest);
    if (!fresh.length) continue;
    const from = Math.min(...fresh.map(item => item.first > highest ? item.first : Math.min(item.last, Math.floor(highest) + 1)));
    highest = Math.max(...fresh.map(item => item.last));
    if (time >= since) recent.push({ date: fresh[0].date, from, chapter: highest });
  }
  return recent;
}

// Groups number chapters differently, so compare each group's newest release only,
// and ignore groups that stopped long before the series' newest release.
function summarise(releases, officialIds, time = Date.now()) {
  const newest = new Map();
  for (const release of releases) {
    const chapter = chapterNumber(release.chapter);
    const time = Date.parse(release.release_date);
    if (chapter === null || Number.isNaN(time)) continue;
    for (const group of release.groups || []) {
      const held = newest.get(group.group_id);
      if (held && (held.time > time || (held.time === time && held.chapter >= chapter))) continue;
      newest.set(group.group_id, {
        time, chapter, date: release.release_date, group: group.name, official: officialIds.has(group.group_id)
      });
    }
  }
  const all = [...newest.values()];
  const pick = list => {
    if (!list.length) return null;
    const last = Math.max(...list.map(item => item.time));
    const { chapter, date, group } = list.filter(item => last - item.time <= RECENT)
      .reduce((best, item) => item.chapter > best.chapter ? item : best);
    return { chapter, date, group };
  };
  const last = Math.max(0, ...all.map(item => item.time));
  const active = new Set([...newest].filter(([, item]) => last - item.time <= RECENT).map(([id]) => id));
  return {
    official: pick(all.filter(item => item.official)), any: pick(all),
    recent: recentDays(releases, active, time - CALENDAR)
  };
}

function createChapters({ fetch = globalThis.fetch, now = Date.now, gap = GAP, userAgent }) {
  const series = new Map(), groups = new Map();
  let queue = Promise.resolve(), pausedUntil = 0;

  const remember = (map, key, value, time) => {
    if (map.size >= MAX_KEPT) map.delete(map.keys().next().value);
    map.set(key, { value, until: now() + time });
    return value;
  };
  const recall = (map, key) => {
    const held = map.get(key);
    return held && held.until > now() ? held : null;
  };

  // One request at a time, spaced out, whoever is asking.
  function request(path, body) {
    const run = queue.then(async () => {
      if (pausedUntil > now()) throw new Busy(Math.ceil((pausedUntil - now()) / 1000));
      const response = await fetch(API + path, {
        method: body ? 'POST' : 'GET',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': userAgent },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(10000)
      });
      if (response.status === 429 || response.status === 503) {
        const seconds = Math.min(Math.max(+response.headers.get('retry-after') || 30, 5), 3600);
        pausedUntil = now() + seconds * 1000;
        throw new Busy(seconds);
      }
      if (!response.ok) throw new Error('MangaUpdates replied ' + response.status);
      return response.json();
    });
    queue = run.catch(() => {}).then(() => new Promise(done => setTimeout(done, gap)));
    return run;
  }

  async function isOfficial(id) {
    const held = recall(groups, id);
    if (held) return held.value;
    return remember(groups, id, (await request('/groups/' + id)).official_publisher === true, KEEP_GROUP);
  }

  async function latest(id) {
    const held = recall(series, id);
    if (held) return held.value;
    const found = await request('/releases/search', {
      search: String(parseInt(id, 36)), search_type: 'series', perpage: 40
    });
    const releases = (found.results || []).map(item => item.record);
    const officialIds = new Set();
    for (const group of new Set(releases.flatMap(item => (item.groups || []).map(g => g.group_id)))) {
      if (group && await isOfficial(group)) officialIds.add(group);
    }
    return remember(series, id, summarise(releases, officialIds, now()), KEEP);
  }

  return async function handler(req) {
    const headers = { 'Access-Control-Allow-Origin': SITE, Vary: 'Origin', 'Cache-Control': 'no-store' };
    const ids = [...new Set((req.query.get('ids') || '').split(',').filter(Boolean))];
    if (!ids.length || ids.length > MAX_IDS || !ids.every(id => /^[0-9a-z]{4,8}$/.test(id))) {
      return { status: 400, headers, jsonBody: { error: `Send 1 to ${MAX_IDS} MangaUpdates series ids` } };
    }
    const chapters = {}, failed = [];
    let retryAfter;
    for (const id of ids) {
      try { chapters[id] = await latest(id); } catch (error) {
        failed.push(id);
        if (error instanceof Busy) retryAfter = error.seconds;
      }
    }
    if (!failed.length) headers['Cache-Control'] = 'public, max-age=900';
    return { status: 200, headers, jsonBody: { source: 'MangaUpdates', chapters, failed, retryAfter } };
  };
}

module.exports = { chapterNumber, summarise, createChapters };
