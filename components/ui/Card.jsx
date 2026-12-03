import PinCard from '@/components/PinCard';

/**
 * The one card: a sheet of paper pinned or taped to the board.
 *
 * The paper, border, corners and padding are fixed here so every card on the
 * site matches. Callers choose only how it is fixed to the board (`fastener`,
 * `pin`, `pinPosition`), its tilt, and its width via `className`. Pass
 * `flush` for a card whose content runs to the edge (a cover image, a map).
 */
export default function Card({
  fastener = 'pin',
  pin = 'red',
  pinPosition = 'center',
  rotation = 0,
  flush = false,
  className = '',
  paperClassName = '',
  children,
}) {
  return (
    <PinCard rotation={rotation} pinColor={pin} pinPosition={pinPosition} fastener={fastener} className={className}>
      <div className={`paper rounded-sm border border-line/80 text-ink ${flush ? '' : 'p-5'} ${paperClassName}`.trim()}>
        {children}
      </div>
    </PinCard>
  );
}

/**
 * The one card title: sentence case, sans, semibold. `action` sits at the
 * right end of the row (a link, a stale badge); it wraps under the title on
 * narrow cards.
 */
export function CardTitle({ children, action, as: Tag = 'h3', className = '' }) {
  const title = <Tag className="text-lg font-semibold leading-tight tracking-tight text-ink">{children}</Tag>;
  if (!action) return <div className={`mb-4 ${className}`.trim()}>{title}</div>;
  return (
    <div className={`mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 ${className}`.trim()}>
      {title}
      <div className="flex items-center gap-3 text-sm">{action}</div>
    </div>
  );
}
