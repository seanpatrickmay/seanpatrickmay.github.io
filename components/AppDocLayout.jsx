import Head from 'next/head';
import Link from 'next/link';
import ProjectPageHeader from '@/components/ProjectPageHeader';
import TextLink from '@/components/ui/TextLink';
import { CONTACT_EMAIL } from '@/lib/contact';

const ORIGIN = 'https://seanpatrickmay.me';

/**
 * Shell for an app's public pages (the URLs App Store Connect links to:
 * marketing, support, privacy). It has the site header, a tab row between the
 * app's pages when there is more than one, and a footer with a contact
 * address. The pages are reading material (a policy, an FAQ), so the content
 * sits on flat, untilted paper at a comfortable measure instead of on the
 * pinboard.
 *
 * `app` is { name, pages: [{ href, label }], icon, contactEmail? }.
 */
export default function AppDocLayout({ app, path, title, description, children }) {
  const url = `${ORIGIN}${path}`;
  const email = app.contactEmail ?? CONTACT_EMAIL;
  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link key="canonical" rel="canonical" href={url} />
        <meta key="og:title" property="og:title" content={title} />
        <meta key="og:description" property="og:description" content={description} />
        <meta key="og:url" property="og:url" content={url} />
        <meta key="og:image" property="og:image" content={`${ORIGIN}${app.icon}`} />
        <meta key="twitter:title" name="twitter:title" content={title} />
        <meta key="twitter:description" name="twitter:description" content={description} />
      </Head>
      <ProjectPageHeader />

      <main id="main-content" className="mx-auto max-w-3xl px-4 pb-16 pt-24 sm:px-6">
        {app.pages.length > 1 && (
          <nav aria-label={app.name} className="mb-6">
            <ul className="flex flex-wrap items-center gap-2">
              {app.pages.map(page => {
                const current = page.href === path;
                return (
                  <li key={page.href}>
                    <Link
                      href={page.href}
                      aria-current={current ? 'page' : undefined}
                      className="chip"
                    >
                      {page.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        <article className="paper rounded-sm border border-line/80 px-5 py-7 text-ink shadow-sm sm:px-9 sm:py-9">
          {children}
        </article>

        <footer className="mt-8 flex flex-col gap-1 text-sm text-ink-muted sm:flex-row sm:justify-between">
          <p>{app.name} by Sean P. May</p>
          <p>
            Contact: <TextLink href={`mailto:${email}`}>{email}</TextLink>
          </p>
        </footer>
      </main>
    </>
  );
}

/** Section heading inside an app page. */
export function H2({ id, children }) {
  return (
    <h2 id={id} className="mt-9 scroll-mt-24 text-xl font-semibold tracking-tight text-ink">
      {children}
    </h2>
  );
}

/** Body copy: muted ink, relaxed leading. */
export function P({ children, className = '' }) {
  return <p className={`mt-3 leading-relaxed text-ink-muted ${className}`.trim()}>{children}</p>;
}

/** Bulleted list with the same rhythm as P. */
export function UL({ children }) {
  return <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink-muted marker:text-ink-faint">{children}</ul>;
}

/** Inline code / an address someone types. Wraps rather than overflowing on phones. */
export function Code({ children }) {
  return (
    <code className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[0.9em] text-ink [overflow-wrap:anywhere]">
      {children}
    </code>
  );
}
