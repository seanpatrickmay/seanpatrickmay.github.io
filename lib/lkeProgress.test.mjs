import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanFeed, normalizeLke, formatDay, MAX_LANGUAGES } from './lkeProgress.js';

const row = (code, over = {}) => ({
  code,
  label: `Lang ${code}`,
  script: 'Latn',
  units_total: 4,
  units_done: 1,
  current: { seq: 2, title: 'What is this?', stage: 'A1' },
  items_total: 60,
  items_known: 12,
  last_step_on: '2026-11-29',
  ...over,
});
const feed = (...languages) => ({ v: 1, as_of: '2026-12-02', languages });

test('empty languages, null, wrong version and wrong shapes all give no card', () => {
  assert.equal(normalizeLke(feed()), null);
  assert.equal(normalizeLke(null), null);
  assert.equal(normalizeLke(undefined), null);
  assert.equal(normalizeLke('x'), null);
  assert.equal(normalizeLke([]), null);
  assert.equal(normalizeLke({ v: 2, languages: [row('de')] }), null);
  assert.equal(normalizeLke({ v: 1 }), null);
  assert.equal(normalizeLke({ v: 1, languages: 'de' }), null);
  assert.equal(normalizeLke({ v: 1, languages: [null, 3, 'x', {}] }), null);
});

test('one language: every display string comes from the data', () => {
  const view = normalizeLke(feed(row('de')));
  assert.equal(view.languages.length, 1);
  assert.deepEqual(view.languages[0], {
    key: 'de',
    label: 'Lang de',
    currentTitle: 'What is this?',
    currentStage: 'A1',
    allDone: false,
    hasBar: true,
    pct: 25,
    unitsLabel: '1 of 4 units',
    wordsLabel: '12 of 60 words known',
    lastLabel: 'last studied Nov 29',
    ariaLabel: 'Lang de: 1 of 4 units done',
  });
});

test('four languages keep feed order and are built identically', () => {
  const view = normalizeLke(feed(row('de'), row('fr'), row('es'), row('zh')));
  assert.deepEqual(view.languages.map(l => l.key), ['de', 'fr', 'es', 'zh']);
  // Same input shape modulo code/label gives the same output shape: no per-language branch.
  const strip = ({ key, label, ariaLabel, ...rest }) => rest;
  const first = strip(view.languages[0]);
  for (const l of view.languages) assert.deepEqual(strip(l), first);
});

test('language code never changes the output (a made-up code is a normal language)', () => {
  const a = normalizeLke(feed(row('zz', { label: 'Same' }))).languages[0];
  const b = normalizeLke(feed(row('de', { label: 'Same' }))).languages[0];
  assert.deepEqual({ ...a, key: 0 }, { ...b, key: 0 });
});

test('counts are clamped: done never exceeds total, negatives and junk become 0', () => {
  const l = normalizeLke(feed(row('de', { units_done: 9, units_total: 4, items_known: 99, items_total: 10 }))).languages[0];
  assert.equal(l.pct, 100);
  assert.equal(l.unitsLabel, '4 of 4 units');
  assert.equal(l.wordsLabel, '10 of 10 words known');
  const j = cleanFeed(feed(row('de', { units_done: -3, units_total: 'x', items_total: NaN, items_known: Infinity }))).languages[0];
  assert.equal(j.units_total, 0);
  assert.equal(j.units_done, 0);
  assert.equal(j.items_total, 0);
  assert.equal(j.items_known, 0);
  // clamped to 0 done, so it is also off the card
  assert.equal(normalizeLke(feed(row('de', { units_done: -3, units_total: 'x' }))), null);
});

test('all done: no current unit, a done message instead of a title', () => {
  const l = normalizeLke(feed(row('de', { units_done: 4, current: null }))).languages[0];
  assert.equal(l.allDone, true);
  assert.equal(l.currentTitle, null);
  assert.equal(normalizeLke(feed(row('de', { units_total: 0, units_done: 0, current: null }))), null);
});

