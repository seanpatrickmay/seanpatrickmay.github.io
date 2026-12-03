import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import Card, { CardTitle } from '@/components/ui/Card';
import { MOVEMENT_PINS, movementTotals } from '@/lib/mapData';
import { useNearViewport } from '@/hooks/useNearViewport';

// react-simple-maps pulls topojson at runtime, so it renders client-side only
// — same as the experience map.
const PinMap = dynamic(() => import('@/components/PinMap'), { ssr: false });

/**
 * Far-off places as snapshots taped over the Atlantic, so the main map fits
 * the East Coast. As one map, Ireland and Hungary set the bounding box and
 * most of the card was ocean. Puerto Rico gets its own snapshot for the same
 * reason in the other direction: it would drag the main map to 18°N.
 * Order is left to right along the bottom-right corner.
 */
const WINDOWS = [
  {
    id: 'caribbean',
    label: 'Puerto Rico',
    match: ([lon, lat]) => lat < 21 && lon > -70 && lon < -60,
    className: 'w-14 sm:w-28',
    rotate: -3,
  },
  {
    id: 'europe',
    label: 'Europe',
    match: ([lon]) => lon > -30,
    className: 'w-24 sm:w-52 lg:w-60',
    rotate: 2,
  },
];

/**
 * Everywhere he has moved under his own power, from four years of Garmin.
 *
 * A map pinned to the board with a card title and a handwritten annotation, and little else:
 * the detail (place, sports, when) lives in the hover tooltip, and the full
 * list stays one click away for keyboard and screen-reader visitors. The
 * legend, place chips, refresh note and stats box that used to frame it
 * read as a dashboard glued onto the scrapbook.
 */
export default function MovementMap() {
  const [activePin, setActivePin] = useState(null);
  const [mapRef, mapNear] = useNearViewport();
  const totals = movementTotals();

  const handleHover = useCallback(pin => setActivePin(pin), []);
  const handleClick = useCallback(
    pin => setActivePin(prev => (prev && prev.org === pin.org ? null : pin)),
    [],
  );

  if (MOVEMENT_PINS.length === 0) return null;

  return (
    <Card rotation={-0.6} pin="violet">
      <CardTitle
        action={
          <span className="font-hand text-xl leading-none text-ink-muted">
            {totals.distanceKm.toLocaleString()} km, {totals.earthPercent}% of the way around the earth
          </span>
        }
      >
        Everywhere I&apos;ve moved
      </CardTitle>

      <div ref={mapRef} className="relative mt-3">
        {mapNear ? (
          <PinMap
            pins={MOVEMENT_PINS}
            activePin={activePin}
            onPinHover={handleHover}
            onPinClick={handleClick}
            useInset={false}
            showThread={false}
            variant="plain"
            windows={WINDOWS}
          />
        ) : (
          <div className="plain-frame flex min-h-80 items-center justify-center rounded-xl text-sm text-ink-muted">
            Unfolding the map…
          </div>
        )}
      </div>

      <details className="mt-2 px-1 text-xs text-ink-muted">
        <summary className="cursor-pointer text-sm font-medium text-ink-muted">
          All {totals.places} places
        </summary>
        <ol className="mt-2 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
          {[...MOVEMENT_PINS].sort((a, b) => b.weight - a.weight).map(pin => (
            <li key={pin.org}>
              <button
                type="button"
                onClick={() => handleClick(pin)}
                className="w-full rounded px-1.5 py-1 text-left transition hover:bg-line/40"
              >
                <span className="font-medium">{pin.org}</span>{' '}
                <span className="text-ink-faint">
                  {pin.role}
                  {pin.period ? ` · ${pin.period}` : ''}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </details>
    </Card>
  );
}
