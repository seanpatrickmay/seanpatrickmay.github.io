import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { feedImage, refresh } from './update_listening.mjs';

test('feedImage prefers the channel itunes:image', () => {
  const xml = `<rss><channel><title>Show</title>
    <itunes:image href="https://cdn.example/show.jpg"/>
    <image><url>https://cdn.example/small.jpg</url></image>
    <item><itunes:image href="https://cdn.example/episode.jpg"/></item></channel></rss>`;
  assert.equal(feedImage(xml), 'https://cdn.example/show.jpg');
});

test('feedImage falls back to <image><url>, CDATA or not', () => {
  assert.equal(feedImage('<channel><image><url><![CDATA[https://cdn.example/a.png]]></url></image></channel>'), 'https://cdn.example/a.png');
  assert.equal(feedImage('<channel><image>\n<url> https://cdn.example/b.png </url></image></channel>'), 'https://cdn.example/b.png');
});

test('feedImage ignores episode artwork and missing images', () => {
  assert.equal(feedImage('<channel><item><itunes:image href="https://cdn.example/ep.jpg"/></item></channel>'), null);
  assert.equal(feedImage(''), null);
});

// A stand-in for the two servers: Jellyfin refuses connections (its machine is
// asleep) unless `jellyfinUp`, and Audiobookshelf has one show half-listened.
function fakeServers({ jellyfinUp = false, absUp = true, now }) {
  const json = body => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
  return async (url) => {
    const { host, pathname } = new URL(url);
    if (host === 'jellyfin.test') {
      if (!jellyfinUp) throw new TypeError('fetch failed');
      if (pathname === '/user_usage_stats/submit_custom_query') return json({ results: [] });
      return json({ Items: [] });
    }
    if (host === 'abs.test') {
      if (!absUp) throw new TypeError('fetch failed');
      if (pathname === '/api/libraries') return json({ libraries: [{ id: 'L', mediaType: 'podcast' }] });
      if (pathname === '/api/libraries/L/items') return json({ results: [{ id: 'S', media: { metadata: { title: 'A Show', author: 'Host' } } }] });
      if (pathname === '/api/me') return json({ mediaProgress: [{ libraryItemId: 'S', episodeId: 'E', progress: 0.5, isFinished: false, lastUpdate: now - 86_400_000 }] });
      if (pathname === '/api/items/S') return json({ media: { episodes: [{ id: 'E', title: 'Episode One' }] } });
      if (pathname === '/api/items/S/cover') return new Response(Buffer.from('jpeg'));
    }
    return new Response('', { status: 404 });
  };
}

function withPreviousFeed(t) {
  const dir = mkdtempSync(join(tmpdir(), 'listening-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const out = join(dir, 'listening.json');
  mkdirSync(join(dir, 'listening'));
  writeFileSync(join(dir, 'listening', 'artist.jpg'), 'a');
  writeFileSync(join(dir, 'listening', 'stale.jpg'), 's');
  const previous = {
    generated_at: '2026-12-01T00:00:00.000Z',
    window_days: 28,
    plays: 42,
    artists: [{ name: 'Band', image: '/listening/artist.jpg', plays: 30 }],
    tracks: [{ name: 'Song', artist: 'Band', image: null, plays: 12 }],
    genres: [{ name: 'rock', percent: 100 }],
    podcasts: [],
  };
  writeFileSync(out, JSON.stringify(previous));
  return { dir, out, previous };
}

const env = { JELLYFIN_URL: 'http://jellyfin.test', JELLYFIN_API_KEY: 'k', ABS_URL: 'http://abs.test', ABS_TOKEN: 't' };

test('refresh keeps the last music and still refreshes podcasts when Jellyfin is down', async (t) => {
  const now = Date.parse('2026-12-05T12:00:00Z');
  const { dir, out } = withPreviousFeed(t);
  t.mock.method(globalThis, 'fetch', fakeServers({ now }));
  t.mock.method(console, 'warn', () => {});

  const feed = await refresh({ env, out, now });

  assert.equal(feed.generated_at, '2026-12-05T12:00:00.000Z');
  assert.equal(feed.music_updated_at, '2026-12-01T00:00:00.000Z');
  assert.equal(feed.podcasts_updated_at, '2026-12-05T12:00:00.000Z');
  assert.equal(feed.plays, 42);
  assert.deepEqual(feed.artists.map(a => a.name), ['Band']);
  assert.equal(feed.podcasts[0].title, 'A Show');
  assert.equal(feed.podcasts[0].episode, 'Episode One');
  assert.deepEqual(JSON.parse(readFileSync(out, 'utf8')), feed);
  assert.ok(existsSync(join(dir, 'listening', 'artist.jpg')), 'kept music artwork survives the clean-up');
  assert.ok(!existsSync(join(dir, 'listening', 'stale.jpg')), 'unreferenced artwork is still removed');
});

test('refresh stamps fresh music when Jellyfin answers', async (t) => {
  const now = Date.parse('2026-12-05T12:00:00Z');
  const { out } = withPreviousFeed(t);
  t.mock.method(globalThis, 'fetch', fakeServers({ jellyfinUp: true, now }));

  const feed = await refresh({ env, out, now });

  assert.equal(feed.music_updated_at, '2026-12-05T12:00:00.000Z');
  assert.equal(feed.plays, 0);
});

test('refresh fails and leaves the file untouched when neither server answers', async (t) => {
  const now = Date.parse('2026-12-05T12:00:00Z');
  const { out } = withPreviousFeed(t);
  const before = readFileSync(out, 'utf8');
  t.mock.method(globalThis, 'fetch', fakeServers({ absUp: false, now }));
  t.mock.method(console, 'warn', () => {});

  await assert.rejects(refresh({ env, out, now }), /no podcasts were refreshed/);
  assert.equal(readFileSync(out, 'utf8'), before);
});
