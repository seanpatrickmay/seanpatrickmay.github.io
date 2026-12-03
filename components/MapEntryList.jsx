import PinCard from '@/components/PinCard';
import { PIN_HEX, pinAt } from '@/lib/pins';

const ENTRY_ROTATIONS = [-0.8, 0.6, -0.5, 0.9, -0.7, 0.4];

export default function MapEntryList({ pins = [], activePin, onEntryClick, onEntryHover }) {
  return (
    <div className="mt-3 flex flex-col gap-1.5">
      {pins.map((pin, i) => {
        const isActive =
          activePin &&
          activePin.org === pin.org &&
          (activePin.location === pin.location ||
            (pin.locations && pin.locations.includes(activePin.location)));
        // Movement pins are named after the place they happened in, so
        // repeating the location would read "Henrico County · 15 runs ·
        // Henrico County, VA" and push the date out of a truncated line.
        const locationLabel = pin.showLocation === false
          ? null
          : pin.locations
            ? pin.locations.join(' → ')
            : pin.location;

        return (
          <PinCard
            key={`${pin.org}-${i}`}
            rotation={ENTRY_ROTATIONS[i % ENTRY_ROTATIONS.length]}
            pinColor={pinAt(i)}
          >
            <button
              type="button"
              onClick={() => onEntryClick(pin)}
              onMouseEnter={() => onEntryHover(pin)}
              onMouseLeave={() => onEntryHover(null)}
              className={[
                'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-all duration-200',
                isActive
                  ? 'paper border-2 shadow-sm'
                  : 'paper border border-line hover:border-ink-faint hover:shadow-sm',
              ].join(' ')}
              style={isActive ? { borderColor: PIN_HEX[pinAt(i)] } : undefined}
            >
              {/* Real logo wins over the emoji placeholder — matching
                  ExperienceItem — so orgs that have one actually show it.
                  The tile stays light in dark mode: these logos are dark ink
                  on transparency, and on stone-700 Capital One and DISA vanished. */}
              {pin.img ? (
                <img
                  src={pin.img}
                  alt=""
                  className="w-7 h-7 rounded-md object-contain flex-shrink-0 bg-stone-50 dark:bg-stone-100"
                />
              ) : pin.emoji ? (
                <span className="text-lg flex-shrink-0" aria-hidden="true">
                  {pin.emoji}
                </span>
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-line/50 text-xs font-bold text-ink-muted flex-shrink-0">
                  {pin.org.charAt(0)}
                </span>
              )}
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-ink truncate">
                  {pin.org}
                </div>
                <div className="text-xs text-ink-muted truncate">
                  {pin.role}{locationLabel ? ` · ${locationLabel}` : ''}
                  {pin.period ? ` · ${pin.period}` : ''}
                </div>
              </div>
              {isActive && (
                <span
                  className="h-2 w-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: PIN_HEX[pinAt(i)] }}
                />
              )}
            </button>
          </PinCard>
        );
      })}
    </div>
  );
}
