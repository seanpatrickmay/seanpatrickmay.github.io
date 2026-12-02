#!/usr/bin/env node
/**
 * Fetches the language engine's public progress summary and writes
 * public/lke.json.
 *
 * Usage: node scripts/update_lke.mjs
 *
 * No credentials: the route is public, read-only and opt-in per language on
 * the engine side (a language shows up only after its owner turns it on), so
 * there is nothing to put in GitHub Actions secrets. An empty `languages`
 * list is a valid answer ("nothing is shared") and is written as such, so
 * turning every language off removes the card on the next run. A failed
 * fetch or a wrong shape is not: it exits non-zero and keeps the last good file.
 *
 * Environment variables:
 *   LKE_PUBLIC_URL  route to read (default: the production Worker)
 *   LKE_OUT         output path (default: public/lke.json)
 */

import { readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { cleanFeed } from '../lib/lkeProgress.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_URL = 'https://language-knowledge-engine.may-se.workers.dev/v1/public/progress';
export const DEFAULT_OUT = resolve(__dirname, '..', 'public', 'lke.json');
const TIMEOUT_MS = 15_000;

export async function fetchFeed(url, { fetchImpl = fetch, timeoutMs = TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetchImpl(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'seanpatrickmay.me progress refresh', accept: 'application/json' },
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const feed = cleanFeed(await resp.json());
    if (!feed) throw new Error('unexpected response shape');
    return feed;
  } finally {
    clearTimeout(timer);
  }
}

/** Fetches and writes. Throws (and leaves `out` untouched) on any failure. */
export async function refresh({ url = DEFAULT_URL, out = DEFAULT_OUT, fetchImpl, timeoutMs, now = () => new Date() } = {}) {
  let feed;
  try {
    feed = await fetchFeed(url, { fetchImpl, timeoutMs });
  } catch (err) {
    let existing = null;
    try {
      existing = JSON.parse(readFileSync(out, 'utf8'));
    } catch { /* no previous file */ }
    const reason = err.name === 'AbortError' ? 'timed out' : err.message;
    throw new Error(
      `fetch failed (${reason})` +
      (existing
        ? ` - keeping existing ${out} from ${existing.generated_at}`
        : ' - no previous data to fall back on'),
    );
  }
  const body = { generated_at: now().toISOString(), ...feed };
  writeFileSync(out, JSON.stringify(body, null, 2) + '\n');
  return body;
}

async function main() {
  const url = process.env.LKE_PUBLIC_URL || DEFAULT_URL;
  const out = process.env.LKE_OUT ? resolve(process.env.LKE_OUT) : DEFAULT_OUT;
  console.log(`Fetching language progress from ${url}...`);
  const body = await refresh({ url, out });
  console.log(`  ${body.languages.length} language(s) shown, as of ${body.as_of}`);
  for (const l of body.languages) console.log(`  ${l.label}: ${l.units_done}/${l.units_total} units`);
  console.log(`Written to ${out}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(err => {
    console.error('Fatal:', err.message);
    process.exit(1);
  });
}
