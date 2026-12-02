import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Languages } from 'lucide-react';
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
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-700 dark:text-indigo-300/80">
          language course
        </div>
        <StaleBadge staleness={data?._staleness} />
      </div>

      <ul className="mt-3 space-y-3.5">
        {view.languages.map(lang => (
          <li key={lang.key} data-language-row>
            <div className="flex items-baseline justify-between gap-2 text-[11px]">
              <span className="truncate font-medium text-stone-700 dark:text-stone-200">{lang.label}</span>
              <span className="shrink-0 tabular-nums text-stone-500 dark:text-stone-400">{lang.unitsLabel}</span>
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
              <div className="mt-1 break-words text-[11px] text-stone-600 dark:text-stone-300">
                {lang.allDone ? (
                  'all loaded units done'
                ) : (
                  <>
                    <span className="text-stone-500 dark:text-stone-400">now: </span>
                    {lang.currentTitle}
                    {lang.currentStage && (
                      <span className="ml-1 rounded bg-indigo-50 px-1 py-px text-[9px] font-semibold text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200">
                        {lang.currentStage}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}

            {(lang.wordsLabel || lang.lastLabel) && (
              <div className="mt-0.5 text-[10px] text-stone-500 dark:text-stone-400">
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
    <Card className="bg-white/70 shadow-sm dark:bg-slate-900/60">
      <CardHeader>
        <CardTitle icon={Languages}>Languages</CardTitle>
      </CardHeader>
      <CardContent>{content}</CardContent>
    </Card>
  );
}
