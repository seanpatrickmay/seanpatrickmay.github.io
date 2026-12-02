import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { refresh } from './update_lke.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lke-feed-'));
let n = 0;
const outPath = () => path.join(dir, `lke-${n++}.json`);
const ok = body => async () => ({ ok: true, status: 200, json: async () => body });
const NOW = () => new Date('2026-12-02T03:00:00Z');

const good = {
  v: 1,
  as_of: '2026-12-02',
  languages: [{
    code: 'de', label: 'German', script: 'Latn', units_total: 4, units_done: 1,
    current: { seq: 2, title: 'What is this?', stage: 'A1' },
    items_total: 60, items_known: 12, last_step_on: '2026-11-29',
  }],
};

test('a good answer is written with generated_at', async () => {
  const out = outPath();
  await refresh({ out, fetchImpl: ok(good), now: NOW });
  const written = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(written.generated_at, '2026-12-02T03:00:00.000Z');
  assert.equal(written.languages[0].label, 'German');
});

test('an empty language list is a valid answer and is written (turning everything off removes the card)', async () => {
  const out = outPath();
  fs.writeFileSync(out, JSON.stringify({ generated_at: 'old', ...good }));
  await refresh({ out, fetchImpl: ok({ v: 1, as_of: '2026-12-02', languages: [] }), now: NOW });
  assert.deepEqual(JSON.parse(fs.readFileSync(out, 'utf8')).languages, []);
});

test('unknown keys are dropped before writing', async () => {
  const out = outPath();
  const dirty = { ...good, owner: 'sean', languages: [{ ...good.languages[0], weak_items: ['x'], token: 't' }] };
  await refresh({ out, fetchImpl: ok(dirty), now: NOW });
  const text = fs.readFileSync(out, 'utf8');
  for (const bad of ['owner', 'weak_items', 'token']) assert.equal(text.includes(bad), false, bad);
});

test('a bad shape throws and keeps the last good file', async () => {
  const out = outPath();
  const last = JSON.stringify({ generated_at: 'LAST GOOD', ...good });
  fs.writeFileSync(out, last);
  await assert.rejects(refresh({ out, fetchImpl: ok({ v: 9, languages: [] }), now: NOW }), /unexpected response shape.*keeping existing/s);
  await assert.rejects(refresh({ out, fetchImpl: ok(null), now: NOW }), /unexpected response shape/);
  assert.equal(fs.readFileSync(out, 'utf8'), last);
});

test('an HTTP error or a network failure throws and writes nothing', async () => {
  const out = outPath();
  await assert.rejects(refresh({ out, fetchImpl: async () => ({ ok: false, status: 503 }) }), /HTTP 503/);
  await assert.rejects(refresh({ out, fetchImpl: async () => { throw new Error('boom'); } }), /boom/);
  assert.equal(fs.existsSync(out), false);
});

test('a non-JSON body throws', async () => {
  const out = outPath();
  const bad = async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad json'); } });
  await assert.rejects(refresh({ out, fetchImpl: bad }), /bad json/);
  assert.equal(fs.existsSync(out), false);
});

test('a hung request times out instead of hanging the job', async () => {
  const out = outPath();
  const hang = (url, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
  });
  await assert.rejects(refresh({ out, fetchImpl: hang, timeoutMs: 20 }), /timed out/);
  assert.equal(fs.existsSync(out), false);
});
