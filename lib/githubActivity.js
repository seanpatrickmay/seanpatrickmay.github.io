/**
 * The contribution calendar, reduced to what the activity card draws.
 *
 * GitHub's GraphQL calendar is a list of weeks, each a list of days. The
 * public feed keeps only one count per day (no repository names, no
 * messages), which is what GitHub's own profile graph already shows anyone.
 */

/** Flattens the calendar into [{ date, count }], oldest first. */
export function flattenCalendar(weeks = []) {
  return weeks
    .flatMap(week => week?.contributionDays ?? [])
    .map(day => ({ date: day.date, count: Number(day.contributionCount) || 0 }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * Totals and streaks over a run of consecutive days.
 *
 * The current streak may end yesterday: at the time the feed refreshes,
 * today is usually still empty, and a streak should not read as broken
 * because the day has not happened yet.
 */
export function summarizeDays(days = []) {
  let longest = 0;
  let run = 0;
  let total = 0;
  let active = 0;
  let busiest = null;
  for (const { date, count } of days) {
    total += count;
    if (count > 0) {
      active += 1;
      run += 1;
      longest = Math.max(longest, run);
      if (!busiest || count > busiest.count) busiest = { date, count };
    } else {
      run = 0;
    }
  }

  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) current += 1;
    else if (i === days.length - 1) continue;
    else break;
  }

  return { total, activeDays: active, longestStreak: longest, currentStreak: current, busiest };
}

/**
 * Buckets for the heatmap's five shades. Quartiles of the non-zero days, so
 * one 200-commit day does not flatten the rest of the year into the lightest
 * shade, which is what a linear scale does.
 */
export function levelThresholds(counts = []) {
  const nonZero = counts.filter(c => c > 0).sort((a, b) => a - b);
  if (nonZero.length === 0) return [1, 1, 1];
  const at = q => nonZero[Math.min(nonZero.length - 1, Math.floor(q * nonZero.length))];
  return [at(0.25), at(0.5), at(0.75)];
}

/** 0 for an empty day, then 1–4 by the thresholds above. */
export function levelOf(count, [q1, q2, q3]) {
  if (count <= 0) return 0;
  if (count <= q1) return 1;
  if (count <= q2) return 2;
  if (count <= q3) return 3;
  return 4;
}
