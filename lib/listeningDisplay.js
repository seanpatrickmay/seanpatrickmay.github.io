// Pure helpers for the genres and podcasts cards (tested in listeningDisplay.test.mjs).

export const LABEL_R = 21; // the ring that carries the genres
export const LABEL_W = 15;
export const CIRC = 2 * Math.PI * LABEL_R;
const GAP = 1.6; // between segments, in ring units
export const GROOVES = [55, 50.5, 46, 41.5, 37];

/** Arc lengths and offsets for each genre, starting at 12 o'clock, clockwise. */
export function ringSegments(genres) {
  const total = genres.reduce((sum, g) => sum + (Number(g.share) || 0), 0) || 1;
  const gap = genres.length > 1 ? GAP : 0;
  let start = 0;
  return genres.map(g => {
    const len = ((Number(g.share) || 0) / total) * CIRC;
    const seg = { name: g.name, dash: Math.max(0.5, len - gap), offset: start ? -start : 0 };
    start += len;
    return seg;
  });
}


const DAY_MS = 86_400_000;

export function listenedLabel(day, generatedAt) {
  if (!day) return null;
  const then = Date.parse(`${day}T00:00:00Z`);
  const now = Date.parse(generatedAt ?? '');
  if (Number.isNaN(then) || Number.isNaN(now)) return null;
  const days = Math.max(0, Math.floor((now - then) / DAY_MS));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  return `${Math.round(days / 7)} weeks ago`;
}

export function progressLabel(progress) {
  if (progress == null) return null;
  if (progress >= 1) return 'finished';
  const pct = Math.round(progress * 100);
  return pct < 1 ? 'just started' : `${pct}% in`;
}
