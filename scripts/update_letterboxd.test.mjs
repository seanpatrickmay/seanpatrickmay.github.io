import test from 'node:test';
import assert from 'node:assert/strict';

import { buildOutput, excerpt, fetchFeed, mergeDiary, parseFeed, posterUrl, reviewText, yearStats } from './update_letterboxd.mjs';

const NOW = Date.parse('2026-11-30T12:00:00Z');

function item({
  title = 'Heat, 1995 - ★★★★½',
  link = 'https://letterboxd.com/sean/film/heat-1995/',
  pubDate = 'Sun, 29 Nov 2026 20:00:00 -0500',
  watched = '2026-11-29',
  rewatch = 'No',
  filmTitle = 'Heat',
  year = '1995',
  rating = '4.5',
  like = 'Yes',
  tmdb = '<tmdb:movieId>949</tmdb:movieId>',
  body = '<p>Watched on Sunday November 29, 2026.</p>',
} = {}) {
  return `<item> <title>${title}</title> <link>${link}</link> <guid isPermaLink="false">letterboxd-watch-1</guid>
    <pubDate>${pubDate}</pubDate> <letterboxd:watchedDate>${watched}</letterboxd:watchedDate>
    <letterboxd:rewatch>${rewatch}</letterboxd:rewatch> <letterboxd:filmTitle>${filmTitle}</letterboxd:filmTitle>
    <letterboxd:filmYear>${year}</letterboxd:filmYear>
    ${rating ? `<letterboxd:memberRating>${rating}</letterboxd:memberRating>` : ''}
    <letterboxd:memberLike>${like}</letterboxd:memberLike> ${tmdb}
    <description><![CDATA[ <p><img src="https://a.ltrbxd.com/resized/film-poster/1/2/3-heat-0-600-0-900-crop.jpg?v=abc"/></p> ${body} ]]></description>
    <dc:creator>Sean</dc:creator> </item>`;
}

const LIST = `<item> <title>Favourites</title> <link>https://letterboxd.com/sean/list/favourites/</link>
  <guid isPermaLink="false">letterboxd-list-9</guid> <pubDate>Sun, 29 Nov 2026 20:00:00 -0500</pubDate>
  <description><![CDATA[ <p>A list</p> ]]></description> </item>`;

const feed = (...items) => `<?xml version='1.0'?><rss><channel>${items.join('')}</channel></rss>`;

test('parseFeed keeps diary entries and skips lists', () => {
  const [entry, ...rest] = parseFeed(feed(item(), LIST));
  assert.equal(rest.length, 0);
  assert.deepEqual(entry, {
    key: 'heat-1995',
    title: 'Heat',
    year: '1995',
    rating: 4.5,
    liked: true,
    rewatch: false,
    watchedDate: '2026-11-29',
    loggedAt: '2026-11-30T01:00:00.000Z',
    poster: 'https://a.ltrbxd.com/resized/film-poster/1/2/3-heat-0-150-0-225-crop.jpg?v=abc',
    link: 'https://letterboxd.com/sean/film/heat-1995/',
    filmLink: 'https://letterboxd.com/film/heat-1995/',
    tmdbId: '949',
    review: null,
    spoilers: false,
  });
});

test('parseFeed decodes entities, keys repeat viewings apart, reads TV ids and missing ratings', () => {
  const [a, b] = parseFeed(feed(
    item({ filmTitle: 'Bill &amp; Ted&#039;s Excellent Adventure', rating: '', link: 'https://letterboxd.com/sean/film/heat-1995/1/', rewatch: 'Yes' }),
    item({ tmdb: '<tmdb:tvId>61617</tmdb:tvId>' }),
  ));
  assert.equal(a.title, "Bill & Ted's Excellent Adventure");
  assert.equal(a.rating, 0);
  assert.equal(a.rewatch, true);
  assert.equal(a.key, 'heat-1995/1');
  assert.equal(a.filmLink, 'https://letterboxd.com/film/heat-1995/');
  assert.equal(b.tmdbId, '61617');
});

test('reviewText drops the poster, the plain log line and the spoiler warning', () => {
  assert.equal(reviewText('<p><img src="x"/></p> <p>Watched on Monday November 30, 2026.</p>'), null);
  assert.equal(
    reviewText('<p><img src="x"/></p><p><em>This review may contain spoilers.</em></p><p>Great &amp; <b>tense</b>.</p><p>Second.</p>'),
    'Great & tense.\n\nSecond.',
  );
});

test('a spoiler review is flagged and never becomes the latest review', () => {
  const [spoiled, clean] = parseFeed(feed(
    item({ title: 'Heat, 1995 - ★★★★½ (contains spoilers)', body: '<p>He dies.</p>' }),
    item({ watched: '2026-11-20', link: 'https://letterboxd.com/sean/film/ronin/', filmTitle: 'Ronin', body: '<p>Car chases.</p>' }),
  ));
  assert.equal(spoiled.spoilers, true);
  assert.equal(spoiled.review, 'He dies.');
  const out = buildOutput('sean', mergeDiary([], [spoiled, clean], NOW), NOW);
  assert.equal(out.latestReview.title, 'Ronin');
  assert.equal(out.latestReview.review, 'Car chases.');
});

