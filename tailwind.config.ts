import type { Config } from "tailwindcss";

/**
 * Colours resolve to CSS variables holding raw "R G B" triplets (see
 * globals.css), wrapped so Tailwind can inject <alpha-value>. That keeps
 * opacity modifiers like bg-error/10 and bg-cream/40 working while letting
 * the whole palette swap under .dark.
 */
const c = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        cotton:      c("cotton"),
        paper:       c("paper"),
        cream:       c("cream"),
        ink:         c("ink"),
        graphite:    c("graphite"),
        "ink-soft":  c("ink-soft"),
        "ink-faint": c("ink-faint"),
        line:        c("line"),
        lavender:    c("lavender"),
        goldrush:    c("goldrush"),
        bubblegum:   c("bubblegum"),
        bronze:      c("bronze"),
        frost:       c("frost"),
        accent:      c("lavender"),
        "accent-2":  c("goldrush"),
        warn:        c("warn"),
        good:        c("good"),
        error:       c("error"),
      },
      fontFamily: {
        serif: ['Fraunces', 'Georgia', 'serif'],
        sans:  ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      /**
       * Named replacements for the hardcoded shadow-[3px_3px_0_#272727]
       * arbitrary values that were scattered through the app. Those baked
       * in a light-mode hex and couldn't follow the theme.
       */
      boxShadow: {
        'y2k-1':   '1px 1px 0 rgb(var(--shadow))',
        'y2k-2':   '2px 2px 0 rgb(var(--shadow))',
        'y2k':     '3px 3px 0 rgb(var(--shadow))',
        'y2k-3':   '3px 3px 0 rgb(var(--shadow))',
        'y2k-4':   '4px 4px 0 rgb(var(--shadow))',
        'y2k-5':   '5px 5px 0 rgb(var(--shadow))',
        'y2k-6':   '6px 6px 0 rgb(var(--shadow))',
        // Coloured variants
        'lav-2':   '2px 2px 0 rgb(var(--lavender))',
        'lav-3':   '3px 3px 0 rgb(var(--lavender))',
        'lav-4':   '4px 4px 0 rgb(var(--lavender))',
        'lav-6':   '6px 6px 0 rgb(var(--lavender))',
        'gold-2':  '2px 2px 0 rgb(var(--goldrush))',
        'gold-3':  '3px 3px 0 rgb(var(--goldrush))',
        'gold-4':  '4px 4px 0 rgb(var(--goldrush))',
        'gold-6':  '6px 6px 0 rgb(var(--goldrush))',
        'bub-2':   '2px 2px 0 rgb(var(--bubblegum))',
        'bub-3':   '3px 3px 0 rgb(var(--bubblegum))',
        'bub-4':   '4px 4px 0 rgb(var(--bubblegum))',
        'bub-6':   '6px 6px 0 rgb(var(--bubblegum))',
        'good-3':  '3px 3px 0 rgb(var(--good))',
        'good-4':  '4px 4px 0 rgb(var(--good))',
      },
      borderRadius: {
        'y2k': '14px',
      },
    },
  },
  plugins: [],
};
export default config;
