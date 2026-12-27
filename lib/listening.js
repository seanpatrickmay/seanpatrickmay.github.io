// Ranking for the listening cards, from what I actually played on my own music
// server (Jellyfin) rather than Spotify.
//
// Pure functions only: scripts/update_listening.mjs fetches, this ranks, and the
// tests pin the ranking without a server.

export const WINDOW_DAYS = 28;
export const MAX_ARTISTS = 10;
export const MAX_TRACKS = 10;
export const MAX_GENRES = 6;
export const MAX_PODCASTS = 4;

// Tags arrive in whatever language and spelling the file was tagged in.
const GENRE_ALIASES = {
  classique: 'classical',
  klassik: 'classical',
  'classical music': 'classical',
  'hip hop': 'hip-hop',
  'hiphop': 'hip-hop',
  'rap/hip hop': 'hip-hop',
  'hip-hop/rap': 'hip-hop',
  'r&b/soul': 'r&b',
  rnb: 'r&b',
  'electronica': 'electronic',
  'electro': 'electronic',
};
// Placeholders taggers write when they know nothing; not a genre anyone plays.
const NOT_GENRES = new Set(['', 'other', 'unknown', 'misc', 'various', 'genre']);

export function normalizeGenre(raw) {
  const key = String(raw ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const name = GENRE_ALIASES[key] ?? key;
  return NOT_GENRES.has(name) ? null : name;
}

function bump(map, key, seed, at) {
  const row = map.get(key) ?? { ...seed, plays: 0, last: 0 };
  row.plays += 1;
  row.last = Math.max(row.last, at || 0);
  map.set(key, row);
  return row;
}

// Most plays first; a tie goes to whatever was played more recently, then by
// name, so a re-run over the same plays writes the same file.
const byPlays = (a, b) => b.plays - a.plays || b.last - a.last || a.name.localeCompare(b.name);

/**
 * plays: [{ at (ms), itemId }], one per finished listen.
 * items: Map itemId -> { name, artist, artistId, albumId, genres[] }; a play
 * without one is not counted.
 */
export function rankListening(plays, items, { now = Date.now(), windowDays = WINDOW_DAYS } = {}) {
  const since = now - windowDays * 86_400_000;
  const artists = new Map();
  const tracks = new Map();
  const genres = new Map();
  let total = 0;

  for (const play of plays ?? []) {
    const at = Number(play?.at);
    if (!(at >= since && at <= now)) continue;
    const item = items?.get?.(play.itemId);
    if (!item?.name) continue;
    const { name, artist } = item;
    total += 1;

    if (artist) {
      bump(artists, artist.toLowerCase(), { name: artist, artistId: item.artistId ?? null, albumId: item.albumId ?? null }, at);
    }
    bump(tracks, `${name}\u0000${artist ?? ''}`.toLowerCase(), { name, artist: artist ?? null, albumId: item.albumId ?? null }, at);

    const seen = new Set();
    for (const raw of item.genres ?? []) {
      const genre = normalizeGenre(raw);
      if (!genre || seen.has(genre)) continue;
      seen.add(genre);
      bump(genres, genre, { name: genre }, at);
    }
  }

  const genreRows = [...genres.values()].sort(byPlays);
  const tagged = genreRows.reduce((sum, g) => sum + g.plays, 0);

  return {
    plays: total,
    artists: [...artists.values()].sort(byPlays).slice(0, MAX_ARTISTS),
    tracks: [...tracks.values()].sort(byPlays).slice(0, MAX_TRACKS),
    // share: percent of the genre-tagged plays, so the chart adds up to what
    // it claims. A play tagged with two genres counts toward both.
    genres: genreRows.slice(0, MAX_GENRES).map(g => ({
      name: g.name,
      plays: g.plays,
      share: tagged ? Math.round((g.plays / tagged) * 100) : 0,
    })),
  };
}

/**
 * Podcasts from Audiobookshelf: each subscribed show with the episode I am on.
 * shows: [{ id, title, author, episodes: [{ id, title }] }]
 * progress: [{ libraryItemId, episodeId, progress (0-1), isFinished, lastUpdate (ms) }]
 * Shows I have listened to come first, most recent first; the rest follow by title.
 */
export function rankPodcasts(shows, progress, { limit = MAX_PODCASTS } = {}) {
  const latest = new Map();
  for (const row of progress ?? []) {
    if (!row?.episodeId) continue;
    const prev = latest.get(row.libraryItemId);
    if (!prev || (row.lastUpdate ?? 0) > (prev.lastUpdate ?? 0)) latest.set(row.libraryItemId, row);
  }

  return (shows ?? [])
    .map(show => {
      const row = latest.get(show.id);
      const episode = row ? (show.episodes ?? []).find(e => e.id === row.episodeId) : null;
      return {
        id: show.id,
        title: show.title,
        author: show.author ?? null,
        episode: episode?.title ?? null,
        progress: row && !row.isFinished ? Math.max(0, Math.min(1, Number(row.progress) || 0)) : row ? 1 : null,
        last: row?.lastUpdate ?? 0,
      };
    })
    .filter(show => show.title)
    .sort((a, b) => b.last - a.last || a.title.localeCompare(b.title))
    .slice(0, limit);
}

/** YYYY-MM-DD in UTC, the only time detail the public feed carries. */
export function dayOf(ms) {
  return ms ? new Date(ms).toISOString().slice(0, 10) : null;
}
