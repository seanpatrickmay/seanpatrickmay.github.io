import AppDocLayout, { H2, P, UL, Code } from '@/components/AppDocLayout';
import TextLink from '@/components/ui/TextLink';

const CONTACT = 'sean.may101@gmail.com';
const PRIVACY_EFFECTIVE = 'December 20, 2026';

const CAPITOL = {
  name: 'Capitol Hunt',
  pages: [{ href: '/capitol/privacy.html', label: 'Privacy' }],
  icon: '/images/capitol/icon.png',
  contactEmail: CONTACT,
};

/**
 * Capitol Hunt privacy policy (the App Store "Privacy Policy URL").
 *
 * The text is the policy in the app's repo (hq-app-capitol-ios,
 * docs/privacy-policy.html); change both together. The App Store listing links
 * to /capitol/privacy.html, so next.config.js exports this page at that exact
 * file rather than at /capitol/privacy/.
 */
export default function CapitolPrivacy() {
  return (
    <AppDocLayout
      app={CAPITOL}
      path="/capitol/privacy.html"
      title="Capitol Hunt Privacy Policy"
      description="Capitol Hunt collects only the game data needed to run a live round: your roster name, team, hit status and GPS location while you are in a game. No ads, no analytics, no tracking, and everything is purged after the event."
    >
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-faint">Capitol Hunt · iOS App</p>
      <h1 className="mt-1 font-display text-4xl tracking-tight text-ink">Privacy Policy</h1>
      <p className="mt-2 text-sm text-ink-faint">Effective Date: {PRIVACY_EFFECTIVE}</p>

      <H2 id="summary">1. Summary</H2>
      <P>
        Capitol Hunt is a companion location tracker for an outdoor multiplayer dodgeball game. The app
        collects only the minimum game data needed to run a live round: the roster name you pick, your
        host-assigned team (District), in-game hit/respawn status, and GPS location while you are
        actively joined in a game.
      </P>
      <div className="mt-4 rounded-md border border-line bg-ink/[0.03] p-4 leading-relaxed text-ink">
        We do <strong>not</strong> run ads, use third-party analytics or tracking SDKs, build user
        profiles, or sell or share your location with third parties.
      </div>

      <H2 id="information-we-collect">2. Information We Collect</H2>
      <UL>
        <li>
          <strong className="text-ink">Roster Name &amp; Team:</strong> Picked by you from the host's
          preset roster when joining with an invite link, QR code, or game code. No account, email
          address, phone number, or password is required.
        </li>
        <li>
          <strong className="text-ink">Precise Location (Foreground &amp; Background):</strong> While you
          are joined in an active game, the app collects GPS latitude, longitude, accuracy, and timestamp
          to show periodic "pulse" positions on the arena map, check shrinking-zone boundaries, and run
          Half-Map Hazard countdowns.
        </li>
        <li>
          <strong className="text-ink">Game Status Events:</strong> Self-reported hit, undo, revive, and
          elimination events with an idempotent client event ID so offline taps sync safely.
        </li>
      </UL>

      <H2 id="background-location">3. Why Background ("Always") Location Is Used</H2>
      <P>
        During the outdoor game, players move around the play area with their iPhones locked in their
        pockets. Background location updates allow the app to continue recording and uploading periodic
        GPS fixes (~30–60 second cadence, 15 m distance filter, plus significant-change backup) while
        the screen is locked.
      </P>
      <UL>
        <li>
          The standard iOS blue background-location indicator remains visible whenever background
          tracking is active.
        </li>
        <li>
          GPS works without cellular data or Wi-Fi; if you lose signal, fixes are queued locally on your
          device with timestamps and uploaded automatically when connectivity returns.
        </li>
        <li>
          Background tracking stops immediately when you tap{' '}
          <strong className="text-ink">Switch Player / Leave Game → Leave Game</strong> or when the host
          purges the event.
        </li>
      </UL>

      <H2 id="network">4. Local Network &amp; Data Transmission</H2>
      <P>
        To keep updates responsive during the game, the app may first check for the local game host on
        house Wi-Fi (using iOS Local Network permission) before automatically falling back to the game
        host's encrypted HTTPS server over cellular. No data is transmitted to any third-party service.
      </P>

      <H2 id="retention">5. Retention &amp; Automatic Purge</H2>
      <UL>
        <li>
          All server-side game state and location history are automatically purged after the event (no
          later than <strong className="text-ink">January 2, 2027</strong>).
        </li>
        <li>
          When the server purges an event, it responds with HTTP <Code>410 Gone</Code>, which immediately
          stops background tracking in the iOS app and deletes local GPS/status queues, cached game
          state, and your Keychain player key.
        </li>
        <li>
          You may also leave a game and delete all local device data at any time from{' '}
          <strong className="text-ink">Standings → Connection &amp; Settings → Switch Player / Leave Game</strong>,
          or uninstall the app.
        </li>
      </UL>

      <H2 id="children">6. Children's Privacy</H2>
      <P>
        Capitol Hunt is intended for adult social outdoor games (17+) and is not directed to children
        under 13.
      </P>

      <H2 id="contact">7. Contact</H2>
      <P>
        If you have questions about this Privacy Policy or want data removed before the scheduled
        automatic purge, contact the developer at{' '}
        <TextLink href={`mailto:${CONTACT}`}>{CONTACT}</TextLink>.
      </P>

      <p className="mt-9 text-sm text-ink-faint">
        Capitol Hunt · com.seanmay.capitol · Last updated {PRIVACY_EFFECTIVE}
      </p>
    </AppDocLayout>
  );
}
