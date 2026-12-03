import test from 'node:test';
import assert from 'node:assert/strict';
import { flattenCalendar, levelOf, levelThresholds, summarizeDays } from './githubActivity.js';

const day = (date, count) => ({ date, count });

test('flattens weeks into days, oldest first', () => {
  const weeks = [
    { contributionDays: [{ date: '2026-01-08', contributionCount: 2 }] },
    { contributionDays: [{ date: '2026-01-01', contributionCount: 1 }] },
  ];
  assert.deepEqual(flattenCalendar(weeks), [day('2026-01-01', 1), day('2026-01-08', 2)]);
});

test('totals, active days, longest streak and busiest day', () => {
  const s = summarizeDays([day('a', 1), day('b', 3), day('c', 0), day('d', 2), day('e', 5), day('f', 1)]);
  assert.equal(s.total, 12);
  assert.equal(s.activeDays, 5);
  assert.equal(s.longestStreak, 3);
  assert.deepEqual(s.busiest, day('e', 5));
});

test('an empty today does not break the current streak', () => {
  assert.equal(summarizeDays([day('a', 0), day('b', 1), day('c', 2), day('today', 0)]).currentStreak, 2);
  assert.equal(summarizeDays([day('a', 1), day('b', 0), day('c', 0)]).currentStreak, 0);
});

test('an empty year summarises to zeros', () => {
  assert.deepEqual(summarizeDays([day('a', 0)]), {
    total: 0, activeDays: 0, longestStreak: 0, currentStreak: 0, busiest: null,
  });
});

test('shades come from quartiles, so one huge day does not wash out the rest', () => {
  const counts = [1, 2, 3, 4, 5, 6, 7, 8, 200];
  const t = levelThresholds(counts);
  assert.equal(levelOf(0, t), 0);
  assert.equal(levelOf(1, t), 1);
  assert.equal(levelOf(8, t), 4);
  assert.ok(levelOf(5, t) >= 2 && levelOf(5, t) <= 3);
});
