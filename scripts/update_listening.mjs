#!/usr/bin/env node
/**
 * Writes public/listening.json (top artists, tracks and genres from what I
 * played over the last four weeks, plus the podcasts I'm on) from my own media
 * server, replacing the Spotify feed.
 *
 * Music: the listening history on this Mac (history.sqlite), which
 * scripts/listening-local/history-sync.sh brings up to date before each run.
 * It is opened read-only. Jellyfin, which plays the music, supplies artwork.
 * Podcasts: Audiobookshelf's shows and my progress. All of it lives on this
 * Mac, so this runs from launchd (scripts/listening-local/), not GitHub Actions.
 *
 * Artwork is fetched already resized by the servers and saved next to the feed
 * (public/listening/<hash>.jpg): the servers are not public, so the page cannot
 * point at them. Files no longer referenced are removed.
 *
 * The public file carries names, play counts and dates only: no server ids,
 * clock times or devices.
 *
 * Exit codes:
 *   0  everything was refreshed
 *   1  the music failed (history unreadable, not synced lately, or no plays in
 *      the window); the last good file is untouched
 *   3  the music was refreshed but Audiobookshelf failed; the file is good to
 *      publish and keeps the last podcasts
 * Missing artwork is only a warning.
 *
 * Environment variables:
 *   LISTENING_HISTORY  default ~/.hq/listening/history.sqlite
 *   JELLYFIN_URL       default http://localhost:8096
 *   JELLYFIN_API_KEY   optional: finds artist and album artwork that the
 *                      tracks themselves do not carry
 *   ABS_URL            default http://localhost:13378
 *   ABS_TOKEN          Audiobookshelf API key; podcasts are skipped without it
 *   LISTENING_OUT      default public/listening.json
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WINDOW_DAYS, dayOf, rankListening, rankPodcasts } from '../lib/listening.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_OUT = resolve(__dirname, '..', 'public', 'listening.json');
export const EXIT_PODCASTS_FAILED = 3;
const DEFAULT_HISTORY = join(homedir(), '.hq', 'listening', 'history.sqlite');
// The sync runs every 12 hours. Without this limit a sync that stopped would
// keep publishing old plays under a new generated_at, and nothing would notice.
const MAX_SYNC_AGE_DAYS = 3;
const TIMEOUT_MS = 20_000;
const ART_PX = 160; // cards draw these at 40-56px; 160 covers 3x screens
const MAX_ART_TRIES = 12;

async function get(url, headers, { as = 'json' } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(url, { headers, signal: controller.signal });
    if (!resp.ok) {
      const err = new Error(`HTTP ${resp.status} from ${new URL(url).pathname}`);
      err.status = resp.status;
      throw err;
    }
    return as === 'bytes' ? Buffer.from(await resp.arrayBuffer()) : resp.json();
  } finally {
    clearTimeout(timer);
  }
}

function jellyfin(env) {
  const base = (env.JELLYFIN_URL || 'http://localhost:8096').replace(/\/$/, '');
  const key = env.JELLYFIN_API_KEY;
  const headers = key ? { Authorization: `MediaBrowser Token="${key}"` } : {};
  return { hasKey: Boolean(key), get: (path, opts) => get(`${base}${path}`, headers, opts) };
}

/**
 * Read-only. A WAL database with no -wal file beside it has nothing pending and
 * can be opened as immutable, which avoids creating side files next to it.
 */
function openHistory(path) {
  if (!existsSync(path)) throw new Error(`no listening history at ${path}`);
  if (existsSync(`${path}-wal`)) return new DatabaseSync(path, { readOnly: true });
  const url = pathToFileURL(path);
  url.searchParams.set('immutable', '1');
  return new DatabaseSync(url, { readOnly: true });
}

// Where the history gets plays on my own server. jellyfin_userdata is left out
// of the plays: its totals include skipped tracks and carry only the last date.
const PLAY_SOURCES = `('curator_session', 'curator_activity', 'curator_playcount')`;
// The session and activity logs can both record one listen; the history's own
// tools treat the same track within 15 minutes as that one listen.
const SAME_LISTEN_S = 900;

