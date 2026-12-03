import Head from 'next/head';
import { ArrowLeft } from 'lucide-react';
import rawProjects from '@/public/projects.json' assert { type: 'json' };
import { validateProjects } from '@/lib/projects';
import ProjectPageHeader from '@/components/ProjectPageHeader';
import Pinboard from '@/components/Pinboard';
import TextLink from '@/components/ui/TextLink';
import Board from '@/components/projects/Board';
import { assertValidBoard, boardProps } from '@/lib/board';

// projects.json is read only here, at build time, so the whole file is not
// bundled into the page's JS. A broken board fails the build instead of
// quietly dropping a card.
export async function getStaticProps() {
  const projects = validateProjects(rawProjects) ? rawProjects : [];
  assertValidBoard(projects);
  return { props: { boardProjects: boardProps(projects) } };
}

/**
 * The same board as the home page, on its own URL.
 *
 * This used to be a client-side redirect to /#projects: a blank page until
 * JavaScript ran, nothing for a crawler, and the deep dives' "← all projects"
 * link went through it.
 */
export default function ProjectsPage({ boardProjects }) {
  return (
    <>
      <Head>
        <title>Projects — Sean P. May</title>
        <meta
          name="description"
          content="Projects by Sean P. May: systems that run in production and models that think, from a quant data pipeline to a Catan engine in Rust."
        />
        <link key="canonical" rel="canonical" href="https://seanpatrickmay.me/projects/" />
        <meta key="og:title" property="og:title" content="Projects — Sean P. May" />
        <meta key="og:description" property="og:description" content="Systems, AI, data and product projects by Sean P. May." />
        <meta key="og:url" property="og:url" content="https://seanpatrickmay.me/projects/" />
        <meta key="twitter:title" name="twitter:title" content="Projects — Sean P. May" />
        <meta key="twitter:description" name="twitter:description" content="Systems, AI, data and product projects by Sean P. May." />
      </Head>
      <ProjectPageHeader />

      <main id="main-content" className="section-container pb-16 pt-24">
        <div className="mb-6">
          <TextLink href="/">
            <ArrowLeft className="mr-1 inline h-4 w-4 align-[-2px]" aria-hidden="true" />
            Home
          </TextLink>
        </div>
        <div className="mb-5">
          <div className="stamp">
            <h1 className="font-display text-3xl tracking-tight">Projects</h1>
          </div>
        </div>
        <Pinboard>
          <Board projects={boardProjects} headingLevel={2} />
        </Pinboard>
      </main>
    </>
  );
}
