import { useMemo, useRef } from 'react';
import Card from '@/components/ui/Card';
import TextLink from '@/components/ui/TextLink';
import BoardCard from '@/components/projects/BoardCard';
import Artifact from '@/components/projects/Artifact';
import Thread from '@/components/projects/Thread';
import { boardClusters, threadPairs, BOARD_NOTE } from '@/lib/board';
import { pinAt } from '@/lib/pins';

/**
 * The project board: two clusters, "things that run" and "things that think",
 * so a SWE reader and a quant reader each find their half at a glance.
 *
 * Size is rank. Each cluster leads with two big cards, then its small ones,
 * and the DOM follows that rank exactly. The scatter is visual only, so Tab
 * and screen readers walk the cards best-first.
 *
 * At xl the clusters sit side by side, each on a six-column grid (big cards
 * span three, small cards two). Below xl they stack, "run" first, with jump
 * links at the top so a quant reader can skip to their half. A stacked cluster
 * is full board width, so from lg its big cards stay wide enough to hold their
 * cover captions and the evidence hung off them.
 */

// Fixed cycle, so a card's tilt is stable across renders (pin colours come from pinAt).
const ROTATIONS = [-1.2, 0.9, -0.7, 1.1, -0.9, 0.6];

// headingLevel: 3 under the home page's "projects" h2; 2 on /projects/, under
// its h1. A skipped level is what Lighthouse's heading-order audit flags.
export default function Board({ projects, headingLevel = 3 }) {
  const Heading = `h${headingLevel}`;
  const ref = useRef(null);
  const clusters = useMemo(() => boardClusters(projects), [projects]);
  const pairs = useMemo(() => threadPairs(projects), [projects]);

  return (
    <div ref={ref} data-board="" className="relative">
      <nav
        aria-label="Jump to a cluster"
        className="mb-6 flex flex-wrap items-center gap-x-3 text-base text-ink-muted xl:hidden"
      >
        {clusters.map((cluster, i) => (
          <span key={cluster.id} className="flex items-center gap-3">
            {i > 0 && <span aria-hidden="true">·</span>}
            <TextLink href={`#board-${cluster.id}`}>{cluster.label}</TextLink>
          </span>
        ))}
      </nav>

      {/* gap-y-20: a cluster's last card can hang an artifact (Life-Dashboard's
          polaroid) 64px below itself, into the next cluster's heading. */}
      <div className="grid gap-y-20 xl:grid-cols-2 xl:gap-x-12">
        {clusters.map((cluster, ci) => {
          // Clusters pair up side by side at xl. An odd one out takes the
          // whole row as the same two columns: its cards in the left one, so
          // they match the paired clusters' widths exactly, and the board
          // note in the right.
          const wide = clusters.length % 2 === 1 && ci === clusters.length - 1;
          return (
          <section key={cluster.id} aria-labelledby={`board-${cluster.id}`} className={wide ? 'xl:col-span-2 xl:grid xl:grid-cols-2 xl:gap-x-12' : ''}>
            <Heading
              id={`board-${cluster.id}`}
              className={`mb-6 scroll-mt-36 text-2xl font-semibold tracking-tight text-ink lg:scroll-mt-20 ${wide ? 'xl:col-span-2' : ''}`}
            >
              {cluster.label}
            </Heading>
            {/* items-start: a stretched slot would hang the polaroid, the tag
                and the thread's bottom end from empty space under its card. */}
            <div className={`grid grid-cols-2 items-start gap-x-5 gap-y-12 lg:grid-cols-6`}>
              {[...cluster.big, ...cluster.small].map((project, i) => {
                const big = project.board.size === 'big';
                return (
                  <div
                    key={project.slug}
                    data-board-slug={project.slug}
                    // Big cards stretch to their row, so a title that wraps on one
                    // doesn't leave its neighbour a line shorter.
                    className={`relative ${big ? 'col-span-2 self-stretch lg:col-span-3' : 'col-span-1 lg:col-span-2'}`}
                  >
                    <Card
                      flush
                      rotation={ROTATIONS[(i + ci) % ROTATIONS.length]}
                      pin={pinAt(i + ci * 2)}
                      fastener={i === 1 ? 'tape' : 'pin'}
                      className={big ? 'h-full' : ''}
                      paperClassName={big ? 'h-full' : ''}
                    >
                      <BoardCard project={project} />
                    </Card>
                    {(project.artifacts ?? []).map((artifact, ai) => (
                      <Artifact key={`${project.slug}-${ai}`} artifact={artifact} />
                    ))}
                  </div>
                );
              })}

              {ci === clusters.length - 1 && (
                <p className={`paper col-span-2 ${wide ? 'xl:hidden' : ''} self-center justify-self-start rounded-sm border border-dashed border-line px-4 py-3 text-lg shadow-sm motion-safe:-rotate-2`}>
                  <TextLink href={BOARD_NOTE.href} external>
                    {BOARD_NOTE.text}
                  </TextLink>
                </p>
              )}
            </div>
            {wide && (
              <p className="paper hidden self-center justify-self-start rounded-sm border border-dashed border-line px-4 py-3 text-lg shadow-sm motion-safe:-rotate-2 xl:block">
                <TextLink href={BOARD_NOTE.href} external>
                  {BOARD_NOTE.text}
                </TextLink>
              </p>
            )}
          </section>
          );
        })}
      </div>

      <Thread containerRef={ref} pairs={pairs} />
    </div>
  );
}
