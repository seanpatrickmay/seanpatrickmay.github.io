import Link from 'next/link';
import CoverArt, { hasMotif } from '@/components/projects/CoverArt';
import { coverSources, COVER_SIZES } from '@/lib/coverImage';
import { pickHighlightTech } from '@/lib/projectDisplay';

/**
 * One card on the board, and one link: the whole card opens the deep dive.
 *
 * No pill buttons. Fourteen of them made the old wall read as a form, and the
 * repo, live and paper links all live on the deep dive anyway. Evidence that
 * deserves a direct link hangs off the card as an Artifact instead.
 *
 * Big cards lead with the cover's handwritten caption, the one-line proof.
 * Small cards are a title and the line written for them in board.line.
 */
export default function BoardCard({ project }) {
  const big = project.board.size === 'big';
  const meta = big
    ? [project.period, pickHighlightTech(project)].filter(Boolean).join(' · ')
    : project.board.line;

  return (
    <Link
      href={`/projects/${project.slug}/`}
      className={`group block overflow-hidden rounded-sm ${big ? 'h-full' : ''}`}
    >
      {big && (
        <div className="aspect-[2/1] overflow-hidden">
          {hasMotif(project.coverArt?.motif) ? (
            <CoverArt motif={project.coverArt.motif} line={project.coverArt.line} />
          ) : project.coverImage?.src ? (
            <img
              src={project.coverImage.src}
              {...(coverSources(project.coverImage) || {})}
              sizes={COVER_SIZES.board}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : null}
        </div>
      )}
      <div className="p-4">
        <p
          className={`flex items-center gap-2 font-semibold leading-tight text-ink transition-colors group-hover:text-accent ${big ? 'text-base' : 'text-sm'}`}
        >
          {project.emoji && <span aria-hidden="true">{project.emoji}</span>}
          {project.title}
        </p>
        {meta && <p className="mt-1 text-xs leading-snug text-ink-muted">{meta}</p>}
      </div>
    </Link>
  );
}
