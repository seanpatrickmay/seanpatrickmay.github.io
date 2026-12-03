import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const stats = JSON.parse(fs.readFileSync('public/stats.json', 'utf8'));

test('public Garmin stats expose only aggregate series used by the UI', () => {
  assert.deepEqual(Object.keys(stats).sort(), ['generated_at', 'stats']);
  assert.deepEqual(Object.keys(stats.stats).sort(), ['biking', 'combined', 'running']);

  for (const [sectionName, section] of Object.entries(stats.stats)) {
    assert.deepEqual(Object.keys(section), ['weekly'], `${sectionName}: unexpected section fields`);
    assert.ok(Array.isArray(section.weekly.series), `${sectionName}: weekly series missing`);
  }
});

test('public Garmin stats do not expose activity identifiers or exact starts', () => {
  const payload = JSON.stringify(stats);
  for (const forbidden of ['"profile"', '"recent"', '"monthly"', '"id"', '"activityId"', '"start"', '"name"']) {
    assert.equal(payload.includes(forbidden), false, `stats.json still includes ${forbidden}`);
  }
});

test('public language progress carries only the whitelisted summary fields', () => {
  const lke = JSON.parse(fs.readFileSync('public/lke.json', 'utf8'));
  assert.deepEqual(Object.keys(lke).sort(), ['as_of', 'generated_at', 'languages', 'v']);
  for (const lang of lke.languages) {
    assert.deepEqual(Object.keys(lang).sort(), [
      'code', 'current', 'items_known', 'items_total', 'label', 'last_step_on', 'units_done', 'units_total',
    ]);
    if (lang.current) assert.deepEqual(Object.keys(lang.current).sort(), ['seq', 'stage', 'title']);
    assert.match(lang.last_step_on ?? '2000-01-01', /^\d{4}-\d{2}-\d{2}$/);
  }
  const payload = JSON.stringify(lke).toLowerCase();
  for (const forbidden of ['token', 'weak', 'attempt', 'context', 'owner', 'event', 'skip']) {
    assert.equal(payload.includes(forbidden), false, `lke.json includes "${forbidden}"`);
  }
});

test('public listening feed carries names, counts and dates only', () => {
  const feed = JSON.parse(fs.readFileSync('public/listening.json', 'utf8'));
  assert.deepEqual(Object.keys(feed).sort(), ['artists', 'generated_at', 'genres', 'plays', 'podcasts', 'tracks', 'window_days']);
  for (const a of feed.artists) assert.deepEqual(Object.keys(a).sort(), ['image', 'name', 'plays']);
  for (const t of feed.tracks) assert.deepEqual(Object.keys(t).sort(), ['artist', 'image', 'name', 'plays']);
  for (const g of feed.genres) assert.deepEqual(Object.keys(g).sort(), ['name', 'plays', 'share']);
  for (const p of feed.podcasts) {
    assert.deepEqual(Object.keys(p).sort(), ['author', 'episode', 'image', 'listened_on', 'progress', 'title']);
    assert.match(p.listened_on ?? '2000-01-01', /^\d{4}-\d{2}-\d{2}$/);
  }
  // Artwork is served from the site itself, never from the home servers.
  for (const row of [...feed.artists, ...feed.tracks, ...feed.podcasts]) {
    if (row.image) assert.match(row.image, /^\/listening\/[0-9a-f]{12}\.jpg$/);
  }
  const payload = JSON.stringify(feed).toLowerCase();
  for (const forbidden of ['localhost', '8096', '13378', 'token', 'itemid', 'device', 'client']) {
    assert.equal(payload.includes(forbidden), false, `listening.json includes "${forbidden}"`);
  }
});

test('public GitHub activity carries daily counts and totals only', () => {
  const gh = JSON.parse(fs.readFileSync('public/github.json', 'utf8'));
  assert.deepEqual(Object.keys(gh).sort(), [
    'active_days', 'busiest_day', 'commits', 'current_streak', 'days', 'from', 'generated_at',
    'longest_streak', 'private_count', 'pull_requests', 'reviews', 'to', 'total',
  ]);
  assert.ok(gh.days.every(n => Number.isInteger(n) && n >= 0), 'days must be bare counts');
  if (gh.busiest_day) assert.deepEqual(Object.keys(gh.busiest_day).sort(), ['count', 'date']);
  const payload = JSON.stringify(gh).toLowerCase();
  for (const forbidden of ['repo', 'message', 'sha', 'url', 'owner', 'name']) {
    assert.equal(payload.includes(`"${forbidden}`), false, `github.json includes "${forbidden}"`);
  }
});
