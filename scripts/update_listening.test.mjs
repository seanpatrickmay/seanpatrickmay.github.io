import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { feedImage, readHistory } from './update_listening.mjs';

const SCRIPT = fileURLToPath(new URL('./update_listening.mjs', import.meta.url));
const JOB = fileURLToPath(new URL('./listening-local/refresh.sh', import.meta.url));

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

// A stand-in history with the columns the script reads. NOW is fixed; the
// script is given it, except in the exit-code tests, which use the real clock.
const DAY = 86_400_000;
const NOW = Date.parse('2026-12-20T12:00:00Z');
const LAST_GOOD = `${JSON.stringify({ generated_at: '2026-12-09T00:00:00.000Z', plays: 34, podcasts: [{ title: 'Kept Show', image: null }] })}\n`;

function makeHistory(dir, { plays = [], synced = NOW - DAY / 2 } = {}) {
  const path = join(dir, 'history.sqlite');
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE sources (source TEXT PRIMARY KEY, last_ingested_at REAL);
    CREATE TABLE plays (source TEXT, ts REAL, artist TEXT, track TEXT, norm_artist TEXT, norm_track TEXT,
      norm_album TEXT DEFAULT '', media_type TEXT, kind TEXT, play_count INTEGER, genres TEXT, external_id TEXT);
  `);
  db.prepare('INSERT INTO sources VALUES (?, ?)').run('curator_activity', synced / 1000);
  const add = db.prepare('INSERT INTO plays VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (const p of plays) {
    const { source = 'curator_activity', at, artist = 'Adele', track, album = '', media = 'music', kind = 'completed', count = 1, genres = '', id = '' } = p;
    add.run(source, at / 1000, artist, track, artist.toLowerCase(), track.toLowerCase(), album, media, kind, count, genres, id);
  }
  db.close();
  return path;
}

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'listening-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const out = join(dir, 'public', 'listening.json');
  mkdirSync(dirname(out));
  writeFileSync(out, LAST_GOOD);
  return { dir, out };
}

/** Runs the script as the job does; both servers are closed ports unless given. */
function runScript({ history, out, env = {} }) {
  return spawnSync(process.execPath, [SCRIPT], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, HOME: dirname(out), LISTENING_HISTORY: history, LISTENING_OUT: out,
      JELLYFIN_URL: 'http://127.0.0.1:1', ABS_URL: 'http://127.0.0.1:1', ...env },
  });
}

test('readHistory counts finished music on my own server inside the window', t => {
  const { dir } = workspace(t);
  const path = makeHistory(dir, { plays: [
    { track: 'Hello', at: NOW - DAY, id: 'a1', genres: 'soul,pop,british' },
    { track: 'Hello', at: NOW - 2 * DAY, id: 'a1', genres: 'soul,pop,british' },
    { track: 'Skyfall', at: NOW - 3 * DAY, source: 'curator_playcount', count: 2, id: 'a2', genres: 'soul,pop' },
    { track: 'Skyfall', at: NOW - 3 * DAY, source: 'jellyfin_userdata', count: 9, id: 'a2', genres: 'Soundtrack,Pop' },
    { track: 'Skipped', at: NOW - DAY, kind: 'skip' },
    { track: 'Old', at: NOW - 40 * DAY },
    { track: 'Elsewhere', at: NOW - DAY, source: 'spotify_extended' },
    { track: 'An Episode', at: NOW - DAY, media: 'podcast' },
  ] });
  const { plays, items } = readHistory(path, { now: NOW });
  assert.deepEqual(plays.map(p => p.itemId).sort(), ['a1', 'a1', 'a2', 'a2']);
  assert.deepEqual(items.get('a1').genres, ['soul']); // artist-level list: the first only
  assert.deepEqual(items.get('a2').genres, ['Soundtrack', 'Pop']); // the track's own tags
});

test('readHistory counts a listen once when both logs recorded it', t => {
  const { dir } = workspace(t);
  const path = makeHistory(dir, { plays: [
    { track: 'Hello', at: NOW - DAY, source: 'curator_session', id: 'a1' },
    { track: 'Hello', at: NOW - DAY + 200_000, id: 'a1' }, // the same listen
    { track: 'Hello', at: NOW - DAY + 3_600_000, id: 'a1' }, // an hour later: another
  ] });
  assert.equal(readHistory(path, { now: NOW }).plays.length, 2);
});

test('readHistory refuses a history that stopped syncing or has no recent plays', t => {
  const stale = makeHistory(workspace(t).dir, { plays: [{ track: 'Hello', at: NOW - 5 * DAY }], synced: NOW - 4 * DAY });
  assert.throws(() => readHistory(stale, { now: NOW }), /last synced 4\.0 days ago/);
  const empty = makeHistory(workspace(t).dir, { plays: [{ track: 'Hello', at: NOW - 40 * DAY }] });
  assert.throws(() => readHistory(empty, { now: NOW }), /no plays in the last 28 days/);
});

test('a failed music source exits 1, says why, and leaves the last good file', t => {
  const now = Date.now();
  const cases = {
    'no listening history': () => 'missing',
    'last synced': dir => makeHistory(dir, { plays: [{ track: 'Hello', at: now - 5 * DAY }], synced: now - 4 * DAY }),
    'no plays in the last': dir => makeHistory(dir, { synced: now }),
    'not a database': dir => {
      writeFileSync(join(dir, 'broken.sqlite'), 'not sqlite at all'.repeat(100));
      return join(dir, 'broken.sqlite');
    },
  };
  for (const [reason, make] of Object.entries(cases)) {
    const { dir, out } = workspace(t);
    const run = runScript({ history: make(dir), out });
    assert.equal(run.status, 1, reason);
    assert.match(run.stderr, new RegExp(reason));
    assert.equal(readFileSync(out, 'utf8'), LAST_GOOD, reason);
  }
});

test('a failed podcast source exits 3, still refreshes the music and keeps the last podcasts', t => {
  const { dir, out } = workspace(t);
  const now = Date.now();
  const history = makeHistory(dir, { plays: [{ track: 'Hello', at: now - DAY, id: 'a1' }], synced: now });
  const run = runScript({ history, out, env: { ABS_TOKEN: 'test' } });
  assert.equal(run.status, 3, run.stderr);
  assert.match(run.stderr, /Audiobookshelf failed/);
  const feed = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(feed.plays, 1);
  assert.deepEqual(feed.podcasts.map(p => p.title), ['Kept Show']);
});

test('Jellyfin being down costs artwork only', t => {
  const { dir, out } = workspace(t);
  const now = Date.now();
  const history = makeHistory(dir, { plays: [{ track: 'Hello', at: now - DAY, id: 'a1' }], synced: now });
  const run = runScript({ history, out, env: { JELLYFIN_API_KEY: 'test' } });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(readFileSync(out, 'utf8')).tracks, [{ name: 'Hello', artist: 'Adele', image: null, plays: 1 }]);
});

// refresh.sh, run for real in a throwaway HOME: its own clone and remote, and
// stand-ins for the history sync and the feed script.
function runJob(t, { syncExit = 0, feedExit = 0 }) {
  const { dir } = workspace(t);
  const root = join(dir, '.local', 'share', 'listening-refresh');
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd, encoding: 'utf8' });
  mkdirSync(root, { recursive: true });
  const origin = join(dir, 'origin.git');
  git(dir, 'init', '--quiet', '--bare', '-b', 'main', origin);
  git(dir, 'clone', '--quiet', origin, join(root, 'repo'));
  const repo = join(root, 'repo');
  git(repo, 'checkout', '--quiet', '-B', 'main');
  git(repo, 'config', 'user.name', 't');
  git(repo, 'config', 'user.email', 't@example.com');
  mkdirSync(join(repo, 'public', 'listening'), { recursive: true });
  mkdirSync(join(repo, 'scripts'));
  writeFileSync(join(repo, 'public', 'listening.json'), 'old');
  writeFileSync(join(repo, 'public', 'listening', 'a.jpg'), 'a');
  writeFileSync(join(repo, 'scripts', 'update_listening.mjs'),
    `import { writeFileSync } from 'node:fs'; writeFileSync('public/listening.json', 'new'); process.exit(${feedExit});`);
  git(repo, 'add', '-A');
  git(repo, 'commit', '--quiet', '-m', 'start');
  git(repo, 'push', '--quiet', 'origin', 'main');
  writeFileSync(join(root, 'env'), `NODE=${process.execPath}\n`);
  writeFileSync(join(root, 'history-sync.sh'), `#!/bin/bash\nexit ${syncExit}\n`, { mode: 0o755 });
  const job = spawnSync('/bin/bash', [JOB], { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: dir } });
  return { status: job.status, output: job.stdout + job.stderr, published: git(repo, 'show', 'origin/main:public/listening.json') };
}

test('refresh.sh publishes good data and exits non-zero when any source failed', t => {
  const ok = runJob(t, {});
  assert.deepEqual([ok.status, ok.published], [0, 'new'], ok.output);
  const sync = runJob(t, { syncExit: 7 });
  assert.deepEqual([sync.status, sync.published], [7, 'new'], sync.output);
  const podcasts = runJob(t, { feedExit: 3 });
  assert.deepEqual([podcasts.status, podcasts.published], [3, 'new'], podcasts.output);
  const music = runJob(t, { feedExit: 1 });
  assert.deepEqual([music.status, music.published], [1, 'old'], music.output);
});
