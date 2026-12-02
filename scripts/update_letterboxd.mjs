#!/usr/bin/env node
/**
 * Fetches the Letterboxd diary and writes public/letterboxd.json.
 *
 * Usage: LETTERBOXD_USER=<username> node scripts/update_letterboxd.mjs
 *
 * Letterboxd's API is closed to personal projects, but every profile has a
 * public RSS feed (letterboxd.com/<user>/rss/) carrying the most recent 50
 * diary entries plus lists. No token is needed.
 *
 * Fifty entries is not a year, so the diary accumulates: each run merges the
 * feed into the `diary` already in the output file. An entry the feed should
 * still contain (logged after the feed's oldest entry) but no longer does was
 * deleted on Letterboxd, and is dropped here too. Entries watched more than a
 * year ago are trimmed, beyond the few the "recently watched" shelf shows.
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT = resolve(__dirname, '..', 'public', 'letterboxd.json');

// Feeds the horizontal "recently watched" shelf.
const MAX_RECENT = 12;
// The feed holds this many diary entries; fewer means it holds all of them.
const FEED_CAP = 50;
const REVIEW_CHARS = 280;
const TIMEOUT_MS = 15_000;
const RETRIES = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
// Shelf covers render at 52x76; this is 2x for retina, about 15KB each.
const POSTER_SIZE = '0-150-0-225';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text) {
  return String(text ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
}

/** The text of the first <tag>, CDATA unwrapped, or null. */
function tag(xml, name) {
  const match = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  if (!match) return null;
  return match[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1').trim();
}

/** The review written in a diary entry's description, or null for a plain log. */
export function reviewText(description) {
  const paragraphs = [...String(description ?? '').matchAll(/<p>([\s\S]*?)<\/p>/g)]
    .map((m) => m[1])
    .filter((p) => !/<img\s/i.test(p))
    .map((p) => decode(p.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .filter((p) => !/^Watched on \w+ \w+ \d+, \d{4}\.?$/.test(p))
    .filter((p) => !/^This review may contain spoilers\.?$/i.test(p));
  return paragraphs.length ? paragraphs.join('\n\n') : null;
}

/** Cut at a word boundary, with an ellipsis when anything was cut. */
export function excerpt(text, max = REVIEW_CHARS) {
  if (!text || text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 40)).replace(/[\s,;:.–—-]+$/, '')}…`;
}

/** Swap the poster's size segment for a shelf-sized one. */
export function posterUrl(url) {
  return url ? url.replace(/-0-\d+-0-\d+-crop/, `-${POSTER_SIZE}-crop`) : null;
}

/**
 * One RSS <item> → a diary entry, or null for lists and anything else.
 *
 * The key is the entry's own path (`<film>/` or `<film>/<n>/` for the nth
 * viewing). The guid is not stable: adding a review to a logged watch turns
 * letterboxd-watch-N into letterboxd-review-M.
 */
export function toEntry(item) {
  const watchedDate = tag(item, 'letterboxd:watchedDate');
  const link = decode(tag(item, 'link'));
  const path = link?.match(/letterboxd\.com\/[^/]+\/film\/(.+?)\/?$/)?.[1];
  if (!watchedDate || !path) return null;

  const slug = path.split('/')[0];
  const description = tag(item, 'description') ?? '';
  const spoilers = /\(contains spoilers\)\s*$/.test(decode(tag(item, 'title')));
  const review = reviewText(description);
  const loggedAt = Date.parse(tag(item, 'pubDate') ?? '');

  return {
    key: path,
    title: decode(tag(item, 'letterboxd:filmTitle')),
    year: tag(item, 'letterboxd:filmYear') ?? '',
    rating: Number(tag(item, 'letterboxd:memberRating')) || 0,
    liked: tag(item, 'letterboxd:memberLike') === 'Yes',
    rewatch: tag(item, 'letterboxd:rewatch') === 'Yes',
    watchedDate,
    loggedAt: Number.isFinite(loggedAt) ? new Date(loggedAt).toISOString() : null,
    poster: posterUrl(description.match(/<img\s+src="([^"]+)"/)?.[1] ?? null),
    link,
    filmLink: `https://letterboxd.com/film/${slug}/`,
    tmdbId: tag(item, 'tmdb:movieId') ?? tag(item, 'tmdb:tvId') ?? null,
    review: review ? excerpt(review) : null,
    spoilers,
  };
}

/** Every diary entry in a feed, in feed order (newest logged first). */
export function parseFeed(xml) {
  return [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => toEntry(m[1])).filter(Boolean);
}

const byWatched = (a, b) =>
  (a.watchedDate < b.watchedDate ? 1 : a.watchedDate > b.watchedDate ? -1 : 0) ||
  (Date.parse(b.loggedAt ?? '') || 0) - (Date.parse(a.loggedAt ?? '') || 0);

