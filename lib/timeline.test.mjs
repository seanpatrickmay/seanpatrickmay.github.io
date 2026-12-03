import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TIMELINE, splitTimeline } from './timeline.js';

const ROOT = path.join(import.meta.dirname, '..');
const projects = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'projects.json'), 'utf8'));
const onBoard = new Set(projects.filter(p => p.board).map(p => p.slug));

test('every job that links to its work points at a project on the board', () => {
  for (const entry of TIMELINE.filter(e => e.href)) {
    const m = entry.href.match(/^\/projects\/([a-z0-9-]+)\/$/);
    assert.ok(m, `${entry.org}: href must look like /projects/<slug>/, got ${entry.href}`);
    assert.ok(onBoard.has(m[1]), `${entry.org}: "${m[1]}" is not on the board`);
  }
});

test('the two jobs with a project on the board link to it', () => {
  const hrefOf = org => TIMELINE.find(e => e.org === org)?.href;
  assert.equal(hrefOf('NU Systematic Alpha'), '/projects/alternative-data-pipeline/');
  assert.equal(hrefOf('NExT Consulting'), '/projects/ai-chief-of-staff/');
});

test('a role that has not started is "next", not "now"', () => {
  const entries = [
    { org: 'Soon', start: '2027-02-01', end: null },
    { org: 'Now', start: '2025-09-01', end: null },
    { org: 'Done', start: '2024-01-01', end: '2024-07-31' },
  ];
  const { next, current, past } = splitTimeline(Date.parse('2026-12-02'), entries);
  assert.deepEqual(next.map(e => e.org), ['Soon']);
  assert.deepEqual(current.map(e => e.org), ['Now']);
  assert.deepEqual(past.map(e => e.org), ['Done']);
  // And once it starts, it moves to "now".
  assert.deepEqual(splitTimeline(Date.parse('2027-03-01'), entries).current.map(e => e.org), ['Soon', 'Now']);
});

test('Northeastern stays "now" through graduation in December 2026', () => {
  const nu = e => e.org === 'Northeastern University';
  assert.ok(splitTimeline(Date.parse('2026-12-15')).current.some(nu));
  assert.ok(splitTimeline(Date.parse('2027-01-02')).past.some(nu));
});
