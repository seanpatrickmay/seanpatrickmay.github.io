// Language-progress feed (public/lke.json), from the language engine's public
// summary route. Two jobs, both pure so node --test can cover them:
//
//   cleanFeed(raw)     allowlist + coerce a response. Used by the refresh
//                      script (what it writes) and by the page (what it
//                      trusts). Unknown keys never survive.
//   normalizeLke(raw)  cleanFeed, then the display strings the card needs.
//                      Returns null when there is nothing to show.
//
// Every language is treated identically: nothing here looks at a language
// code. The values are untrusted text; the card renders them as React text
// children (escaped), and the clamps below keep them small.

export const FEED_VERSION = 1;
export const MAX_LANGUAGES = 8;
const MAX_LABEL = 40;
const MAX_TITLE = 120;
const MAX_STAGE = 12;
const MAX_CODE = 16;
const MAX_COUNT = 1_000_000;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const CONTROL_RE = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]', 'g');

function text(value, max) {
  if (typeof value !== 'string') return null;
  const s = value.replace(CONTROL_RE, ' ').replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, max) : null;
}

function count(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(MAX_COUNT, Math.max(0, Math.floor(value)));
}

function isoDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const ok = dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  return ok ? value : null;
}

function cleanLanguage(row) {
  if (!row || typeof row !== 'object') return null;
  const code = text(row.code, MAX_CODE);
  const label = text(row.label, MAX_LABEL);
  if (!code || !label) return null;

  const unitsTotal = count(row.units_total);
  const itemsTotal = count(row.items_total);

  let current = null;
  if (row.current && typeof row.current === 'object') {
    const title = text(row.current.title, MAX_TITLE);
    if (title) {
      current = {
        seq: count(row.current.seq),
        title,
        stage: text(row.current.stage, MAX_STAGE),
      };
    }
  }

  return {
    code,
    label,
    units_total: unitsTotal,
    units_done: Math.min(unitsTotal, count(row.units_done)),
    current,
    items_total: itemsTotal,
    items_known: Math.min(itemsTotal, count(row.items_known)),
    last_step_on: isoDate(row.last_step_on),
  };
}

/** Allowlisted copy of a feed body, or null when the shape is wrong. */
export function cleanFeed(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.v !== FEED_VERSION) return null;
  if (!Array.isArray(raw.languages)) return null;

  const seen = new Set();
  const languages = [];
  for (const row of raw.languages) {
    const lang = cleanLanguage(row);
    if (!lang || seen.has(lang.code)) continue;
    seen.add(lang.code);
    languages.push(lang);
    if (languages.length >= MAX_LANGUAGES) break;
  }
  return { v: FEED_VERSION, as_of: isoDate(raw.as_of), languages };
}

/** "2026-11-29" -> "Nov 29". No timezone maths: the date is already a UTC day. */
export function formatDay(iso) {
  const valid = isoDate(iso);
  if (!valid) return null;
  const [, m, d] = valid.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

function plural(n, one, many) {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
}

/**
 * Display model for the card, or null when there is nothing to show (feed
 * missing, wrong shape, or no language has a finished unit).
 */
export function normalizeLke(raw) {
  const feed = cleanFeed(raw);
  if (!feed) return null;

  // Data rule, not a per-language one: a language shows once its first unit is
  // done. Languages with nothing done yet stay in the feed but off the card.
  const started = feed.languages.filter(l => l.units_done >= 1);
  if (started.length === 0) return null;

  const languages = started.map(l => {
    const pct = l.units_total > 0 ? Math.round((l.units_done / l.units_total) * 100) : 0;
    const allDone = !l.current && l.units_total > 0 && l.units_done >= l.units_total;
    const last = formatDay(l.last_step_on);
    return {
      key: l.code,
      label: l.label,
      currentTitle: l.current ? l.current.title : null,
      currentStage: l.current ? l.current.stage : null,
      allDone,
      hasBar: l.units_total > 0,
      pct,
      unitsLabel: `${l.units_done} of ${plural(l.units_total, 'unit', 'units')}`,
      wordsLabel: l.items_total > 0 ? `${l.items_known.toLocaleString('en-US')} of ${plural(l.items_total, 'word', 'words')} known` : null,
      lastLabel: last ? `last studied ${last}` : null,
      ariaLabel: `${l.label}: ${l.units_done} of ${l.units_total} units done`,
    };
  });

  return { languages, asOf: feed.as_of };
}
