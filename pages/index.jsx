import Head from 'next/head';
import fs from 'fs';
import path from 'path';
import rawProjects from '@/public/projects.json' assert { type: 'json' };
import { getStaleness } from '@/lib/freshness';
import { splitTimeline } from '@/lib/timeline';
import { validateProjects } from '@/lib/projects';
import Header from '@/components/Header';
import Hero from '@/components/Hero';
import AboutSection from '@/components/AboutSection';
import ContactSection from '@/components/ContactSection';
import Footer from '@/components/Footer';
import MapSection from '@/components/MapSection';
import { Trophy } from 'lucide-react';
import Section from '@/components/ui/Section';
import Pinboard from '@/components/Pinboard';
import Board from '@/components/projects/Board';
import GitHubActivityCard from '@/components/GitHubActivityCard';
import { assertValidBoard, boardProps } from '@/lib/board';
import { CONTACT_EMAIL, CONTACT_MAILTO } from '@/lib/contact';

const projects = validateProjects(rawProjects) ? rawProjects : [];

function readJsonSafe(filename) {
  try {
    const filePath = path.join(process.cwd(), 'public', filename);
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Staleness is resolved at build time, not render time: the site is a static
// export, so this keeps the badge crawler-visible and free of hydration
// mismatches. The daily deploy cron re-evaluates it.
function readFeed(filename) {
  const data = readJsonSafe(filename);
  if (!data) return null;
  return { ...data, _staleness: getStaleness(data.generated_at) };
}

// stats.json is public, so the site only carries the aggregates the training
// card actually renders. No exact activity identifiers or timestamps.
function trimStats(data) {
  if (!data?.stats) return data;

  const weeklyOnly = section =>
    section?.weekly ? { weekly: { series: section.weekly.series ?? [] } } : undefined;

  return {
    generated_at: data.generated_at,
    _staleness: data._staleness,
    stats: {
      combined: weeklyOnly(data.stats.combined),
      running: weeklyOnly(data.stats.running),
      biking: weeklyOnly(data.stats.biking),
    },
  };
}


// The diary in letterboxd.json is the history the refresh script merges into;
// the card only renders the derived fields, so it stays out of the page.
function trimLetterboxd(data) {
  if (!data) return data;
  const { diary, ...rest } = data;
  return rest;
}

export async function getStaticProps() {
  // A broken board fails the build instead of quietly dropping a card.
  assertValidBoard(projects);
  return {
    props: {
      boardProjects: boardProps(projects),
      statsData: trimStats(readFeed('stats.json')),
      listeningData: readFeed('listening.json'),
      readingData: readFeed('hardcover.json'),
      lkeData: readFeed('lke.json'),
      filmData: trimLetterboxd(readFeed('letterboxd.json')),
      githubData: readFeed('github.json'),
      timeline: splitTimeline(Date.now()),
      // Resolved at build time like the rest: `new Date()` at render time
      // disagrees between the prerendered HTML and the client on Jan 1.
      buildYear: new Date().getFullYear(),
    },
  };
}

const links = {
  github: 'https://github.com/seanpatrickmay',
  linkedin: 'https://linkedin.com/in/seanpatrickmay',
  email: CONTACT_MAILTO,
  emailDisplay: CONTACT_EMAIL,
  website: 'https://seanpatrickmay.me',
};


export default function Home({ boardProjects, statsData, listeningData, readingData, filmData, lkeData, githubData, timeline, buildYear }) {
  return (
    <>
      <Head>
        <title>Sean P. May — Portfolio</title>
        <meta
          name="description"
          content="Sean P. May — CS & Math at Northeastern (Dec 2026), joining Capital One's Technology Development Program in New York in February 2027. Projects in AI, quant research, computer vision and full-stack development."
        />
        <link key="canonical" rel="canonical" href="https://seanpatrickmay.me/" />
      </Head>

      <Header />

      <main id="main-content" className="mx-auto max-w-screen-2xl px-4 pb-24 sm:px-6 lg:px-12 xl:px-16">
        <div className="pt-36 lg:pt-20">
          <Hero links={links} timeline={timeline} />
        </div>

        <div className="mt-12 space-y-12">
          {/* Work first: the readers this page is for skim for thirty seconds,
              and the board is what they came for. About me follows. */}
          <Section id="projects" title="Projects" icon={Trophy}>
            <Pinboard>
              <Board projects={boardProjects} />
              {/* Under the board: what was built, then how steadily. */}
              {githubData && (
                <div className="mt-12">
                  <GitHubActivityCard data={githubData} profileUrl={links.github} />
                </div>
              )}
            </Pinboard>
          </Section>

          <AboutSection
            statsData={statsData}
            listeningData={listeningData}
            readingData={readingData}
            lkeData={lkeData}
            filmData={filmData}
          />

          <MapSection />

          <ContactSection links={links} />
        </div>
      </main>

      <Footer links={links} year={buildYear} />
    </>
  );
}
