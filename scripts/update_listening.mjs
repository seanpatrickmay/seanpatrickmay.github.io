#!/usr/bin/env node
/**
 * Writes public/listening.json (top artists, tracks and genres from what I
 * played over the last four weeks, plus the podcasts I'm on) from my own media
 * server, replacing the Spotify feed.
 *
 * Music: Jellyfin's Playback Reporting plugin logs every play; the items give
 * artist, album and genres. Podcasts: Audiobookshelf's shows and my progress.
 * Neither server is public, so this runs from launchd on a home machine
 * (scripts/listening-local/), not GitHub Actions.
 *
 * Artwork is fetched already resized by the servers and saved next to the feed
 * (public/listening/<hash>.jpg): the servers are not public, so the page cannot
 * point at them. Files no longer referenced are removed.
 *
 * The public file carries names, play counts and dates only: no server ids,
 * clock times or devices.
 *
 * A Jellyfin failure (the server's machine asleep, say) keeps the last music
 * and still refreshes the podcasts; an Audiobookshelf failure keeps the last
 * podcasts and still refreshes the music. Only when neither refreshes does it
 * exit non-zero, leaving the last good file untouched. music_updated_at and
 * podcasts_updated_at record how old each half is.
 *
 * Environment variables:
 *   JELLYFIN_URL       default http://localhost:8096
 *   JELLYFIN_API_KEY   required
 *   ABS_URL            default http://localhost:13378
 *   ABS_TOKEN          Audiobookshelf API key; podcasts are skipped without it
 *   LISTENING_OUT      default public/listening.json
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WINDOW_DAYS, dayOf, playTime, rankListening, rankPodcasts } from '../lib/listening.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_OUT = resolve(__dirname, '..', 'public', 'listening.json');
const TIMEOUT_MS = 20_000;
const ART_PX = 160; // cards draw these at 40-56px; 160 covers 3x screens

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
  if (!key) throw new Error('JELLYFIN_API_KEY is not set');
  const headers = { Authorization: `MediaBrowser Token="${key}"`, 'Content-Type': 'application/json' };
  return {
    base,
    headers,
    get: (path, opts) => get(`${base}${path}`, headers, opts),
    async query(sql) {
      const resp = await fetch(`${base}/user_usage_stats/submit_custom_query`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ CustomQueryString: sql, ReplaceUserId: false }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!resp.ok) throw new Error(`Playback Reporting query: HTTP ${resp.status}`);
      return (await resp.json()).results ?? [];
    },
  };
}

/** Plays from the last WINDOW_DAYS (+ a week of slack: the plugin stores local time). */
export async function fetchPlays(jf) {
  const rows = await jf.query(
    `SELECT DateCreated, ItemId, ItemName FROM PlaybackActivity WHERE ItemType = 'Audio' ` +
    `AND DateCreated >= datetime('now', '-${WINDOW_DAYS + 7} days')`,
  );
  return rows.map(([stamp, itemId, itemName]) => ({ at: playTime(stamp), itemId, itemName }));
}

