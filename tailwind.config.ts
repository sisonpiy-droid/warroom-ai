import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        parchment: '#F5F3EC',
        ivory: '#FCFBF8',
        paper: '#FFFFFF',
        sand: '#EAE6DC',
        borderCream: '#E5E0D5',
        borderRing: '#DDD8CC',
        terracotta: {
          DEFAULT: '#B84A27',
          hover: '#9B3B1D',
          soft: '#FAF0EC',
        },
        sage: {
          DEFAULT: '#2F6B4F',
          soft: '#EEF5F1',
        },
        ochre: {
          DEFAULT: '#9A6700',
          soft: '#FDF8E8',
        },
        crimson: {
          DEFAULT: '#A62B2B',
          soft: '#FDF2F2',
        },
        ink: {
          primary: '#171614',
          secondary: '#5A5852',
          muted: '#85827A',
        },
      },
      fontFamily: {
        serif: ['var(--font-instrument-serif)', 'Georgia', 'Cambria', 'serif'],
        sans: ['var(--font-source-sans)', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['var(--font-ibm-plex-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        ring: '0 0 0 1px #DDD8CC',
        'ring-accent': '0 0 0 1px #B84A27',
      },
    },
  },
  plugins: [],
};

export default config;
