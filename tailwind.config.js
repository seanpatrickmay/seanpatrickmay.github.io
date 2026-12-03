/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./pages/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
    "./app/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      // The palette lives in styles/globals.css as CSS variables, so light
      // and dark switch in one place. Use these names, not raw hex.
      colors: {
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          muted: 'rgb(var(--ink-muted) / <alpha-value>)',
          faint: 'rgb(var(--ink-faint) / <alpha-value>)',
        },
        line: 'rgb(var(--line) / <alpha-value>)',
        paper: 'rgb(var(--paper) / <alpha-value>)',
        stamp: 'rgb(var(--stamp) / <alpha-value>)',
        accent: {
          DEFAULT: 'rgb(var(--accent) / <alpha-value>)',
          hover: 'rgb(var(--accent-hover) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: [
          '"DM Sans"','ui-sans-serif','system-ui','-apple-system','sans-serif'
        ],
        display: [
          '"Instrument Serif"','Georgia','ui-serif','serif'
        ],
        // Decoration only: sticky notes, captions, margin notes. Never titles,
        // navigation or links.
        hand: [
          'Caveat','"Bradley Hand"','"Segoe Print"','cursive'
        ],
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 600ms ease-out both',
      },
      transitionDuration: {
        '400': '400ms',
      },
    },
  },
  plugins: [],
}
