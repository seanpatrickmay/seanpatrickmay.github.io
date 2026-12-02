import StaleBadge from '@/components/ui/StaleBadge';
import { CIRC, GROOVES, LABEL_R, LABEL_W, ringSegments } from '@/lib/listeningDisplay';

/**
 * Top genres as a vinyl record: the coloured label in the middle is split by
 * each genre's share of my plays, with a legend of exact percentages beside it.
 *
 * The board already carries bar charts (training, reading), and the old sticker
 * cloud scattered rotated pills of mismatched sizes that read as noise once a
 * genre name ran long. A record says "music" before a word is read, a ring of
 * shares carries the proportion at a glance, and the legend gives the numbers.
 *
 * Shares come from listening.json: each genre's percent of the genre-tagged
 * plays, so the ring adds up to what it claims. Everything is a pure function
 * of the props, so server and client render the same markup.
 */

// Bright enough to read on the black disc in either theme; ordered so the
// leader gets the strongest colour. stroke-* for the ring, bg-* for the legend.
const COLORS = [
  { stroke: 'stroke-teal-400', bg: 'bg-teal-400' },
  { stroke: 'stroke-amber-300', bg: 'bg-amber-300' },
  { stroke: 'stroke-rose-400', bg: 'bg-rose-400' },
  { stroke: 'stroke-indigo-400', bg: 'bg-indigo-400' },
  { stroke: 'stroke-lime-300', bg: 'bg-lime-300' },
  { stroke: 'stroke-orange-300', bg: 'bg-orange-300' },
];

const cap = s => s.replace(/(^|[\s/-])(\p{L})/gu, (m, sep, ch) => sep + ch.toUpperCase());

export default function GenresCard({ genres = [], window: windowLabel, staleness }) {
  if (!genres.length) return null;
  const segments = ringSegments(genres);
  const summary = genres.map(g => `${g.name} ${g.share}%`).join(', ');

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          💿 top genres{' '}
          <span className="font-medium normal-case tracking-normal text-slate-500 dark:text-slate-400">
            · {windowLabel}
          </span>
        </div>
        <StaleBadge staleness={staleness} />
      </div>

      <div className="mt-2 flex items-center gap-4">
        <svg
          viewBox="0 0 120 120"
          role="img"
          aria-label={`Share of my plays by genre: ${summary}`}
          className="h-28 w-28 flex-none drop-shadow-md motion-safe:transition-transform motion-safe:duration-700 motion-safe:hover:rotate-[25deg]"
        >
          {/* rim: keeps the disc's edge visible on the dark card */}
          <circle cx="60" cy="60" r="58.5" strokeWidth="1" className="fill-stone-900 stroke-stone-700 dark:fill-zinc-800 dark:stroke-zinc-500" />
          {GROOVES.map(r => (
            <circle key={r} cx="60" cy="60" r={r} fill="none" strokeWidth="0.7" className="stroke-white/15 dark:stroke-white/20" />
          ))}
          {/* sheen across the grooves */}
          <path d="M60 4 A56 56 0 0 1 108 32" fill="none" strokeWidth="5" strokeLinecap="round" className="stroke-white/15" />
          <g transform="rotate(-90 60 60)">
            {segments.map((seg, i) => (
              <circle
                key={seg.name}
                cx="60"
                cy="60"
                r={LABEL_R}
                fill="none"
                strokeWidth={LABEL_W}
                strokeDasharray={`${seg.dash.toFixed(2)} ${CIRC.toFixed(2)}`}
                strokeDashoffset={seg.offset.toFixed(2)}
                className={COLORS[i % COLORS.length].stroke}
              />
            ))}
          </g>
          <circle cx="60" cy="60" r="13" className="fill-stone-100 dark:fill-stone-800" />
          <circle cx="60" cy="60" r="2.4" className="fill-stone-900 dark:fill-zinc-950" />
        </svg>

        <ol className="min-w-0 flex-1 space-y-1.5">
          {genres.map((genre, i) => (
            <li key={genre.name} className="flex items-center gap-2">
              <span aria-hidden="true" className={`h-2.5 w-2.5 flex-none rounded-full ${COLORS[i % COLORS.length].bg}`} />
              <span
                className={[
                  'min-w-0 flex-1 truncate',
                  i === 0
                    ? 'text-sm font-semibold text-slate-900 dark:text-white'
                    : 'text-xs text-slate-700 dark:text-slate-300',
                ].join(' ')}
                title={`${genre.name}: ${genre.plays} ${genre.plays === 1 ? 'play' : 'plays'}`}
              >
                {cap(genre.name)}
              </span>
              <span
                className={`flex-none tabular-nums ${i === 0 ? 'text-sm font-semibold text-slate-900 dark:text-white' : 'text-xs text-slate-500 dark:text-slate-400'}`}
              >
                {genre.share}%
              </span>
            </li>
          ))}
        </ol>
      </div>

      <p className="mt-2 text-[10px] text-slate-500 dark:text-slate-400">
        share of what i played on my own music server
      </p>
    </div>
  );
}
