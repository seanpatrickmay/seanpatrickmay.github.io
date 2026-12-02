import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRC, listenedLabel, progressLabel, ringSegments } from './listeningDisplay.js';

test('ringSegments splits the ring by share, clockwise, with gaps between', () => {
  const segs = ringSegments([{ name: 'classical', share: 90 }, { name: 'rock', share: 10 }]);
  assert.equal(segs.length, 2);
  assert.equal(segs[0].offset, 0);
  assert.ok(Math.abs(segs[1].offset + CIRC * 0.9) < 1e-9);
  assert.ok(segs[0].dash < CIRC * 0.9 && segs[0].dash > CIRC * 0.9 - 2);
});

test('ringSegments: one genre closes the ring with no gap', () => {
  const [seg] = ringSegments([{ name: 'jazz', share: 100 }]);
  assert.ok(Math.abs(seg.dash - CIRC) < 1e-9);
});

test('progressLabel', () => {
  assert.equal(progressLabel(null), null);
  assert.equal(progressLabel(0), 'just started');
  assert.equal(progressLabel(0.42), '42% in');
  assert.equal(progressLabel(1), 'finished');
});

test('listenedLabel counts from the feed time, not the clock', () => {
  const at = '2026-12-02T06:23:02.341Z';
  assert.equal(listenedLabel('2026-12-02', at), 'today');
  assert.equal(listenedLabel('2026-12-01', at), 'yesterday');
  assert.equal(listenedLabel('2026-11-27', at), '5 days ago');
  assert.equal(listenedLabel('2026-10-01', at), '9 weeks ago');
  assert.equal(listenedLabel(null, at), null);
});
