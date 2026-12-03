import Link from 'next/link';
import { ArrowUpRight, Check } from 'lucide-react';

const VARIANTS = { primary: 'pill-accent', secondary: 'pill-outline', quiet: 'pill-ghost' };

// Plain <a> for anything Next should not route: other sites, mail, files.
const isPlainHref = href => /^(https?:|mailto:|tel:)/.test(href) || /\.(pdf|xml|json)$/.test(href);

/**
 * The one button. Three variants: `primary` (one per view), `secondary`, and
 * `quiet`. With `href` it is a link styled as a button; without, a <button>.
 * The icon always sits on the left. `external` adds the ↗ on the right (the
 * only thing that ever goes there) and opens a new tab.
 */
export default function Button({
  href,
  variant = 'secondary',
  icon: Icon,
  external = false,
  className = '',
  children,
  ...rest
}) {
  const classes = `${VARIANTS[variant] ?? VARIANTS.secondary} ${className}`.trim();
  const inner = (
    <>
      {Icon && <Icon className="h-4 w-4 flex-none" aria-hidden="true" />}
      {children}
      {external && (
        <>
          <ArrowUpRight className="h-3.5 w-3.5 flex-none opacity-70" aria-hidden="true" />
          <span className="sr-only"> (opens in new tab)</span>
        </>
      )}
    </>
  );

  if (!href) {
    return (
      <button type="button" className={classes} {...rest}>
        {inner}
      </button>
    );
  }
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes} {...rest}>
        {inner}
      </a>
    );
  }
  if (isPlainHref(href)) {
    return (
      <a href={href} className={classes} {...rest}>
        {inner}
      </a>
    );
  }
  return (
    <Link href={href} className={classes} {...rest}>
      {inner}
    </Link>
  );
}

/**
 * A filter that stays on or off. Announces its state with aria-pressed and
 * shows it with a tick and a filled chip, so it never relies on colour alone.
 * `swatch` is an optional colour dot (a map category's pin colour).
 */
export function ToggleChip({ pressed, onClick, swatch, className = '', children, ...rest }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick} className={`chip ${className}`.trim()} {...rest}>
      {pressed ? (
        <Check className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
      ) : swatch ? (
        <span aria-hidden="true" className="h-2.5 w-2.5 flex-none rounded-full" style={{ backgroundColor: swatch }} />
      ) : null}
      {children}
    </button>
  );
}
