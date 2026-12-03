import { useRef, useState } from 'react';
import { CardTitle } from '@/components/ui/Card';
import StaleBadge from '@/components/ui/StaleBadge';
import TopArtists from '@/components/TopArtists';
import TopTracks from '@/components/TopTracks';
import GenresCard from '@/components/GenresCard';

/**
 * One Listening card with Artists / Tracks / Genres tabs, all from the same
 * plays on my own music server.
 *
 * A tab with no data is dropped; with a single tab left there is no tab row.
 * Artists is first, so it is the default and the panel static HTML shows before
 * hydration. Only the active panel's body is mounted: AutoScrollList measures
 * its rows on mount, which would read zero inside a hidden panel. Inactive
 * panels stay in the DOM (hidden) so each tab's aria-controls resolves.
 */

const TAB_CLASS = [
  'chip',
  // Selected: filled chip plus bold, so it never relies on colour alone.
  'aria-selected:border-ink aria-selected:bg-ink aria-selected:font-bold aria-selected:text-paper',
  'aria-selected:hover:border-ink aria-selected:hover:text-paper',
].join(' ');

export default function ListeningCard({ listening, windowLabel }) {
  const tabs = [
    { id: 'artists', label: 'Artists', has: listening?.artists?.length > 0,
      body: () => <TopArtists artists={listening.artists} visibleCount={7} /> },
    { id: 'tracks', label: 'Tracks', has: listening?.tracks?.length > 0,
      body: () => <TopTracks tracks={listening.tracks} visibleCount={7} /> },
    { id: 'genres', label: 'Genres', has: listening?.genres?.length > 0,
      body: () => <GenresCard genres={listening.genres} /> },
  ].filter(t => t.has);

  const [active, setActive] = useState('artists');
  const tabRefs = useRef({});

  const current = tabs.find(t => t.id === active) ?? tabs[0];
  const showTabs = tabs.length > 1;

  const onKeyDown = event => {
    const i = tabs.findIndex(t => t.id === current.id);
    let next;
    if (event.key === 'ArrowRight') next = (i + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    const id = tabs[next].id;
    setActive(id);
    tabRefs.current[id]?.focus();
  };

  return (
    <div>
      <CardTitle action={<StaleBadge staleness={listening?._staleness} />}>
        Listening <span className="text-sm font-normal text-ink-muted">· {windowLabel}</span>
      </CardTitle>

      {tabs.length === 0 ? (
        <p className="text-sm text-ink-muted">No listening data yet</p>
      ) : (
        <>
          {showTabs && (
            <div role="tablist" aria-label="Listening views" onKeyDown={onKeyDown} className="mb-3 flex flex-wrap gap-2">
              {tabs.map(tab => {
                const selected = tab.id === current.id;
                return (
                  <button
                    key={tab.id}
                    ref={el => { tabRefs.current[tab.id] = el; }}
                    type="button"
                    role="tab"
                    id={`listening-tab-${tab.id}`}
                    aria-selected={selected}
                    aria-controls={`listening-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActive(tab.id)}
                    className={TAB_CLASS}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {tabs.map(tab => (
            <div
              key={tab.id}
              role={showTabs ? 'tabpanel' : undefined}
              id={`listening-panel-${tab.id}`}
              aria-labelledby={showTabs ? `listening-tab-${tab.id}` : undefined}
              hidden={tab.id !== current.id}
              // Roughly seven artist rows, so switching tabs moves the masonry little.
              className="min-h-[17.5rem]"
            >
              {tab.id === current.id ? tab.body() : null}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
