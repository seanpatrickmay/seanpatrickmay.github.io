import Card, { CardTitle } from '@/components/ui/Card';
import StaleBadge from '@/components/ui/StaleBadge';
import { normalizeLke } from '@/lib/lkeProgress';

// Progress through the units of the language course, one row per language the
// engine shares. Every row is built the same way from the feed: nothing here
// depends on which language it is. Feed text is untrusted, and only ever
// reaches the page as React text children (escaped), never as markup.
export default function LanguageProgressCard({ data = null, bare = false }) {
  const view = normalizeLke(data);
  // Nothing shared, feed missing, or wrong shape: render nothing, not a placeholder.
  if (!view) return null;

  const content = (
    <div>
      <CardTitle action={<StaleBadge staleness={data?._staleness} />}>Language course</CardTitle>

      <ul className="space-y-4">
        {view.languages.map(lang => (
          <li key={lang.key} data-language-row>
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="truncate font-medium text-ink">{lang.label}</span>
              <span className="shrink-0 tabular-nums text-ink-faint">{lang.unitsLabel}</span>
            </div>

            {lang.hasBar && (
              <div
                className="mt-1 h-1.5 overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-900/30"
                role="progressbar"
                aria-valuenow={lang.pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={lang.ariaLabel}
              >
                <div
                  className="h-full rounded-full bg-indigo-500 dark:bg-indigo-400"
                  // Floor at 2% so a language just started does not read as an empty track.
                  style={{ width: `${Math.max(2, lang.pct)}%` }}
                />
              </div>
            )}

            {(lang.currentTitle || lang.allDone) && (
              <div className="mt-1 break-words text-xs text-ink-muted">
                {lang.allDone ? (
                  'All loaded units done'
                ) : (
                  <>
                    <span className="text-ink-faint">Now: </span>
                    {lang.currentTitle}
                    {lang.currentStage && (
                      <span className="ml-1 rounded bg-indigo-50 px-1 py-px text-xs font-semibold text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200">
                        {lang.currentStage}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}

            {(lang.wordsLabel || lang.lastLabel) && (
              <div className="mt-0.5 text-xs text-ink-faint">
                {[lang.wordsLabel, lang.lastLabel].filter(Boolean).join(' · ')}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );

  if (bare) return content;

  return (
    <Card>{content}</Card>
  );
}
