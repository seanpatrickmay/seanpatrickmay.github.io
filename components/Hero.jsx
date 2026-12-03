import { Github, Linkedin, Mail, FileText, LayoutGrid } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Pinboard from '@/components/Pinboard';
import PinCard from '@/components/PinCard';
import SidebarTimeline from '@/components/SidebarTimeline';

// The three proof points, as sticky notes along the foot of the board.
// `keep` stays on one line, so a figure never splits across the wrap.
const NOTES = [
  { text: 'Capital One: member-ID lookup', keep: '300 ms → 7 ms', rotate: -2.5 },
  { text: '175,000+ job postings a day into a', keep: 'quant data lake', rotate: 1.8 },
  { text: 'A Catan engine in Rust, ~300× faster', keep: 'than Catanatron', rotate: -1 },
];

/**
 * The top of the page, on the same kraft board as every section below it, so
 * the entrance reads as the first page of the scrapbook rather than a plain
 * text block sitting above one. It also carries what the old sidebar card
 * held (now / previously), so there is one thing at the top instead of two
 * competing cards. The toggles and section links live in the header.
 */
export default function Hero({ links, timeline = { current: [], past: [] } }) {
  return (
    <section id="home" aria-label="Intro" className="section-container scroll-mt-36 lg:scroll-mt-20">
      <Pinboard>

        {/* One column below 1400px: narrower, two columns pushed the card off
            the board and the polaroid over the tagline. Below it the order is
            intro, collage, notes; at 1400 the notes tuck under the intro. */}
        <div className="grid gap-10 min-[1400px]:grid-cols-12 min-[1400px]:gap-x-8 min-[1400px]:gap-y-10">
          <div className="order-1 min-[1400px]:col-span-7 min-[1400px]:col-start-1 min-[1400px]:row-start-1">
            <div className="animate-fade-up flex items-end gap-2 font-hand text-2xl text-ink-muted">
              <span>Hi, I&apos;m</span>
              {/* A hand-drawn arrow curling down into the name. */}
              <svg aria-hidden="true" viewBox="0 0 60 40" className="mb-[-14px] h-9 w-14" fill="none">
                <path
                  className="hero-draw"
                  d="M4 8 C 22 2, 44 6, 48 30"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  className="hero-draw hero-draw--late"
                  d="M40 24 L 48 31 L 54 22"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <h1 className="animate-fade-up mt-1 font-display text-6xl leading-[0.95] tracking-tight text-ink [animation-delay:80ms] sm:text-7xl xl:text-8xl">
              Sean P. May
            </h1>

            <p className="animate-fade-up mt-5 text-balance text-2xl font-semibold leading-snug text-ink [animation-delay:160ms] md:text-3xl">
              Software engineer building <span className="marker">AI and data systems</span>.
            </p>
            <p className="animate-fade-up mt-2 text-pretty text-lg text-ink-muted [animation-delay:220ms] md:text-xl">
              Recent work includes an AI tutoring platform, a quant research data pipeline and a Catan engine in Rust.
            </p>

            <p className="animate-fade-up mt-6 max-w-2xl text-pretty min-[1400px]:max-w-xl text-base leading-relaxed text-ink-muted [animation-delay:280ms]">
              I&apos;m finishing a B.S. in Computer Science and Mathematics at Northeastern this December, and in
              February 2027 I join Capital One&apos;s Technology Development Program in New York. Before that I built an
              agentic AI tutoring platform at NExT Consulting and interned as a software engineer at Capital One, and I
              currently do quant research at NU Systematic Alpha.
            </p>

            <div className="animate-fade-up mt-7 flex flex-wrap gap-2 [animation-delay:340ms]">
              <Button href="/projects/" variant="primary" icon={LayoutGrid}>
                View projects
              </Button>
              <Button href="/resume.pdf" icon={FileText}>
                Resume
              </Button>
              <Button href={links.github} icon={Github} external>
                GitHub
              </Button>
              <Button href={links.linkedin} icon={Linkedin} external>
                LinkedIn
              </Button>
              <Button href={links.email} icon={Mail}>
                Email
              </Button>
            </div>
          </div>

          {/* The collage: a taped polaroid and a pinned note of what i'm up to. */}
          <div className="order-2 min-[1400px]:order-none min-[1400px]:col-span-5 min-[1400px]:col-start-8 min-[1400px]:row-start-1 min-[1400px]:pt-6">
            <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:justify-start sm:pl-2 min-[1400px]:justify-end min-[1400px]:pl-0">
              <div className="hero-drop flex-none [animation-delay:200ms] sm:self-center">
                <PinCard rotation={-4} fastener="tape" className="polaroid w-48 sm:w-52">
                  <img
                    src="/images/headshot.webp"
                    alt="Sean P. May"
                    width={400}
                    height={400}
                    className="aspect-square w-full object-cover object-top"
                  />
                  <p className="mt-2 text-center font-hand text-xl leading-tight">
                    Boston → New York
                    <br />
                    Feb 2027
                  </p>
                </PinCard>
              </div>

              <div className="hero-drop w-full max-w-xs [animation-delay:320ms] sm:-ml-4 sm:mt-10 sm:min-w-0 sm:max-w-md sm:flex-1 min-[1400px]:mt-14 min-[1400px]:w-64 min-[1400px]:flex-none">
                <Card rotation={1.5} pin="blue" className="relative z-10" paperClassName="hero-timeline space-y-4 text-sm text-ink-muted">
                  <SidebarTimeline label="Next" entries={timeline.next ?? []} />
                  <SidebarTimeline label="Now" entries={timeline.current} />
                  <div className="border-t border-dashed border-line pt-4">
                    <SidebarTimeline label="Previously" entries={timeline.past} />
                  </div>
                </Card>
              </div>
            </div>
          </div>

          <ul className="order-3 flex flex-wrap justify-center gap-4 sm:justify-start sm:gap-5 min-[1400px]:order-none min-[1400px]:col-span-7 min-[1400px]:col-start-1 min-[1400px]:row-start-2 min-[1400px]:justify-start">
            {NOTES.map(({ text, keep, rotate }, i) => (
              <li key={text} className="hero-drop" style={{ animationDelay: `${420 + i * 90}ms` }}>
                <div className="sticky-note w-[9.25rem] p-3 font-hand text-lg leading-tight sm:w-40 sm:p-4 sm:text-xl md:w-44" style={{ '--note-rotate': `${rotate}deg` }}>
                  {text} <span className="whitespace-nowrap">{keep}</span>
                </div>
              </li>
            ))}
          </ul>

        </div>
      </Pinboard>
    </section>
  );
}
