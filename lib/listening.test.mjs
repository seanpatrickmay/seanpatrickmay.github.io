import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGenre, rankListening, rankPodcasts, dayOf } from './listening.js';

const NOW = Date.parse('2026-12-02T12:00:00');
const day = n => NOW - n * 86_400_000;

test('normalizeGenre folds spellings and drops placeholders', () => {
  assert.equal(normalizeGenre('Classique'), 'classical');
  assert.equal(normalizeGenre('  Hip Hop '), 'hip-hop');
  assert.equal(normalizeGenre('Rock'), 'rock');
  assert.equal(normalizeGenre('Other'), null);
  assert.equal(normalizeGenre(''), null);
  assert.equal(normalizeGenre(undefined), null);
});

test('rankListening counts plays inside the window only, most played first', () => {
  const items = new Map([
    ['a', { name: 'Pop Culture', artist: 'Madeon', artistId: 'm', albumId: 'x', genres: ['Electronic'] }],
    ['b', { name: 'Ballade No. 1', artist: 'Nobuyuki Tsujii', artistId: 'n', albumId: 'y', genres: ['Classique'] }],
    ['c', { name: 'La Mer', artist: 'Claude Debussy', artistId: 'd', albumId: 'z', genres: ['Classical', 'Other'] }],
  ]);
  const plays = [
    { at: day(1), itemId: 'a' },
    { at: day(2), itemId: 'a' },
    { at: day(3), itemId: 'b' },
    { at: day(1), itemId: 'c' },
    { at: day(40), itemId: 'b' }, // outside the 28 days
    { at: day(40), itemId: 'b' },
  ];
  const r = rankListening(plays, items, { now: NOW });
  assert.equal(r.plays, 4);
  assert.deepEqual(r.artists.map(a => [a.name, a.plays]), [['Madeon', 2], ['Claude Debussy', 1], ['Nobuyuki Tsujii', 1]]);
  assert.deepEqual(r.tracks.map(t => t.name), ['Pop Culture', 'La Mer', 'Ballade No. 1']);
  // classique and classical merge; "Other" is dropped; shares add to 100.
  assert.deepEqual(r.genres, [
    { name: 'classical', plays: 2, share: 50 },
    { name: 'electronic', plays: 2, share: 50 },
  ]);
});

test('rankListening skips a play it knows nothing about', () => {
  assert.equal(rankListening([{ at: day(1), itemId: 'gone' }], new Map(), { now: NOW }).plays, 0);
});

test('rankListening with no plays is empty, not an error', () => {
  assert.deepEqual(rankListening([], new Map(), { now: NOW }), { plays: 0, artists: [], tracks: [], genres: [] });
});

test('rankPodcasts puts the show I listened to most recently first, with its episode', () => {
  const shows = [
    { id: 's1', title: 'Zebra Talk', author: 'Z', episodes: [{ id: 'e1', title: 'Ep 1' }] },
    { id: 's2', title: 'The Rest Is History', author: 'Goalhanger', episodes: [{ id: 'e2', title: '723. The Charge' }] },
    { id: 's3', title: 'Another Show', author: 'A', episodes: [] },
  ];
  const progress = [
    { libraryItemId: 's2', episodeId: 'e2', progress: 0.42, isFinished: false, lastUpdate: day(1) },
    { libraryItemId: 's1', episodeId: 'e1', progress: 1, isFinished: true, lastUpdate: day(5) },
    { libraryItemId: 'b1', episodeId: null, progress: 0.3, lastUpdate: day(0) }, // an audiobook
  ];
  const r = rankPodcasts(shows, progress);
  assert.deepEqual(r.map(s => s.title), ['The Rest Is History', 'Zebra Talk', 'Another Show']);
  assert.equal(r[0].episode, '723. The Charge');
  assert.equal(r[0].progress, 0.42);
  assert.equal(r[1].progress, 1);
  assert.equal(r[2].progress, null);
});

test('dayOf keeps only the date', () => {
  assert.equal(dayOf(Date.parse('2026-12-01T21:39:00Z')), '2026-12-01');
  assert.equal(dayOf(0), null);
});