const splitTags = text => String(text ?? '').split(',').map(t => t.trim()).filter(Boolean);

/**
 * Finished plays from the last WINDOW_DAYS, in the shape rankListening takes,
 * plus the server ids of the tracks that may carry an artist's or album's
 * artwork. Throws when the history cannot be trusted to be current.
 */
export function readHistory(path, { now = Date.now() } = {}) {
  const db = openHistory(path);
  try {
    const { synced } = db.prepare(`SELECT MAX(last_ingested_at) AS synced FROM sources WHERE source IN ${PLAY_SOURCES}`).get();
    const age = (now / 1000 - (synced ?? 0)) / 86_400;
    if (!synced) throw new Error('the listening history has never been synced');
    if (age > MAX_SYNC_AGE_DAYS) throw new Error(`the listening history was last synced ${age.toFixed(1)} days ago`);

    const rows = db.prepare(`
      SELECT p.ts, p.play_count, p.artist, p.track, p.genres, p.external_id, p.norm_artist, p.norm_track,
        (SELECT u.genres FROM plays u
          WHERE u.source = 'jellyfin_userdata' AND u.genres != '' AND u.norm_artist = p.norm_artist AND u.norm_track = p.norm_track
          LIMIT 1) AS track_genres
      FROM plays p
      WHERE p.source IN ${PLAY_SOURCES} AND p.kind = 'completed' AND p.media_type = 'music' AND p.ts BETWEEN ? AND ?
        AND NOT (p.source = 'curator_activity' AND EXISTS (
          SELECT 1 FROM plays s
          WHERE s.source = 'curator_session' AND s.kind = 'completed'
            AND s.norm_artist = p.norm_artist AND s.norm_track = p.norm_track
            AND ABS(s.ts - p.ts) <= ${SAME_LISTEN_S}))
      ORDER BY p.ts`).all(now / 1000 - WINDOW_DAYS * 86_400, now / 1000);
    if (!rows.length) throw new Error(`the listening history has no plays in the last ${WINDOW_DAYS} days`);

    const plays = [];
    const items = new Map();
    for (const r of rows) {
      const itemId = r.external_id || `${r.norm_artist}\u0000${r.norm_track}`;
      for (let i = 0; i < r.play_count; i += 1) plays.push({ at: r.ts * 1000, itemId });
      items.set(itemId, {
        name: r.track,
        artist: r.artist || null,
        artistId: null,
        albumId: null,
        // The track's own tags, else the first of the artist's (a long list,
        // most fitting first), so one play does not count for ten genres.
        genres: r.track_genres ? splitTags(r.track_genres) : splitTags(r.genres).slice(0, 1),
      });
    }

    const library = db.prepare(`
      SELECT DISTINCT external_id AS id, artist, track, norm_artist, norm_album FROM plays
      WHERE source IN ('jellyfin_userdata', 'curator_session', 'curator_activity', 'curator_playcount')
        AND media_type = 'music' AND external_id != ''
      ORDER BY external_id`).all();
    const same = (a, b) => (a ?? '').toLowerCase() === (b ?? '').toLowerCase();
    const ids = found => [...new Set(found.map(r => r.id))].slice(0, MAX_ART_TRIES);
    return {
      plays,
      items,
      artistArt: name => ids(library.filter(r => same(r.artist, name))),
      /** The track's album, and the tracks on it with this one first. */
      trackArt({ name, artist }) {
        const own = library.filter(r => same(r.track, name) && same(r.artist, artist));
        const album = own.find(r => r.norm_album)?.norm_album ?? null;
        const rest = album ? library.filter(r => r.norm_album === album && r.norm_artist === own[0].norm_artist) : [];
        return { album, ids: ids([...own, ...rest]) };
      },
    };
  } finally {
    db.close();
  }
}

/** Library entries for the plays, which know the artist's and album's own artwork. Needs the API key. */
export async function fetchItems(jf, ids) {
  const items = new Map();
  const unique = [...new Set(ids)];
  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    const res = await jf.get(`/Items?Ids=${chunk.join(',')}`);
    for (const it of res.Items ?? []) {
      items.set(it.Id, { artistId: it.ArtistItems?.[0]?.Id ?? null, albumId: it.AlbumId ?? null });
    }
  }
  return items;
}

