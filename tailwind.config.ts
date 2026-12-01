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
        canvas: '#08090a',
        panel: '#0f1011',
        elevated: '#191a1b',
        hover: '#222428',
        indigoBrand: '#5e6ad2',
        indigoAccent: '#7170ff',
        indigoHover: '#828fff',
        ink: {
          primary: '#f7f8f8',
          secondary: '#d0d6e0',
          muted: '#8a8f98',
          subtle: '#62666d',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
