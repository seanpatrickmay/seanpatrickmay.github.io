import TextLink from '@/components/ui/TextLink';

/**
 * Where a number or a figure comes from: a link when there is something to
 * check, plain text when there is not. Only a private project may have no
 * link, and then its label says "self-reported" (lib/deepDive.js enforces
 * this).
 *
 * The visible text is the source's own label, so three links in a row can
 * all read "paper · Table 3". `about` names what each one backs, so a
 * screen reader hears three different links.
 */
export default function Source({ source, about, className = '' }) {
  if (!source?.href) return <span className={`text-ink-muted ${className}`}>{source?.label}</span>;
  return (
    <TextLink
      href={source.href}
      external
      data-source=""
      className={`[overflow-wrap:anywhere] ${className}`}
    >
      {source.label}
      {about && <span className="sr-only">, the source for {about}</span>}
    </TextLink>
  );
}
