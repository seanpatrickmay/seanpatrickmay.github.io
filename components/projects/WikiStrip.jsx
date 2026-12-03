import { ChevronRight } from 'lucide-react';
import Card, { CardTitle } from '@/components/ui/Card';
import TextLink from '@/components/ui/TextLink';
import { headline, historyLine } from '@/lib/wikiStrip';

/**
 * The project's code wiki in one card: its size, how much of it cites
 * code, whose code it is, and the features worth opening. On a wikied
 * project it stands in for "how it works", since the wiki explains that
 * in more depth and regenerates as the code changes.
 *
 * The numbers come from public/wikis.json, which scripts/update_wikis.mjs
 * refreshes daily. No entry, no strip; a stale entry says when it is from.
 * Each line renders only when it has something to say, so a wiki with no
 * code languages shows no empty languages line.
 */
export default function WikiStrip({ wiki, staleness = null }) {
  if (!wiki) return null;
  const history = historyLine(wiki, staleness);
  const languages = wiki.languages ?? [];
  const highlights = wiki.highlights ?? [];
  return (
    <section data-section="wiki" aria-label="Code wiki">
      <Card rotation={-0.3} pin="blue" className="mx-auto sm:max-w-2xl">
        <CardTitle
          as="p"
          className="!mb-2"
          action={
            <TextLink href={wiki.url} external data-wiki-link="">
              Read the wiki
            </TextLink>
          }
        >
          <span aria-hidden="true" className="mr-1.5">📖</span>
          <span data-wiki-headline="">{headline(wiki)}</span>
        </CardTitle>
        {history && (
          <p data-wiki-history="" className="text-sm text-ink-muted">
            {history}
          </p>
        )}
        {languages.length > 0 && (
          <p data-wiki-languages="" className="text-sm text-ink-muted">
            {languages.join(' · ')}
          </p>
        )}
        {highlights.length > 0 && (
          <ul aria-label="Features in the wiki" className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
            {highlights.map(h => (
              <li key={h.id}>
                <ChevronRight className="mr-0.5 inline h-3.5 w-3.5 align-[-2px] text-ink-faint" aria-hidden="true" />
                <TextLink href={h.href} external data-wiki-feature="">
                  {h.title}
                  <span className="sr-only">, in the wiki</span>
                </TextLink>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