export async function fetchItems(jf, ids) {
  const items = new Map();
  const unique = [...new Set(ids)];
  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    const res = await jf.get(`/Items?Ids=${chunk.join(',')}&Fields=Genres`);
    for (const it of res.Items ?? []) {
      const artist = it.ArtistItems?.[0];
      items.set(it.Id, {
        name: it.Name,
        artist: artist?.Name ?? it.AlbumArtist ?? null,
        artistId: artist?.Id ?? null,
        albumId: it.AlbumId ?? null,
        genres: it.Genres ?? [],
      });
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

/** Feed artwork is often 3000px: shrink it with macOS's sips (this job runs on a Mac). */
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

/** Top artists and tracks (with artwork) and genres from Jellyfin's play log. */
async function fetchMusic(jf, artDir, publicBase, keep, now) {
  const plays = await fetchPlays(jf);
  const items = await fetchItems(jf, plays.map(p => p.itemId));
  const ranked = rankListening(plays, items, { now });

  const artists = [];
  for (const a of ranked.artists) {
    const image = await saveArt(artDir, publicBase, `artist:${a.name}`, [jfImage(jf, a.artistId), jfImage(jf, a.albumId)], keep);
    artists.push({ name: a.name, image, plays: a.plays });
  }
  const tracks = [];
  for (const t of ranked.tracks) {
    const image = await saveArt(artDir, publicBase, `album:${t.albumId ?? t.name}`, [jfImage(jf, t.albumId)], keep);
    tracks.push({ name: t.name, artist: t.artist, image, plays: t.plays });
  }
  return { plays: ranked.plays, artists, tracks, genres: ranked.genres };
}

const imageFile = path => path?.split('/').pop();

export async function refresh({ env = process.env, out = env.LISTENING_OUT || DEFAULT_OUT, now = Date.now() } = {}) {
  let previous = null;
  try {
    previous = JSON.parse(readFileSync(out, 'utf8'));
  } catch { /* first run */ }
  const stamp = new Date(now).toISOString();

  const artDir = join(dirname(out), 'listening');
  const publicBase = '/listening';
  mkdirSync(artDir, { recursive: true });
  const keep = new Set();

  // Jellyfin may live on a machine that sleeps (the laptop, reached over the
  // tailnet): keep the last music and still refresh the podcasts, rather than
  // letting a closed lid freeze the whole feed. music_updated_at says how old
  // the music half is, and check_freshness.mjs watches it.
  let music = null;
  let musicUpdatedAt = stamp;
  let musicError = null;
  try {
    music = await fetchMusic(jellyfin(env), artDir, publicBase, keep, now);
  } catch (err) {
    musicError = err;
    if (!previous) throw err;
    console.warn(`[listening] Jellyfin failed (${err.message}); keeping the last music.`);
    music = {
      plays: previous.plays ?? 0,
      artists: previous.artists ?? [],
      tracks: previous.tracks ?? [],
      genres: previous.genres ?? [],
    };
    musicUpdatedAt = previous.music_updated_at ?? previous.generated_at ?? null;
    for (const entry of [...music.artists, ...music.tracks]) if (entry.image) keep.add(imageFile(entry.image));
  }

  let podcasts = previous?.podcasts ?? [];
  let podcastsUpdatedAt = previous?.podcasts_updated_at ?? previous?.generated_at ?? null;
  let podcastsRefreshed = false;
  try {
    const pods = await fetchPodcasts(env);
    if (pods) {
      podcasts = [];
      for (const show of pods.shows) {
        const image = await saveArt(artDir, publicBase, `podcast:${show.title}`, pods.covers(show.id), keep);
        podcasts.push({
          title: show.title,
          author: show.author,
          image,
          episode: show.episode,
          progress: show.progress == null ? null : Math.round(show.progress * 100) / 100,
          listened_on: dayOf(show.last),
        });
      }
      podcastsUpdatedAt = stamp;
      podcastsRefreshed = true;
    }
  } catch (err) {
    console.warn(`[listening] Audiobookshelf failed (${err.message}); keeping the last podcasts.`);
  }
  // Nothing new from either server: leave the last file exactly as it was.
  if (musicError && !podcastsRefreshed) {
    throw new Error(`Jellyfin failed (${musicError.message}) and no podcasts were refreshed`);
  }
  // Artwork for kept podcasts must survive the clean-up below.
  for (const p of podcasts) if (p.image) keep.add(imageFile(p.image));

  const feed = {
    generated_at: stamp,
    music_updated_at: musicUpdatedAt,
    podcasts_updated_at: podcastsUpdatedAt,
    window_days: WINDOW_DAYS,
    plays: music.plays,
    artists: music.artists,
    tracks: music.tracks,
    genres: music.genres,
    podcasts,
  };
  writeFileSync(out, `${JSON.stringify(feed, null, 2)}\n`);
  for (const file of readdirSync(artDir)) {
    if (!keep.has(file)) unlinkSync(join(artDir, file));
  }
  return feed;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  refresh()
    .then(feed => console.log(
      `listening.json: ${feed.plays} plays, ${feed.artists.length} artists, ${feed.tracks.length} tracks, ` +
      `${feed.genres.length} genres, ${feed.podcasts.length} podcasts`,
    ))
    .catch(err => {
      console.error(`[listening] ${err.message}; kept the last file.`);
      process.exit(1);
    });
}
