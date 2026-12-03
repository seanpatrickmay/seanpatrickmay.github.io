import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';
import MotionPauseToggle from '@/components/MotionPauseToggle';

// One name per section, used here, in the hero and as the section's heading.
export const SECTIONS = [
  { id: 'projects', label: 'Projects' },
  { id: 'about', label: 'About me' },
  { id: 'experience', label: "Where I've been" },
  { id: 'contact', label: 'Contact' },
];

const navLink =
  'flex-none rounded-full px-3 py-1.5 text-sm font-medium text-ink-muted transition hover:bg-ink/5 hover:text-accent';

/**
 * The site header, on every page and at every width.
 *
 * Desktop: one 56px row (logo, section links, toggles). Phones on the home
 * page get the section links as a second, scrollable row (144px in all);
 * phones elsewhere get only Home and Projects, since the sections live on the
 * home page. The logo and "Home" both go to "/", so they work from any page.
 */
export default function Header({ onHome = true }) {
  const hrefFor = id => (onHome ? `#${id}` : `/#${id}`);
  const items = [{ href: '/', label: 'Home' }, ...SECTIONS.map(s => ({ href: hrefFor(s.id), label: s.label }))];
  const mobileItems = onHome ? items : items.slice(0, 2);

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur">
      <div className="section-container flex h-16 items-center justify-between gap-4 lg:h-14">
        <Link href="/" className="flex-none text-lg font-semibold tracking-tight text-ink transition hover:text-accent">
          Sean P. May
        </Link>

        <nav aria-label="Site" className="hidden flex-1 justify-center lg:flex">
          <ul className="flex items-center gap-1">
            {items.map(({ href, label }) => (
              <li key={href}>
                <NavLink href={href} label={label} />
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex flex-none items-center gap-2">
          {!onHome && (
            <ul className="flex items-center gap-1 lg:hidden">
              {mobileItems.map(({ href, label }) => (
                <li key={href}>
                  <NavLink href={href} label={label} />
                </li>
              ))}
            </ul>
          )}
          <MotionPauseToggle compact />
          <ThemeToggle />
        </div>
      </div>

      {onHome && (
        <nav aria-label="Sections" className="border-t border-line/70 py-3 lg:hidden">
          <ul
            className="section-container no-scrollbar flex gap-2 overflow-x-auto"
            style={{
              maskImage: 'linear-gradient(to right, black calc(100% - 24px), transparent)',
              WebkitMaskImage: 'linear-gradient(to right, black calc(100% - 24px), transparent)',
            }}
          >
            {mobileItems.map(({ href, label }) => (
              <li key={href} className="flex-none">
                <a href={href} className={`${navLink} block border border-line/70 bg-paper px-4 py-2`}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

function NavLink({ href, label }) {
  // In-page anchors stay plain <a>: Next's Link adds nothing for a hash.
  if (href.startsWith('#')) {
    return (
      <a href={href} className={`${navLink} block`}>
        {label}
      </a>
    );
  }
  return (
    <Link href={href} className={`${navLink} block`}>
      {label}
    </Link>
  );
}
