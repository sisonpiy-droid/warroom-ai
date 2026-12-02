import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'WarRoom AI — Executive Revenue Intelligence Studio',
  description:
    'Enterprise multi-agent account intelligence, live website signal extraction, buying committee modeling, and bounded red-team claim verification.',
  openGraph: {
    title: 'WarRoom AI — Executive Revenue Intelligence Studio',
    description:
      '7-node parallel account research & bounded Red-Team Critic loop with 99.7% claim grounding, live HTML intelligence, and CRM exports.',
    type: 'website',
    siteName: 'WarRoom AI',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WarRoom AI — Executive Revenue Intelligence Studio',
    description: 'Bounded Red-Team Critic GTM agentic loop built for enterprise revenue teams.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#F7F6F2] text-[#111318] font-sans antialiased selection:bg-[#2563EB]/15 selection:text-[#111318]">
        {children}
      </body>
    </html>
  );
}