async function getText(url) {
  const resp = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} from ${new URL(url).host}`);
  return resp.text();
}

/** The show artwork a podcast RSS feed names: <itunes:image href> or <image><url>. */
export function feedImage(xml) {
  const head = String(xml ?? '').split(/<item[\s>]/)[0];
  return head.match(/<itunes:image[^>]*href="([^"]+)"/)?.[1]
    ?? head.match(/<image>[\s\S]*?<url>\s*(?:<!\[CDATA\[)?([^<\]]+)/)?.[1]?.trim()
    ?? null;
}

/** Feed artwork is often 3000px: shrink it with macOS's sips (this job runs on the Mac). */
function shrink(bytes) {
  const dir = mkdtempSync(join(tmpdir(), 'listening-'));
  try {
    const src = join(dir, 'in');
    const dst = join(dir, 'out.jpg');
    writeFileSync(src, bytes);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', String(ART_PX), src, '--out', dst], { stdio: 'ignore' });
    return readFileSync(dst);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const artName = key => `${createHash('sha1').update(key).digest('hex').slice(0, 12)}.jpg`;

/** Saves the first source that has an image; returns its public path, or null. */
async function saveArt(dir, publicBase, key, sources, keep) {
  const file = artName(key);
  for (const fetchImage of sources) {
    try {
      const bytes = await fetchImage();
      if (!bytes?.length) continue;
      writeFileSync(join(dir, file), bytes);
      keep.add(file);
      return `${publicBase}/${file}`;
    } catch (err) {
      if (err.status !== 404) console.warn(`[listening] artwork: ${err.message}`);
    }
  }
  return null;
}

function jfImage(jf, id) {
  return () => id
    ? jf.get(`/Items/${id}/Images/Primary?fillWidth=${ART_PX}&fillHeight=${ART_PX}&quality=85&format=Jpg`, { as: 'bytes' })
    : null;
}

export async function fetchPodcasts(env) {
  const base = (env.ABS_URL || 'http://localhost:13378').replace(/\/$/, '');
  if (!env.ABS_TOKEN) return null;
  const headers = { Authorization: `Bearer ${env.ABS_TOKEN}` };
  const abs = path => get(`${base}${path}`, headers);

  const { libraries = [] } = await abs('/api/libraries');
  const shows = [];
  for (const lib of libraries.filter(l => l.mediaType === 'podcast')) {
    const { results = [] } = await abs(`/api/libraries/${lib.id}/items?limit=200`);
    for (const item of results) {
      const meta = item.media?.metadata ?? {};
      shows.push({ id: item.id, title: meta.title, author: meta.author, imageUrl: meta.imageUrl, feedUrl: meta.feedUrl, episodes: [] });
    }
  }
  const me = await abs('/api/me');
  const progress = (me.mediaProgress ?? []).map(p => ({
    libraryItemId: p.libraryItemId,
    episodeId: p.episodeId,
    progress: p.progress,
    isFinished: p.isFinished,
    lastUpdate: p.lastUpdate,
  }));
  // Episode titles only for the shows that will be shown with one.
  const ranked = rankPodcasts(shows, progress);
  for (const show of ranked) {
    const full = await abs(`/api/items/${show.id}`);
    shows.find(s => s.id === show.id).episodes = (full.media?.episodes ?? []).map(e => ({ id: e.id, title: e.title }));
  }
  return {
    shows: rankPodcasts(shows, progress),
    // The show's own cover in Audiobookshelf, else the feed's artwork (shows
    // added without one have only the feed's URL). Saved locally either way.
    covers: id => [
      () => get(`${base}/api/items/${id}/cover?width=${ART_PX}&format=jpeg`, headers, { as: 'bytes' }),
      async () => {
        const show = shows.find(s => s.id === id);
        const url = show?.imageUrl || (show?.feedUrl && feedImage(await getText(show.feedUrl)));
        return url ? shrink(await get(url, {}, { as: 'bytes' })) : null;
      },
    ],
  };
}

export async function refresh({ env = process.env, out = env.LISTENING_OUT || DEFAULT_OUT, now = Date.now() } = {}) {
  let previous = null;
  try {
    previous = JSON.parse(readFileSync(out, 'utf8'));
  } catch { /* first run */ }

  const history = readHistory(env.LISTENING_HISTORY || DEFAULT_HISTORY, { now });
  const jf = jellyfin(env);
  if (jf.hasKey) {
    try {
      const found = await fetchItems(jf, history.plays.map(p => p.itemId).filter(id => /^[0-9a-f]{32}$/.test(id)));
      for (const [id, item] of found) {
        Object.assign(history.items.get(id) ?? {}, item);
      }
    } catch (err) {
      console.warn(`[listening] Jellyfin library lookup failed (${err.message}); some artwork may be missing.`);
    }
  }
  const ranked = rankListening(history.plays, history.items, { now });

  const artDir = join(dirname(out), 'listening');
  const publicBase = '/listening';
  mkdirSync(artDir, { recursive: true });
  const keep = new Set();
  // The last file's artwork, for when Jellyfin is down or no longer has it.
  const lastArt = entry => {
    const file = entry?.image?.split('/').pop();
    if (!file || !existsSync(join(artDir, file))) return null;
    keep.add(file);
    return entry.image;
  };

  const artists = [];
  for (const a of ranked.artists) {
    const sources = [a.artistId, a.albumId, ...history.artistArt(a.name)].map(id => jfImage(jf, id));
    const image = await saveArt(artDir, publicBase, `artist:${a.name}`, sources, keep)
      ?? lastArt(previous?.artists?.find(p => p.name === a.name));
    artists.push({ name: a.name, image, plays: a.plays });
  }
  const tracks = [];
  for (const t of ranked.tracks) {
    const { album, ids } = history.trackArt(t);
    const sources = [t.albumId, ...ids].map(id => jfImage(jf, id));
    const image = await saveArt(artDir, publicBase, `album:${t.artist}:${album ?? t.name}`, sources, keep)
      ?? lastArt(previous?.tracks?.find(p => p.name === t.name && p.artist === t.artist));
    tracks.push({ name: t.name, artist: t.artist, image, plays: t.plays });
  }

  let podcasts = previous?.podcasts ?? [];
  let podcastsFailed = false;
  try {
    const pods = await fetchPodcasts(env);
    if (pods) {
      podcasts = [];
      for (const show of pods.shows) {
        const image = await saveArt(artDir, publicBase, `podcast:${show.title}`, pods.covers(show.id), keep)
          ?? lastArt(previous?.podcasts?.find(p => p.title === show.title));
        podcasts.push({
          title: show.title,
          author: show.author,
          image,
          episode: show.episode,
          progress: show.progress == null ? null : Math.round(show.progress * 100) / 100,
          listened_on: dayOf(show.last),
        });
      }
    }
  } catch (err) {
    podcastsFailed = true;
    podcasts = previous?.podcasts ?? [];
    console.error(`[listening] Audiobookshelf failed (${err.message}); keeping the last podcasts.`);
  }
  // Artwork for kept podcasts must survive the clean-up below.
  for (const p of podcasts) if (p.image) keep.add(p.image.split('/').pop());

  const feed = {
    generated_at: new Date(now).toISOString(),
    window_days: WINDOW_DAYS,
    plays: ranked.plays,
    artists,
    tracks,
    genres: ranked.genres,
    podcasts,
  };
  writeFileSync(out, `${JSON.stringify(feed, null, 2)}\n`);
  for (const file of readdirSync(artDir)) {
    if (!keep.has(file)) unlinkSync(join(artDir, file));
  }
  return { feed, podcastsFailed };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  refresh()
    .then(({ feed, podcastsFailed }) => {
      console.log(
        `listening.json: ${feed.plays} plays, ${feed.artists.length} artists, ${feed.tracks.length} tracks, ` +
        `${feed.genres.length} genres, ${feed.podcasts.length} podcasts`,
      );
      if (podcastsFailed) process.exitCode = EXIT_PODCASTS_FAILED;
    })
    .catch(err => {
      console.error(`[listening] ${err.message}; kept the last file.`);
      process.exitCode = 1;
    });
}
