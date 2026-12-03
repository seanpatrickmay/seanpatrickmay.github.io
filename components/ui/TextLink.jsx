import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

const isPlainHref = href => /^(https?:|mailto:|tel:|#)/.test(href) || /\.(pdf|xml|json)$/.test(href);

/**
 * The one inline link: teal, always underlined, with the shared focus ring.
 * `external` opens a new tab and adds a small ↗.
 */
export default function TextLink({ href, external = false, className = '', children, ...rest }) {
  const classes = `text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:text-accent-hover hover:decoration-current ${className}`.trim();
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes} {...rest}>
        {children}
        <ArrowUpRight className="ml-0.5 inline h-3 w-3 align-baseline" aria-hidden="true" />
        <span className="sr-only"> (opens in new tab)</span>
      </a>
    );
  }
  if (isPlainHref(href)) {
    return (
      <a href={href} className={classes} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes} {...rest}>
      {children}
    </Link>
  );
}
