import StaleBadge from '@/components/ui/StaleBadge';
import { listenedLabel, progressLabel } from '@/lib/listeningDisplay';

/**
 * The podcasts I'm on, from Audiobookshelf via listening.json: each show with
 * the episode I last played and how far into it I am.
 *
 * "Last played" is counted from the feed's generated_at, not the visitor's
 * clock, so the static HTML and the hydrated page agree.
 */

function Cover({ show }) {
  if (show.image) {
    return <img src={show.image} alt="" loading="lazy" className="h-14 w-14 flex-none rounded-md object-cover shadow-sm ring-1 ring-black/10" />;
  }
  return (
    <span aria-hidden="true" className="flex h-14 w-14 flex-none items-center justify-center rounded-md bg-stone-200 text-2xl dark:bg-stone-700">
      🎙️
    </span>
  );
}

export default function PodcastsCard({ podcasts = [], generatedAt = null, staleness }) {
  if (!podcasts.length) return null;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          🎙️ podcasts
        </div>
        <StaleBadge staleness={staleness} />
      </div>

      <ul className="mt-3 space-y-3">
        {podcasts.map(show => {
          const progress = progressLabel(show.progress);
          const when = listenedLabel(show.listened_on, generatedAt);
          const pct = Math.round(Math.max(0, Math.min(1, show.progress ?? 0)) * 100);
          return (
            <li key={show.title} className="flex gap-3">
              <Cover show={show} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">{show.title}</div>
                {show.episode && (
                  <div className="line-clamp-2 text-xs leading-snug text-slate-600 dark:text-slate-300" title={show.episode}>
                    {show.episode}
                  </div>
                )}
                {(progress || when) && (
                  <div className="mt-1.5 flex items-center gap-2">
                    {show.progress != null && (
                      <div
                        role="progressbar"
                        aria-label={`${show.episode ?? show.title}: ${progress}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={pct}
                        className="h-1 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
                      >
                        {/* a sliver even at 0%, so "just started" still shows a start */}
                        <div className="h-full rounded-full bg-teal-600 dark:bg-teal-400" style={{ width: `${Math.max(pct, 3)}%` }} />
                      </div>
                    )}
                    <div className="flex-none text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                      {[progress, when].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