test('missing optional fields degrade to nulls, not crashes', () => {
  const l = cleanFeed(feed({ code: 'de', label: 'German' })).languages[0];
  assert.equal(l.current, null);
  assert.equal(l.last_step_on, null);
  assert.equal(l.units_total, 0);
  const v = normalizeLke(feed({ code: 'de', label: 'German', units_total: 3, units_done: 1 })).languages[0];
  assert.equal(v.currentTitle, null);
  assert.equal(v.lastLabel, null);
  assert.equal(v.wordsLabel, null);
});

test('rows without a usable code or label are dropped; duplicate codes collapse', () => {
  const view = normalizeLke(feed(row('de', { label: '' }), row('', {}), row('fr'), row('fr', { label: 'Dup' })));
  assert.deepEqual(view.languages.map(l => l.key), ['fr']);
  assert.equal(view.languages[0].label, 'Lang fr');
});

test('the number of rows is capped', () => {
  const many = Array.from({ length: 30 }, (_, i) => row(`l${i}`));
  assert.equal(normalizeLke(feed(...many)).languages.length, MAX_LANGUAGES);
});

test('feed text stays text: tags are not interpreted, control characters and length are cleaned', () => {
  const evil = '<img src=x onerror=alert(1)>\u0000\n' + 'a'.repeat(500);
  const l = normalizeLke(feed(row('de', { label: evil, current: { seq: 1, title: evil, stage: '<b>' } }))).languages[0];
  assert.ok(l.label.length <= 40);
  assert.ok(l.currentTitle.length <= 120);
  assert.equal(/[\u0000-\u001f]/.test(l.label), false);
  // Left as plain characters for React to escape; the card never uses innerHTML.
  assert.ok(l.label.startsWith('<img'));
});

test('cleanFeed drops unknown keys at every level', () => {
  const dirty = {
    v: 1, as_of: '2026-12-02', token: 'secret', languages: [
      { ...row('de'), owner: 'sean', weak_items: ['a'], current: { seq: 1, title: 'T', stage: 'A1', attempts: [1] } },
    ],
  };
  const clean = cleanFeed(dirty);
  assert.deepEqual(Object.keys(clean).sort(), ['as_of', 'languages', 'v']);
  assert.deepEqual(Object.keys(clean.languages[0]).sort(), [
    'code', 'current', 'items_known', 'items_total', 'label', 'last_step_on', 'units_done', 'units_total',
  ]);
  assert.deepEqual(Object.keys(clean.languages[0].current).sort(), ['seq', 'stage', 'title']);
});

test('dates: only real YYYY-MM-DD days; formatting has no timezone shift', () => {
  assert.equal(formatDay('2026-11-29'), 'Nov 29');
  assert.equal(formatDay('2027-01-01'), 'Jan 1');
  assert.equal(formatDay('2026-02-30'), null);
  assert.equal(formatDay('2026-11-29T00:00:00Z'), null);
  assert.equal(formatDay(null), null);
  assert.equal(cleanFeed(feed(row('de', { last_step_on: 'yesterday' }))).languages[0].last_step_on, null);
});

test('a language with 0 units done is hidden', () => {
  assert.equal(normalizeLke(feed(row('de', { units_done: 0 }))), null);
});

test('a language with 1 unit done is shown', () => {
  const view = normalizeLke(feed(row('de', { units_done: 1 })));
  assert.equal(view.languages.length, 1);
  assert.equal(view.languages[0].key, 'de');
});

test('a mixed set shows only the languages with a unit done, in feed order', () => {
  const view = normalizeLke(feed(row('fr', { units_done: 0 }), row('zh', { units_done: 3 }), row('de', { units_done: 0 }), row('es', { units_done: 1 })));
  assert.deepEqual(view.languages.map(l => l.key), ['zh', 'es']);
});

test('all languages at 0 units done gives no card', () => {
  assert.equal(normalizeLke(feed(row('fr', { units_done: 0 }), row('zh', { units_done: 0 }), row('de', { units_done: 0 }), row('es', { units_done: 0 }))), null);
});
