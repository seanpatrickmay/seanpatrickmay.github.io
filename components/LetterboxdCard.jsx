import { useMemo } from 'react';
import { CardTitle } from '@/components/ui/Card';
import TextLink from '@/components/ui/TextLink';
import StaleBadge from '@/components/ui/StaleBadge';
import BarSparkline from '@/components/ui/BarSparkline';
import AutoScrollShelf from '@/components/AutoScrollShelf';

/** 3.5 → "★★★½"; nothing for an unrated film. */
export function stars(rating) {
  const r = Number(rating) || 0;
  if (r <= 0) return '';
  return '★'.repeat(Math.floor(r)) + (r % 1 >= 0.5 ? '½' : '');
}

function toShelfItems(films) {
  return films.map((film, index) => ({
    id: film.link || `${film.title}-${index}`,
    title: film.title,
    subtitle: film.year,
    caption: [film.liked && '♥', film.rewatch && '↻ rewatch'].filter(Boolean).join(' ') || null,
    image: film.poster,
    url: film.link,
    badge: film.rating ? `★${film.rating}` : null,
  }));
}

/** Films logged on Letterboxd: the past year at a glance, then the shelf. */
export default function LetterboxdCard({ data = null }) {
  const recent = data?.recentlyWatched ?? [];
  const shelfItems = useMemo(() => toShelfItems(recent), [recent]);
  if (!data || !recent.length) return null;

  const year = data.year ?? {};
  const films = Number(year.films) || 0;
  const months = year.months ?? [];
  const review = data.latestReview;

  return (
    <div>
      <CardTitle action={<StaleBadge staleness={data._staleness} />}>
        Films{' '}
        <span className="text-sm font-normal text-ink-muted">· past 12 months</span>
      </CardTitle>

      <div className="space-y-4">
      <div className="rounded-lg border border-rose-200/70 bg-rose-50/60 p-3 dark:border-rose-900/40 dark:bg-rose-950/20">
        <div className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="stat-figure text-3xl leading-none text-ink">{films}</span>
          <span className="text-xs font-semibold text-ink-muted">{films === 1 ? 'film' : 'films'}</span>
          {year.avgRating > 0 && (
            <span className="text-xs text-ink-muted">· avg ★{year.avgRating.toFixed(1)}</span>
          )}
          {year.liked > 0 && <span className="text-xs text-ink-muted">· {year.liked} ♥</span>}
          {year.rewatches > 0 && (
            <span className="text-xs text-ink-muted">
              · {year.rewatches} {year.rewatches === 1 ? 'rewatch' : 'rewatches'}
            </span>
          )}
        </div>
        {months.some((m) => m.films > 0) && (
          <div className="mt-3">
            <BarSparkline
              values={months.map((m) => m.films)}
              labels={months.map((m) => m.label.slice(0, 1))}
              height={36}
              labelClassName="text-xs text-ink-faint"
              formatter={(v, i) => `${months[i]?.label}: ${v} ${v === 1 ? 'film' : 'films'}`}
              className="text-rose-500 dark:text-rose-400"
            />
          </div>
        )}
      </div>

      <div>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <div className="text-sm font-semibold text-ink-muted">Recently watched</div>
          {data.profileUrl && (
            <span className="text-sm">
              <TextLink href={data.profileUrl} external>
                On Letterboxd
              </TextLink>
            </span>
          )}
        </div>
        <AutoScrollShelf
          items={shelfItems}
          ariaLabel={`Recently watched — ${recent.length} ${recent.length === 1 ? 'film' : 'films'}`}
          emptyMessage="Nothing logged yet"
          speed={11}
        />
        <div
          aria-hidden="true"
          className="mt-1 h-[3px] rounded-full bg-gradient-to-r from-rose-900/15 via-rose-800/30 to-rose-900/15 dark:from-rose-200/10 dark:via-rose-200/25 dark:to-rose-200/10"
        />
      </div>

      {review?.review && (
        <figure className="border-l-2 border-rose-300 pl-3 dark:border-rose-800">
          <blockquote className="text-sm italic leading-snug text-ink-muted">
            “{review.review}”
          </blockquote>
          <figcaption className="mt-1 text-xs text-ink-faint">
            <TextLink href={review.link} external>
              {review.title}
              {review.year ? ` (${review.year})` : ''}
            </TextLink>
            {review.rating > 0 && <span className="text-rose-600 dark:text-rose-400"> {stars(review.rating)}</span>}
          </figcaption>
        </figure>
      )}
      </div>
    </div>
  );
}
