import HomeReelLayout, { H2, P, UL, Code } from '@/components/homereel/HomeReelLayout';
import TextLink from '@/components/ui/TextLink';
import { CONTACT_EMAIL, CONTACT_MAILTO } from '@/lib/contact';

const PRIVACY_EFFECTIVE = 'December 21, 2026';

/**
 * HomeReel privacy policy (the App Store "Privacy Policy URL").
 *
 * Every statement here was checked against the app's source (mediaApp,
 * branches hq/rename-mini-media-arrplayer-14f1 and
 * hq/homereel-for-iphone-shared-med-a3a0). If the app starts sending data
 * anywhere new, this page and the App Privacy answers in App Store Connect
 * must change with it.
 */
export default function HomeReelPrivacy() {
  return (
    <HomeReelLayout
      path="/homereel/privacy/"
      title="HomeReel Privacy Policy"
      description="HomeReel collects no data. It talks only to the Jellyfin and Audiobookshelf servers you choose, and keeps your password in the Keychain on your device."
    >
      <h1 className="font-display text-4xl tracking-tight text-ink">HomeReel Privacy Policy</h1>
      <p className="mt-2 text-sm text-ink-faint">
        Effective {PRIVACY_EFFECTIVE}. Applies to HomeReel for Mac, iPhone and iPad.
      </p>

      <div className="mt-6 rounded-md border border-line bg-ink/[0.03] p-4 leading-relaxed text-ink">
        <strong>The short version:</strong> HomeReel does not collect any data. The developer runs no
        servers, never receives anything from the app, and the app contains no analytics, advertising,
        crash-reporting or tracking code. HomeReel talks only to the Jellyfin and Audiobookshelf
        servers that you enter.
      </div>

      <H2 id="what-is-sent">What HomeReel sends, and where</H2>
      <P>
        Everything HomeReel sends goes to the server addresses you type in, and nowhere else. That
        includes:
      </P>
      <UL>
        <li>
          <strong className="text-ink">Your username and password</strong>, sent to your server when
          you sign in so it can issue a sign-in token.
        </li>
        <li>
          <strong className="text-ink">A device description</strong> that Jellyfin expects from every
          app: the app name and version, a random device ID created when you first open the app, and a
          device name (your Mac&apos;s computer name, or &ldquo;iPhone&rdquo; on iPhone and iPad). Your
          server uses these to list the device on its dashboard.
        </li>
        <li>
          <strong className="text-ink">Playback progress</strong> (what you played and where you
          stopped), so the server can offer &ldquo;resume&rdquo; on all your devices. Progress saved
          while offline is sent when you reconnect.
        </li>
        <li>
          <strong className="text-ink">Ordinary requests</strong> for your library, artwork, streams and
          downloads.
        </li>
      </UL>
      <P>
        If your server redirects a request to a different address, HomeReel removes your sign-in
        details from the redirected request, and it never follows a redirect from HTTPS to plain HTTP.
      </P>

      <H2 id="on-device">What stays on your device</H2>
      <UL>
        <li>
          <strong className="text-ink">Password and sign-in tokens:</strong> stored in the Keychain on
          this device only. They do not sync through iCloud Keychain and are not restored to other
          devices.
        </li>
        <li>
          <strong className="text-ink">Settings:</strong> your server addresses, username, server user ID
          and the random device ID, in a file inside the app&apos;s private storage.
        </li>
        <li>
          <strong className="text-ink">Downloads, artwork and library cache:</strong> in the app&apos;s
          private storage. On iPhone and iPad, downloads are excluded from iCloud and device backups.
        </li>
        <li>
          <strong className="text-ink">A download activity log</strong> (network lost and regained,
          retries, sync results) that helps explain a failed download. Passwords and tokens are removed
          from it, and it never leaves your device.
        </li>
      </UL>

      <H2 id="does-not">What HomeReel does not do</H2>
      <UL>
        <li>No analytics, advertising, crash-reporting or other third-party code of any kind.</li>
        <li>No developer accounts or developer-run servers, so the developer cannot see who uses the app or what they watch.</li>
        <li>No tracking across other companies&apos; apps or websites, and no selling or sharing of data.</li>
        <li>No access to your contacts, photos, location, camera or microphone.</li>
        <li>On Mac, the app runs in Apple&apos;s App Sandbox and its only extra permission is making outgoing network connections.</li>
      </UL>

      <H2 id="local-network">Local network access</H2>
      <P>
        Home media servers often live on your home network, so the first time you connect, your device
        may ask to let HomeReel find devices on your local network. HomeReel uses this only to reach
        the server you entered. Plain <Code>http://</Code> connections are allowed only to home-network,
        loopback and Tailscale (<Code>*.ts.net</Code>) addresses; servers on the public internet must use
        HTTPS.
      </P>

      <H2 id="apple">Apple</H2>
      <P>
        Apple handles App Store downloads and, if you have chosen to share analytics with app
        developers in your device&apos;s settings, may give the developer anonymous crash reports and
        usage statistics. That is covered by{' '}
        <TextLink href="https://www.apple.com/legal/privacy/" external>Apple&apos;s privacy policy</TextLink>,
        not by HomeReel.
      </P>

      <H2 id="servers">Your servers</H2>
      <P>
        Jellyfin and Audiobookshelf servers are run by you, or by whoever gave you an account. What
        those servers record is up to their operator and is not covered by this policy. HomeReel is an
        independent app and is not affiliated with the Jellyfin or Audiobookshelf projects.
      </P>

      <H2 id="delete">Removing your data</H2>
      <UL>
        <li><strong className="text-ink">Sign out</strong> (in Settings) removes your saved password and tokens from the Keychain.</li>
        <li><strong className="text-ink">Delete downloads</strong> one at a time or all at once from Downloads.</li>
        <li>
          On iPhone and iPad, deleting the app removes its files. On Mac, the app&apos;s files are in{' '}
          <Code>~/Library/Containers/com.seanmay.homereel</Code>, which you can move to the Trash after
          deleting the app.
        </li>
        <li>Anything your server stored, such as watch history, is managed on the server.</li>
      </UL>

      <H2 id="children">Children</H2>
      <P>
        HomeReel collects no personal information from anyone, including children under 13.
      </P>

      <H2 id="changes">Changes to this policy</H2>
      <P>
        If HomeReel ever changes how it handles data, this page will be updated before that version is
        released, with a new effective date at the top.
      </P>

      <H2 id="contact">Contact</H2>
      <P>
        Questions about privacy: <TextLink href={CONTACT_MAILTO}>{CONTACT_EMAIL}</TextLink>. For help
        with the app, see <TextLink href="/homereel/support/">HomeReel Support</TextLink>.
      </P>
    </HomeReelLayout>
  );
}
