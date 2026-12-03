import { useEffect, useMemo, useRef } from 'react';
import Card, { CardTitle } from '@/components/ui/Card';
import TextLink from '@/components/ui/TextLink';
import StaleBadge from '@/components/ui/StaleBadge';
import { levelOf, levelThresholds } from '@/lib/githubActivity';

const CELL = 11; // pitch: a 9px square and a 2px gap
const SQUARE = 9;
const GUTTER = 26; // room for the weekday labels
const TOP = 14; // room for the month labels
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// A chart is decorative, so it uses the ink/stone ramp, not teal (teal means
// clickable). Five steps, darkest (light) or lightest (dark) for the busiest
// quarter of active days.
const SHADES = [
  'fill-[#e7e5e4] dark:fill-[#292524]',
  'fill-[#a8a29e] dark:fill-[#57534e]',
  'fill-[#78716c] dark:fill-[#78716c]',
  'fill-[#44403c] dark:fill-[#a8a29e]',
  'fill-[#292524] dark:fill-[#e7e5e4]',
];

const utcDate = iso => new Date(`${iso}T00:00:00Z`);
const fmt = d => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
const n = v => Number(v ?? 0).toLocaleString('en-US');

function Heatmap({ from, days }) {
  const scroller = useRef(null);
  const { cells, months, cols } = useMemo(() => {
    const start = utcDate(from);
    const offset = start.getUTCDay(); // columns are Sunday-first weeks
    const thresholds = levelThresholds(days);
    const out = [];
    const labels = [];
    days.forEach((count, i) => {
      const date = new Date(start.getTime() + i * 86_400_000);
      const col = Math.floor((i + offset) / 7);
      const row = (i + offset) % 7;
      out.push({ col, row, count, date, level: levelOf(count, thresholds) });
      if (date.getUTCDate() === 1 && col < Math.floor((days.length + offset) / 7)) {
        labels.push({ col, label: MONTHS[date.getUTCMonth()] });
      }
    });
    return { cells: out, months: labels, cols: Math.ceil((days.length + offset) / 7) };
  }, [from, days]);

  // Narrow screens scroll the year sideways; start at this week, not last December.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  const width = GUTTER + cols * CELL;
  const height = TOP + 7 * CELL;
  return (
    <div ref={scroller} className="no-scrollbar overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block w-full min-w-[620px]"
        role="img"
        aria-label={`Contributions per day from ${fmt(utcDate(from))}, darker is busier`}
      >
        {months.map(({ col, label }) => (
          <text
            key={`${label}-${col}`}
            x={GUTTER + col * CELL}
            y={9}
            className="fill-ink-faint"
            style={{ fontSize: 8 }}
          >
            {label}
          </text>
        ))}
        {[
          [1, 'Mon'],
          [3, 'Wed'],
          [5, 'Fri'],
        ].map(([row, label]) => (
          <text
            key={label}
            x={0}
            y={TOP + row * CELL + SQUARE - 1}
            className="fill-ink-faint"
            style={{ fontSize: 8 }}
          >
            {label}
          </text>
        ))}
        {cells.map(({ col, row, count, date, level }) => (
          <rect
            key={col * 7 + row}
            x={GUTTER + col * CELL}
            y={TOP + row * CELL}
            width={SQUARE}
            height={SQUARE}
            rx={2}
            className={SHADES[level]}
          >
            <title>{`${count === 0 ? 'No' : n(count)} contribution${count === 1 ? '' : 's'} on ${fmt(date)}`}</title>
          </rect>
        ))}
      </svg>
    </div>
  );
}

function Figure({ value, label }) {
  return (
    <div>
      <div className="stat-figure text-3xl leading-none text-ink">{value}</div>
      <div className="mt-1 text-xs text-ink-muted">{label}</div>
    </div>
  );
}

/**
 * A year of commits, pull requests and reviews, as GitHub's own calendar
 * counts them. Sits under the project board: the board shows what was
 * built, this shows that the building is steady.
 */
export default function GitHubActivityCard({ data, profileUrl }) {
  if (!data?.days?.length || !data.from) return null;
  return (
    <Card rotation={-0.4} fastener="tape">
      <CardTitle
        action={
          <>
            <StaleBadge staleness={data._staleness} />
            <TextLink href={profileUrl} external>
              GitHub profile
            </TextLink>
          </>
        }
      >
        Commit history
      </CardTitle>

      <div className="grid grid-cols-3 gap-4 sm:max-w-lg">
        <Figure value={n(data.total)} label="contributions in the last year" />
        <Figure value={n(data.active_days)} label="days with a contribution" />
        <Figure value={`${n(data.longest_streak)} days`} label="longest streak" />
      </div>

      <div className="mt-5">
        <Heatmap from={data.from} days={data.days} />
      </div>

      <p className="mt-3 text-xs text-ink-muted">
        {n(data.commits)} commits and {n(data.pull_requests)} pull requests
        {data.private_count > 0 ? `, ${n(data.private_count)} contributions in private repositories` : ''}. Counts
        per day from GitHub&apos;s contribution calendar.
      </p>
    </Card>
  );
}