/**
 * The stored diary updated with a fresh feed: feed entries replace their
 * stored copies, stored entries the feed has rolled past are kept, and stored
 * entries the feed should still hold but does not are dropped as deleted.
 */
export function mergeDiary(stored, feed, now = Date.now()) {
  const fresh = new Map(feed.map((e) => [e.key, e]));
  const complete = feed.length < FEED_CAP;
  const oldestLogged = Math.min(...feed.map((e) => Date.parse(e.loggedAt ?? '') || Infinity));

  const kept = (stored ?? []).filter((e) => {
    if (fresh.has(e.key)) return false;
    if (complete) return false;
    const logged = Date.parse(e.loggedAt ?? '');
    return !(logged > oldestLogged);
  });

  const yearAgo = new Date(now - 366 * DAY_MS).toISOString().slice(0, 10);
  return [...fresh.values(), ...kept]
    .sort(byWatched)
    .filter((e, i) => i < MAX_RECENT || e.watchedDate >= yearAgo);
}

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });

/** The trailing year by watch date: totals plus films per calendar month. */
export function yearStats(diary, now = Date.now()) {
  const today = new Date(now).toISOString().slice(0, 10);
  const yearAgo = new Date(now - 365 * DAY_MS).toISOString().slice(0, 10);
  const inYear = diary.filter((e) => e.watchedDate > yearAgo && e.watchedDate <= today);
  const rated = inYear.filter((e) => e.rating > 0);

  const thisMonth = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth() - 11 + i, 1));
    const month = d.toISOString().slice(0, 7);
    return { month, label: MONTH.format(d), films: inYear.filter((e) => e.watchedDate.startsWith(month)).length };
  });

  return {
    films: inYear.length,
    rewatches: inYear.filter((e) => e.rewatch).length,
    liked: inYear.filter((e) => e.liked).length,
    avgRating: rated.length ? Math.round((rated.reduce((s, e) => s + e.rating, 0) / rated.length) * 100) / 100 : 0,
    months,
  };
}

/** Build public/letterboxd.json from the merged diary. */
export function buildOutput(username, diary, now = Date.now()) {
  const shelf = ({ key, loggedAt, review, spoilers, ...entry }) => entry;
  const latestReview = diary.find((e) => e.review && !e.spoilers);
  return {
    generated_at: new Date(now).toISOString(),
    profileUrl: `https://letterboxd.com/${username}/`,
    recentlyWatched: diary.slice(0, MAX_RECENT).map(shelf),
    year: yearStats(diary, now),
    latestReview: latestReview
      ? { ...shelf(latestReview), review: latestReview.review }
      : null,
    // The page never renders this; it is the history the next run merges into.
    diary,
  };
}

/** GET the feed; retries rate limits, 5xx, dropped connections and timeouts. */
export async function fetchFeed(username, { fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const url = `https://letterboxd.com/${encodeURIComponent(username)}/rss/`;
  for (let attempt = 1; ; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let resp;
    try {
      resp = await fetchImpl(url, {
        signal: controller.signal,
        headers: { 'user-agent': 'seanpatrickmay.github.io film card', accept: 'application/rss+xml' },
      });
    } catch (err) {
      if (attempt < RETRIES) {
        await sleep(2000 * attempt);
        continue;
      }
      throw new Error(`network error after ${RETRIES} attempts: ${err.message}`);
    } finally {
      clearTimeout(timer);
    }
    if ((resp.status === 429 || resp.status >= 500) && attempt < RETRIES) {
      await sleep(2000 * attempt);
      continue;
    }
    if (resp.status === 404) throw new Error(`no Letterboxd user "${username}"`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.text();
  }
}

function readStored() {
  if (!existsSync(OUTPUT)) return [];
  try {
    return JSON.parse(readFileSync(OUTPUT, 'utf8')).diary ?? [];
  } catch {
    return [];
  }
}

async function main() {
  const username = process.env.LETTERBOXD_USER?.trim();
  if (!username) throw new Error('LETTERBOXD_USER is not set');

  console.log(`Fetching Letterboxd diary for ${username}...`);
  const feed = parseFeed(await fetchFeed(username));
  console.log(`  feed: ${feed.length} diary entries`);

  // An empty feed is far likelier to be a markup change or a private profile
  // than a deleted diary. Writing it would blank the card, so keep the file.
  if (!feed.length) throw new Error(`no diary entries in the feed — keeping the existing ${OUTPUT}`);

  const stored = readStored();
  const diary = mergeDiary(stored, feed);
  const output = buildOutput(username, diary);
  writeFileSync(OUTPUT, JSON.stringify(output, null, 2) + '\n');
  console.log(`  diary: ${diary.length} entries kept (${stored.length} before)`);
  console.log(`  past 12 months: ${output.year.films} films, avg ★${output.year.avgRating}`);
  console.log(`Written to ${OUTPUT}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('Fatal:', err.message);
    process.exit(1);
  });
}
