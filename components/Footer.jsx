import TextLink from '@/components/ui/TextLink';

/**
 * Deliberately thin: ContactSection sits directly above with the same three
 * destinations as large buttons, so repeating them here was pure
 * duplication. Quiet text links instead, plus the address in plain text for
 * anyone who would rather copy it than open a mail client.
 */
export default function Footer({ links, year }) {
  const items = [
    { href: links.email, label: links.emailDisplay },
    { href: links.github, label: 'GitHub', external: true },
    { href: links.linkedin, label: 'LinkedIn', external: true },
    { href: 'https://github.com/seanpatrickmay/seanpatrickmay.github.io', label: 'Site source', external: true },
  ].filter(item => item.href && item.label);

  return (
    <footer className="mt-10 border-t border-line py-8">
      <div className="section-container flex flex-col items-center gap-2 text-sm text-ink-muted sm:flex-row sm:justify-between">
        <p>© {year} Sean P. May</p>
        <ul className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          {items.map((item, i) => (
            <li key={item.label} className="flex items-center gap-3">
              {i > 0 && <span aria-hidden="true" className="text-ink-faint">·</span>}
              <TextLink href={item.href} external={item.external}>
                {item.label}
              </TextLink>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
