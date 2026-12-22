import AppDocLayout from '@/components/AppDocLayout';

export { H2, P, UL, Code } from '@/components/AppDocLayout';

// The three public pages App Store Connect links to (marketing, support,
// privacy). Kept together so each page's tab row and footer agree.
export const HOMEREEL_PAGES = [
  { href: '/homereel/', label: 'HomeReel' },
  { href: '/homereel/support/', label: 'Support' },
  { href: '/homereel/privacy/', label: 'Privacy' },
];

const HOMEREEL = { name: 'HomeReel', pages: HOMEREEL_PAGES, icon: '/images/homereel/icon.png' };

/** The HomeReel pages' shell: AppDocLayout with HomeReel's tabs and icon. */
export default function HomeReelLayout(props) {
  return <AppDocLayout app={HOMEREEL} {...props} />;
}
