import { Mail } from 'lucide-react';
import HomeReelLayout, { H2, P, UL, Code } from '@/components/homereel/HomeReelLayout';
import Button from '@/components/ui/Button';
import TextLink from '@/components/ui/TextLink';
import { CONTACT_EMAIL, CONTACT_MAILTO } from '@/lib/contact';

// Each answer describes what the app actually does (mediaApp source), so a
// change in behaviour there means a change here.
const FAQ = [
  {
    id: 'plaintext-http',
    q: '“Plaintext HTTP is only allowed for local network…”',
    a: (
      <>
        Servers on the public internet must use HTTPS. Plain <Code>http://</Code> works only for
        home-network addresses (such as <Code>192.168.x.x</Code> or <Code>.local</Code> names), this
        device itself, and Tailscale (<Code>*.ts.net</Code>) addresses. Use your server&apos;s{' '}
        <Code>https://</Code> address instead.
      </>
    ),
  },
  {
    id: 'local-network',
    q: 'My device asked about finding devices on my local network.',
    a: (
      <>
        Allow it. HomeReel needs it to reach a server on your home network. If you said no, turn it
        on in Settings › Privacy &amp; Security › Local Network (iPhone and iPad) or System Settings ›
        Privacy &amp; Security › Local Network (Mac, on macOS 15 and later).
      </>
    ),
  },
  {
    id: 'away-from-home',
    q: 'It works at home but not when I’m out.',
    a: (
      <>
        A home-network address like <Code>http://192.168.1.20:8096</Code> only works on that network.
        Away from home, use an HTTPS address for your server, or a private network such as Tailscale.
        Anything you downloaded still plays without a connection.
      </>
    ),
  },
  {
    id: 'downloads',
    q: 'How do downloads and offline playback work?',
    a: (
      <>
        Download a movie, an episode, a season, an album or a playlist, and it plays with no
        connection at all. Progress you make offline is sent to your server when you reconnect. On
        iPhone and iPad, downloads keep going in the background and are left out of iCloud backups.
        Manage or delete them in Downloads; Settings shows how much space they use.
      </>
    ),
  },
  {
    id: 'audiobooks-empty',
    q: 'Audiobooks and podcasts are empty.',
    a: (
      <>
        Those come from Audiobookshelf, which is optional. Add its address in Settings. Movies, shows
        and music come from Jellyfin.
      </>
    ),
  },
  {
    id: 'cannot-sign-in',
    q: 'I can’t sign in.',
    a: (
      <>
        Check that the address opens in a web browser on the same device, including the port (Jellyfin
        is usually <Code>:8096</Code>), and that the username and password work in Jellyfin&apos;s own
        web app. If your server is on your home network, make sure you are on that network.
      </>
    ),
  },
  {
    id: 'content',
    q: 'Does HomeReel come with movies or music?',
    a: (
      <>
        No. HomeReel plays what is on your own Jellyfin and Audiobookshelf servers; it does not include
        or sell any content and does not provide a server.
      </>
    ),
  },
  {
    id: 'sign-out',
    q: 'How do I sign out or remove my data?',
    a: (
      <>
        Sign out in Settings to remove your saved password and tokens from the Keychain; downloads stay
        until you delete them. See the <TextLink href="/homereel/privacy/#delete">privacy policy</TextLink>{' '}
        for everything the app stores.
      </>
    ),
  },
];

export default function HomeReelSupport() {
  return (
    <HomeReelLayout
      path="/homereel/support/"
      title="HomeReel Support"
      description="Help with HomeReel, the Mac, iPhone and iPad player for your own Jellyfin and Audiobookshelf servers: setup, downloads, troubleshooting and contact."
    >
      <h1 className="font-display text-4xl tracking-tight text-ink">HomeReel Support</h1>
      <P>
        HomeReel plays movies, shows, music, audiobooks and podcasts from your own Jellyfin and
        Audiobookshelf servers, on Mac, iPhone and iPad.
      </P>

      <div className="mt-6 rounded-md border border-line bg-ink/[0.03] p-4">
        <p className="font-semibold text-ink">Need help?</p>
        <p className="mt-1 leading-relaxed text-ink-muted">
          Email <TextLink href={CONTACT_MAILTO}>{CONTACT_EMAIL}</TextLink>. Please include your device,
          its macOS or iOS version, your server type and version, and what you saw.
        </p>
        <Button href={`${CONTACT_MAILTO}?subject=HomeReel%20support`} variant="primary" icon={Mail} className="mt-3">
          Email support
        </Button>
      </div>

      <H2 id="requirements">Requirements</H2>
      <UL>
        <li>Mac with macOS 13 Ventura or later.</li>
        <li>iPhone or iPad with iOS or iPadOS 16 or later.</li>
        <li>A Jellyfin server you can sign in to. Audiobookshelf is optional, for audiobooks and podcasts.</li>
      </UL>

      <H2 id="getting-started">Getting started</H2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 leading-relaxed text-ink-muted marker:text-ink-faint">
        <li>
          Enter your Jellyfin server address, for example <Code>https://jellyfin.example.com</Code>, or{' '}
          <Code>http://192.168.1.20:8096</Code> on your home network.
        </li>
        <li>Optionally, enter your Audiobookshelf address for audiobooks and podcasts.</li>
        <li>Sign in with your server username and password.</li>
      </ol>
      <P>
        No server yet? Try the public Jellyfin demo: server <Code>https://demo.jellyfin.org/stable</Code>,
        username <Code>demo</Code>, empty password.
      </P>

      <H2 id="faq">Common questions</H2>
      <dl className="mt-2">
        {FAQ.map(item => (
          <div key={item.id} id={item.id} className="scroll-mt-24 border-b border-line/70 py-4 last:border-b-0">
            <dt className="font-semibold text-ink">{item.q}</dt>
            <dd className="mt-1.5 leading-relaxed text-ink-muted">{item.a}</dd>
          </div>
        ))}
      </dl>

      <P className="mt-6">
        Privacy: HomeReel collects no data. Read the{' '}
        <TextLink href="/homereel/privacy/">HomeReel privacy policy</TextLink>.
      </P>
    </HomeReelLayout>
  );
}
