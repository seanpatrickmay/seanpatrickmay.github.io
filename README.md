# seanpatrickmay.github.io

Static-exported personal portfolio built with Next.js and deployed to GitHub Pages. The site combines hand-curated project case studies with lightweight live data feeds from Garmin and Spotify so the homepage feels current without requiring a backend server.

## What the site includes

- A portfolio homepage with projects, experience, education, and activities
- A dedicated `/projects` archive with filters by tag and language
- Per-project static detail pages generated from `public/projects.json`
- Client-side widgets backed by generated JSON files in `public/`
- Scheduled GitHub Actions for deploys and data refreshes

## Stack

- Next.js 14
- React 18
- Tailwind CSS
- GitHub Pages
- Python for Garmin ingestion
- Node.js scripts for the listening refresh and asset cleanup

## Repository layout

- `pages/` Next.js routes for the homepage and project pages
- `components/` reusable UI building blocks
- `public/projects.json` project catalog that drives the portfolio UI
- `public/experience.json` and `public/other-work.json` supporting resume-style sections
- `public/stats.json` generated Garmin activity summary
- `public/listening.json` (+ `public/listening/` artwork) generated top artists, tracks, genres and podcasts
- `scripts/update_stats.py` Garmin refresh script
- `scripts/update_listening.mjs` listening refresh script (Jellyfin plays + Audiobookshelf podcasts)
- `.github/workflows/` deployment and scheduled refresh jobs

## Local development

Prerequisites:

- Node.js 20+
- npm

Install dependencies and start the dev server:

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`.

Useful commands:

```bash
npm run dev
npm run build
npm run preview
npm run clean
npm run normalize-logos
npm test
```

## Content and data model

The site is intentionally simple at runtime: pages import static JSON directly during build time.

- `public/projects.json` is the main portfolio data source
- `board` places a project on the project board (home page and `/projects/`): `cluster` (`run` or `think`), `size` (`big` or `small`), `order`, and a `line` for small cards. Projects without it still get a page, just no card
- `artifacts` pin evidence beside a board card (a tag, sticky note, paper or polaroid) and `threadTo` strings two cards in the same cluster together
- the board rules live in `lib/board.js` (`validateBoard`); a board that breaks them fails `npm run build`
- `slug` enables static `/projects/<slug>` routes
- long-form fields such as `overview`, `whatIBuilt`, and `howItWorks` drive the detail pages

If a project is missing from `public/projects.json`, it does not appear on the site even if the repo exists on GitHub.

## Live data refresh

Two scheduled refresh jobs keep the site data current:

- Garmin stats refresh writes `public/stats.json`
- Listening refresh writes `public/listening.json`, from this Mac's media server via launchd (`scripts/listening-local/`)

Local execution:

```bash
python3 scripts/update_stats.py
node scripts/update_listening.mjs
```

The Garmin script expects cached Garmin tokens or valid credentials in the environment. The listening script expects:

- the listening history at `~/.hq/listening/history.sqlite` (or `LISTENING_HISTORY`), read-only
- `JELLYFIN_URL` for artwork (default `http://localhost:8096`); `JELLYFIN_API_KEY` is optional and finds more of it
- `ABS_TOKEN`, an Audiobookshelf API key (and `ABS_URL`, default `http://localhost:13378`); podcasts are skipped without it

## Deployment

The site is deployed as a static export through GitHub Pages.

- `.github/workflows/deploy.yml` builds and deploys the site
- `.github/workflows/update-stats.yml` refreshes `public/stats.json`
- `scripts/listening-local/install.sh` installs the launchd job that refreshes `public/listening.json`

Any push to `main` triggers a fresh static build and deploy.

## Current limitations

- Project metadata is still maintained manually in `public/projects.json`
- There is no automated GitHub-to-portfolio sync yet
- Listening and Garmin widgets depend on external credentials and scheduled jobs; listening only refreshes while this Mac is awake
- There is no formal test suite in this repo today

## Next documentation upgrades

- Add a project metadata generator so GitHub can populate objective fields automatically
- Add screenshots to the README for the homepage and project archive
- Document the expected schema for future project-sync automation
