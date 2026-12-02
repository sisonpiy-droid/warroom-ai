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
        canvas: '#F7F6F2',
        ivory: '#F7F6F2',
        panel: '#FFFFFF',
        surface: '#F2F0EA',
        borderWarm: '#E5E3DC',
        cobalt: {
          DEFAULT: '#2563EB',
          hover: '#1D4ED8',
          soft: '#EFF6FF',
        },
        amberCoral: {
          DEFAULT: '#EA580C',
          soft: '#FFF7ED',
        },
        emeraldBrand: {
          DEFAULT: '#059669',
          soft: '#ECFDF5',
        },
        ink: {
          primary: '#111318',
          secondary: '#4B5563',
          muted: '#6B7280',
          subtle: '#9CA3AF',
        },
      },
      fontFamily: {
        serif: ['var(--font-instrument-serif)', 'Georgia', 'serif'],
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        executive:
          '0 1px 2px rgba(17, 19, 24, 0.04), 0 8px 24px -12px rgba(17, 19, 24, 0.06)',
        'executive-hover':
          '0 2px 6px rgba(17, 19, 24, 0.06), 0 14px 32px -12px rgba(17, 19, 24, 0.09)',
        nav: '0 2px 10px rgba(17, 19, 24, 0.05), 0 12px 28px -14px rgba(17, 19, 24, 0.08)',
      },
    },
  },
  plugins: [],
};

export default config;
