#!/usr/bin/env node
/**
 * Fetches the GitHub contribution calendar and writes public/github.json.
 *
 * Usage: GITHUB_TOKEN=<token> [GITHUB_LOGIN=seanpatrickmay] node scripts/update_github.mjs
 *
 * In CI the workflow's own GITHUB_TOKEN is enough: the calendar is the same
 * one GitHub draws on the public profile, private contributions included as
 * bare counts when the profile setting allows it. Locally,
 * `GITHUB_TOKEN=$(gh auth token)` works.
 *
 * Only one count per day leaves this script. No repository names, commit
 * messages or timestamps: the privacy test holds the feed to that.
 */

import { writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { flattenCalendar, summarizeDays } from '../lib/githubActivity.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT = resolve(__dirname, '..', 'public', 'github.json');
const LOGIN = process.env.GITHUB_LOGIN || 'seanpatrickmay';
const TIMEOUT_MS = 20_000;
const RETRIES = 3;

const QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      startedAt
      endedAt
      restrictedContributionsCount
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

async function fetchCollection(token) {
  let lastError;
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    try {
      const res = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'User-Agent': 'personal-site-activity-card',
        },
        body: JSON.stringify({ query: QUERY, variables: { login: LOGIN } }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`GitHub GraphQL HTTP ${res.status}`);
      const body = await res.json();
      if (body.errors?.length) throw new Error(body.errors.map(e => e.message).join('; '));
      const collection = body.data?.user?.contributionsCollection;
      if (!collection) throw new Error(`no contributions for ${LOGIN}`);
      return collection;
    } catch (error) {
      lastError = error;
      if (attempt < RETRIES) await new Promise(r => setTimeout(r, attempt * 2000));
    }
  }
  throw lastError;
}

export function buildFeed(collection, now = new Date()) {
  const days = flattenCalendar(collection.contributionCalendar.weeks);
  const summary = summarizeDays(days);
  return {
    generated_at: now.toISOString(),
    from: days[0]?.date ?? null,
    to: days[days.length - 1]?.date ?? null,
    // One number per day from `from`, in order: the shape the heatmap needs
    // and nothing more.
    days: days.map(d => d.count),
    total: collection.contributionCalendar.totalContributions,
    private_count: collection.restrictedContributionsCount ?? 0,
    commits: collection.totalCommitContributions ?? 0,
    pull_requests: collection.totalPullRequestContributions ?? 0,
    reviews: collection.totalPullRequestReviewContributions ?? 0,
    active_days: summary.activeDays,
    longest_streak: summary.longestStreak,
    current_streak: summary.currentStreak,
    busiest_day: summary.busiest,
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.error('GITHUB_TOKEN is not set');
    process.exit(1);
  }
  const feed = buildFeed(await fetchCollection(token));
  if (feed.days.length < 300) throw new Error(`calendar has only ${feed.days.length} days; refusing to overwrite`);
  writeFileSync(OUTPUT, `${JSON.stringify(feed, null, 2)}\n`);
  console.log(`github.json: ${feed.total} contributions, ${feed.active_days} active days, longest streak ${feed.longest_streak}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}
