#!/usr/bin/env node
/**
 * Fails when any live data file has gone stale.
 *
 * The Garmin refresh broke on 2026-03-21 and nothing noticed until
 * 2026-09-17 — six months of the training card presenting dead numbers as
 * current. The workflow was failing daily the whole time; no one was reading
 * the Actions tab. This turns that into a red X the next morning.
 *
 * Usage:
 *   node scripts/check_freshness.mjs          # exits 1 if anything is stale
 *   node scripts/check_freshness.mjs --warn   # always exits 0, still reports
 *   node scripts/check_freshness.mjs --warn --max-age-hours 36 --inbox ~/.hq/inbox-website-stale.txt
 *
 * --max-age-hours overrides every feed's limit (the home-machine refresh jobs
 * use a tight 36h). --inbox appends one line per stale feed to a file another
 * process reads, at most once per feed per day.
 */

import { appendFileSync, readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = resolve(__dirname, '..', 'public');

// Every feed refreshes daily. The allowance covers a few consecutive upstream
// hiccups without crying wolf, while still catching a real outage in a week
// rather than half a year.
const FEEDS = [
  { file: 'stats.json', label: 'Garmin training', maxAgeDays: 10 },
  { file: 'hardcover.json', label: 'Hardcover reading', maxAgeDays: 10 },
  { file: 'listening.json', label: 'Listening (Jellyfin + Audiobookshelf)', maxAgeDays: 10 },
  // The feed still refreshes podcasts while Jellyfin's machine sleeps, so its
  // generated_at alone would hide music that stopped updating. Older files
  // predate the field: nothing to check there.
  { file: 'listening.json', field: 'music_updated_at', label: 'Listening music (Jellyfin)', maxAgeDays: 10, optionalField: true },
  { file: 'lke.json', label: 'Language progress', maxAgeDays: 10 },
  { file: 'wikis.json', label: 'Code wiki stats', maxAgeDays: 10 },
  { file: 'github.json', label: 'GitHub activity', maxAgeDays: 10 },
  // Optional until the first diary entry is logged: no file yet is not an outage.
  { file: 'letterboxd.json', label: 'Letterboxd films', maxAgeDays: 10, optional: true },
];

function flag(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? null : process.argv[i + 1] ?? null;
}

const warnOnly = process.argv.includes('--warn');
const isCI = Boolean(process.env.GITHUB_ACTIONS);
const maxAgeHours = flag('--max-age-hours') == null ? null : Number(flag('--max-age-hours'));
const inbox = flag('--inbox');
if (maxAgeHours !== null && !(maxAgeHours > 0)) {
  console.error('--max-age-hours needs a positive number');
  process.exit(2);
}
const limitDays = feed => (maxAgeHours !== null ? maxAgeHours / 24 : feed.maxAgeDays);
const limitLabel = feed => (maxAgeHours !== null ? `${maxAgeHours}h` : `${feed.maxAgeDays}d`);

function ageInDays(iso) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return null;
  return (Date.now() - then) / 86_400_000;
}

const results = [];
for (const feed of FEEDS) {
  const path = resolve(PUBLIC_DIR, feed.file);
  const field = feed.field ?? 'generated_at';
  let generatedAt = null;
  let problem = null;

  try {
    const data = JSON.parse(readFileSync(path, 'utf8'));
    generatedAt = data[field] ?? null;
    if (!generatedAt && feed.optionalField && !(field in data)) continue;
    if (!generatedAt) problem = `no ${field} field`;
  } catch (err) {
    if (err.code === 'ENOENT' && (feed.optional || feed.optionalField)) continue;
    problem = err.code === 'ENOENT' ? 'file missing' : `unreadable (${err.message})`;
  }

  const age = generatedAt ? ageInDays(generatedAt) : null;
  if (!problem && age === null) problem = `unparseable ${field}: ${generatedAt}`;
  const stale = !problem && age > limitDays(feed);

  results.push({ ...feed, field, generatedAt, age, problem, stale });
}

const bad = results.filter(r => r.problem || r.stale);

console.log('Data freshness:');
for (const r of results) {
  if (r.problem) {
    console.log(`  ✗ ${r.label.padEnd(18)} ${r.problem}`);
  } else {
    const mark = r.stale ? '✗' : '✓';
    const age = `${r.age.toFixed(1)}d old`;
    const limit = r.stale ? `  (limit ${limitLabel(r)})` : '';
    console.log(`  ${mark} ${r.label.padEnd(18)} ${age.padEnd(12)} ${r.generatedAt}${limit}`);
  }
}

if (isCI) {
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) {
    const lines = ['### Data freshness', ''];
    for (const r of results) {
      lines.push(r.problem
        ? `- ❌ **${r.label}** — ${r.problem}`
        : `- ${r.stale ? '❌' : '✅'} **${r.label}** — ${r.age.toFixed(1)} days old (limit ${limitLabel(r)})`);
    }
    appendFileSync(summary, lines.join('\n') + '\n');
  }
  for (const r of bad) {
    const msg = r.problem
      ? `${r.file}: ${r.problem}`
      : `${r.file} is ${r.age.toFixed(1)} days old (limit ${limitLabel(r)}) — its refresh workflow is probably failing`;
    console.log(`::${warnOnly ? 'warning' : 'error'}::${msg}`);
  }
}

// One line per stale feed per day: the refresh jobs run this twice a day each,
// and whoever reads the inbox needs the news, not four copies of it.
if (inbox && bad.length) {
  const today = new Date().toISOString().slice(0, 10);
  let existing = '';
  try {
    existing = readFileSync(inbox, 'utf8');
  } catch { /* first report */ }
  const lines = [];
  for (const r of bad) {
    const key = `${today} seanpatrickmay.me stale [${r.file}${r.field === 'generated_at' ? '' : ` ${r.field}`}]`;
    if (existing.includes(key)) continue;
    const detail = r.problem
      ? r.problem
      : `last updated ${r.generatedAt}, ${Math.round(r.age * 24)}h ago (limit ${limitLabel(r)})`;
    lines.push(`${key} ${r.label}: ${detail}`);
  }
  if (lines.length) {
    appendFileSync(inbox, lines.join('\n') + '\n');
    console.log(`\nReported ${lines.length} stale feed(s) to ${inbox}.`);
  }
}

if (bad.length && !warnOnly) {
  console.error(`\n${bad.length} of ${results.length} feeds are stale or unreadable.`);
  process.exit(1);
}
console.log(bad.length ? '\nStale feeds found (warn-only mode).' : '\nAll feeds fresh.');