test('excerpt cuts at a word boundary', () => {
  assert.equal(excerpt('short'), 'short');
  const cut = excerpt('word '.repeat(100), 50);
  assert.ok(cut.length <= 51 && cut.endsWith('word…'), cut);
});

test('posterUrl resizes and tolerates a missing poster', () => {
  assert.equal(posterUrl(null), null);
  assert.equal(posterUrl('https://a/x-0-600-0-900-crop.jpg'), 'https://a/x-0-150-0-225-crop.jpg');
});

const entry = (key, watchedDate, loggedAt, extra = {}) => ({ key, watchedDate, loggedAt, rating: 0, liked: false, rewatch: false, ...extra });

test('mergeDiary: a complete feed (under 50) is the whole diary', () => {
  const stored = [entry('gone', '2026-11-01', '2026-11-01T00:00:00Z'), entry('heat', '2026-11-29', '2026-11-29T00:00:00Z', { rating: 3 })];
  const merged = mergeDiary(stored, [entry('heat', '2026-11-29', '2026-11-29T00:00:00Z', { rating: 5 })], NOW);
  assert.deepEqual(merged.map((e) => [e.key, e.rating]), [['heat', 5]]);
});

test('mergeDiary: a full feed keeps what it rolled past and drops what was deleted inside it', () => {
  const full = Array.from({ length: 50 }, (_, i) =>
    entry(`f${i}`, '2026-11-20', new Date(Date.parse('2026-11-10T00:00:00Z') + i * 3600_000).toISOString()));
  const stored = [
    entry('older', '2026-10-01', '2026-10-01T00:00:00Z'),
    entry('deleted', '2026-11-15', '2026-11-11T00:00:00Z'),
    entry('ancient', '2025-01-01', '2025-01-01T00:00:00Z'),
  ];
  const keys = mergeDiary(stored, full, NOW).map((e) => e.key);
  assert.ok(keys.includes('older'));
  assert.ok(!keys.includes('deleted'));
  // More than a year old and past the shelf's 12.
  assert.ok(!keys.includes('ancient'));
  assert.equal(keys.length, 51);
});

test('mergeDiary orders by watch date, newest first, ties by when logged', () => {
  const merged = mergeDiary([], [
    entry('a', '2026-11-01', '2026-11-02T00:00:00Z'),
    entry('b', '2026-11-05', '2026-11-05T00:00:00Z'),
    entry('c', '2026-11-01', '2026-11-03T00:00:00Z'),
    entry('logged-late', '2024-06-01', '2026-11-29T00:00:00Z'),
  ], NOW);
  assert.deepEqual(merged.map((e) => e.key), ['b', 'c', 'a', 'logged-late']);
});

test('yearStats counts the trailing year by watch date, with 12 months ending this one', () => {
  const stats = yearStats([
    entry('a', '2026-11-29', null, { rating: 4, liked: true }),
    entry('b', '2026-11-02', null, { rating: 3, rewatch: true }),
    entry('c', '2026-01-15', null),
    entry('old', '2025-11-29', null, { rating: 1 }),
  ], NOW);
  assert.equal(stats.films, 3);
  assert.equal(stats.rewatches, 1);
  assert.equal(stats.liked, 1);
  assert.equal(stats.avgRating, 3.5);
  assert.equal(stats.months.length, 12);
  assert.deepEqual(stats.months[0], { month: '2025-12', label: 'Dec', films: 0 });
  assert.deepEqual(stats.months[1], { month: '2026-01', label: 'Jan', films: 1 });
  assert.deepEqual(stats.months[11], { month: '2026-11', label: 'Nov', films: 2 });
});

test('buildOutput: the shelf omits merge-only fields', () => {
  const out = buildOutput('sean', [entry('a', '2026-11-29', '2026-11-29T00:00:00Z', { title: 'Heat', review: 'x', spoilers: false })], NOW);
  assert.equal(out.profileUrl, 'https://letterboxd.com/sean/');
  assert.deepEqual(Object.keys(out.recentlyWatched[0]).sort(), ['liked', 'rating', 'rewatch', 'title', 'watchedDate']);
  assert.equal(out.diary.length, 1);
});

test('fetchFeed retries a 503 and names a missing user', async () => {
  const sleep = async () => {};
  let calls = 0;
  const flaky = async () => (++calls < 2 ? { status: 503, ok: false } : { status: 200, ok: true, text: async () => 'xml' });
  assert.equal(await fetchFeed('sean', { fetchImpl: flaky, sleep }), 'xml');
  assert.equal(calls, 2);
  await assert.rejects(fetchFeed('nobody', { fetchImpl: async () => ({ status: 404, ok: false }), sleep }), /no Letterboxd user "nobody"/);
});
