import { LifeBuoy, ShieldCheck } from 'lucide-react';
import HomeReelLayout, { H2, P, UL } from '@/components/homereel/HomeReelLayout';
import Button from '@/components/ui/Button';

const FEATURES = [
  {
    title: 'Watch',
    items: [
      'Movies and shows with artwork, cast and details',
      'Resume where you left off, on any device that uses your server',
      'Seasons and episodes with watched state, audio tracks and subtitles',
    ],
  },
  {
    title: 'Listen',
    items: [
      'Music by artist, album and playlist, with a queue',
      'Audiobooks with chapters and synced progress (Audiobookshelf)',
      'Podcasts with episode lists (Audiobookshelf)',
    ],
  },
  {
    title: 'Take it with you',
    items: [
      'Download a movie, an episode, a season, an album or a playlist',
      'Downloads play with no connection; progress syncs when you reconnect',
      'See how much space downloads use and remove them in one go',
    ],
  },
];

/**
 * HomeReel product page (the App Store "Marketing URL"). The app is
 * "HomeReel"; its App Store listing is named "HomeReel Player". No store
 * link until the listing exists.
 */
export default function HomeReelHome() {
  return (
    <HomeReelLayout
      path="/homereel/"
      title="HomeReel: your home media server on Mac, iPhone and iPad"
      description="HomeReel is a native player for your own Jellyfin and Audiobookshelf servers: movies, shows, music, audiobooks and podcasts, streamed or downloaded for offline playback."
    >
      <div className="flex items-center gap-4">
        <img
          src="/images/homereel/icon.png"
          alt=""
          width={72}
          height={72}
          className="h-16 w-16 flex-none rounded-[22%] shadow-sm sm:h-[72px] sm:w-[72px]"
        />
        <div>
          <h1 className="font-display text-4xl tracking-tight text-ink sm:text-5xl">HomeReel</h1>
          <p className="text-ink-muted">Your home media server, on Mac, iPhone and iPad.</p>
        </div>
      </div>

      <P className="mt-6 text-lg">
        HomeReel is a native app for the media you already own. Point it at your Jellyfin server, and
        optionally Audiobookshelf, to stream movies, shows, music, audiobooks and podcasts, or download
        them for when you&apos;re offline.
      </P>
      <P className="text-sm">
        On the App Store, HomeReel is listed as <strong className="text-ink">HomeReel Player</strong>.
      </P>

      <div className="mt-6 flex flex-wrap gap-2">
        <Button href="/homereel/support/" variant="primary" icon={LifeBuoy}>
          Support
        </Button>
        <Button href="/homereel/privacy/" variant="secondary" icon={ShieldCheck}>
          Privacy policy
        </Button>
      </div>

      <figure className="mt-8">
        <img
          src="/images/homereel/1-home-720.webp"
          srcSet="/images/homereel/1-home-720.webp 720w, /images/homereel/1-home.webp 1200w"
          sizes="(min-width: 768px) 690px, 100vw"
          alt="HomeReel on a Mac: the Home screen showing movies to continue watching, with the library in the sidebar."
          width={1200}
          height={750}
          className="h-auto w-full rounded-md border border-line shadow-sm"
        />
        <figcaption className="mt-2 text-sm text-ink-faint">
          HomeReel on a Mac, connected to the public Jellyfin demo server.
        </figcaption>
      </figure>

      <div className="mt-2 grid gap-x-8 sm:grid-cols-2">
        {FEATURES.map(group => (
          <section key={group.title}>
            <H2>{group.title}</H2>
            <UL>
              {group.items.map(item => (
                <li key={item}>{item}</li>
              ))}
            </UL>
          </section>
        ))}
        <section>
          <H2>Private by design</H2>
          <UL>
            <li>No accounts with us, no analytics, no ads, no tracking</li>
            <li>Talks only to the servers you enter</li>
            <li>Your password stays in the Keychain on your device</li>
          </UL>
        </section>
      </div>

      <figure className="mt-10">
        <img
          src="/images/homereel/3-detail-720.webp"
          srcSet="/images/homereel/3-detail-720.webp 720w, /images/homereel/3-detail.webp 1200w"
          sizes="(min-width: 768px) 690px, 100vw"
          alt="A movie's detail page in HomeReel with Resume, Download and Queue buttons."
          width={1200}
          height={750}
          loading="lazy"
          decoding="async"
          className="h-auto w-full rounded-md border border-line shadow-sm"
        />
      </figure>

      <H2 id="requirements">What you need</H2>
      <P>
        A Mac with macOS 13 or later, or an iPhone or iPad with iOS 16 or later, and a Jellyfin server
        you can sign in to. Audiobookshelf is optional. HomeReel does not include any content and does
        not provide a server. It is an independent app, not affiliated with the Jellyfin or
        Audiobookshelf projects.
      </P>
    </HomeReelLayout>
  );
}
