import { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Section from '@/components/ui/Section';
import MapEntryList from '@/components/MapEntryList';
import Pinboard from '@/components/Pinboard';
import { CATEGORIES } from '@/lib/mapData';
import { useNearViewport } from '@/hooks/useNearViewport';
import { ToggleChip } from '@/components/ui/Button';
import { PIN_HEX, pinAt } from '@/lib/pins';
import { MapPin } from 'lucide-react';

const PinMap = dynamic(() => import('@/components/PinMap'), { ssr: false });

export default function MapSection() {
  const [categoryId, setCategoryId] = useState('work');
  const [activePin, setActivePin] = useState(null);
  const [mapRef, mapNear] = useNearViewport();

  const category = CATEGORIES.find((c) => c.id === categoryId);
  const pins = category?.pins ?? [];

  const handlePinHover = useCallback((pin) => {
    setActivePin(pin);
  }, []);

  const handlePinClick = useCallback((pin) => {
    setActivePin((prev) =>
      prev && prev.org === pin.org && prev.location === pin.location
        ? null
        : pin,
    );
  }, []);

  const handleEntryClick = useCallback((pin) => {
    // For multi-location entries, activate on the first location
    const resolved = pin.locations
      ? { ...pin, location: pin.locations[0] }
      : pin;
    // Org and place: Capital One appears twice (Richmond, then New York).
    setActivePin((prev) =>
      prev && prev.org === resolved.org && prev.location === resolved.location ? null : resolved,
    );
  }, []);

  const handleEntryHover = useCallback((pin) => {
    if (!pin) {
      setActivePin(null);
      return;
    }
    const resolved = pin.locations
      ? { ...pin, location: pin.locations[0] }
      : pin;
    setActivePin(resolved);
  }, []);

  const handleCategorySwitch = useCallback((id) => {
    setCategoryId(id);
    setActivePin(null);
  }, []);

  return (
    <Section id="experience" title="Where I've been" icon={MapPin}>
      <Pinboard>
        {/* Category filters */}
        <div className="mb-4 flex flex-wrap gap-2">
          {CATEGORIES.map((cat, i) => (
            <ToggleChip
              key={cat.id}
              pressed={cat.id === categoryId}
              swatch={PIN_HEX[pinAt(i)]}
              onClick={() => handleCategorySwitch(cat.id)}
            >
              {cat.label}
            </ToggleChip>
          ))}
        </div>

        <div className="lg:flex lg:items-start lg:gap-5">
          <div ref={mapRef} className="min-w-0 lg:flex-1">
            {mapNear ? (
              <PinMap
                pins={pins}
                activePin={activePin}
                onPinHover={handlePinHover}
                onPinClick={handlePinClick}
                useInset={category?.useInset !== false}
                showThread={category?.useInset !== false}
                markerStyle="flag"
                variant="chart"
              />
            ) : (
              <div className="chart-frame flex min-h-80 items-center justify-center rounded-xl text-sm text-ink-muted">
                Map loads when this section is near
              </div>
            )}
          </div>

          <div className="lg:w-[22rem] lg:flex-none">
            <MapEntryList
              pins={pins}
              activePin={activePin}
              onEntryClick={handleEntryClick}
              onEntryHover={handleEntryHover}
            />
          </div>
        </div>
      </Pinboard>
    </Section>
  );
}
