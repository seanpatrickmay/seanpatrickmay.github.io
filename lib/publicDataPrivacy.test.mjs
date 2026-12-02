import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const stats = JSON.parse(fs.readFileSync('public/stats.json', 'utf8'));

test('public Garmin stats expose only aggregate series used by the UI', () => {
  assert.deepEqual(Object.keys(stats).sort(), ['generated_at', 'stats']);
  assert.deepEqual(Object.keys(stats.stats).sort(), ['biking', 'combined', 'running']);

  for (const [sectionName, section] of Object.entries(stats.stats)) {
    assert.deepEqual(Object.keys(section), ['weekly'], `${sectionName}: unexpected section fields`);
    assert.ok(Array.isArray(section.weekly.series), `${sectionName}: weekly series missing`);
  }
});

test('public Garmin stats do not expose activity identifiers or exact starts', () => {
  const payload = JSON.stringify(stats);
  for (const forbidden of ['"profile"', '"recent"', '"monthly"', '"id"', '"activityId"', '"start"', '"name"']) {
    assert.equal(payload.includes(forbidden), false, `stats.json still includes ${forbidden}`);
  }
});

test('public language progress carries only the whitelisted summary fields', () => {
  const lke = JSON.parse(fs.readFileSync('public/lke.json', 'utf8'));
  assert.deepEqual(Object.keys(lke).sort(), ['as_of', 'generated_at', 'languages', 'v']);
  for (const lang of lke.languages) {
    assert.deepEqual(Object.keys(lang).sort(), [
      'code', 'current', 'items_known', 'items_total', 'label', 'last_step_on', 'units_done', 'units_total',
    ]);
    if (lang.current) assert.deepEqual(Object.keys(lang.current).sort(), ['seq', 'stage', 'title']);
    assert.match(lang.last_step_on ?? '2000-01-01', /^\d{4}-\d{2}-\d{2}$/);
  }
  const payload = JSON.stringify(lke).toLowerCase();
  for (const forbidden of ['token', 'weak', 'attempt', 'context', 'owner', 'event', 'skip']) {
    assert.equal(payload.includes(forbidden), false, `lke.json includes "${forbidden}"`);
  }
});
