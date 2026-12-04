import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'WarRoom AI — Executive Revenue Intelligence & CFO Business Case Studio',
  description:
    'Boardroom-grade account intelligence, live website signal extraction, verified stakeholder mapping, and 4-tier deterministic CFO business cases.',
  openGraph: {
    title: 'WarRoom AI — Executive Revenue Intelligence Studio',
    description:
      '7-node parallel account research, 4-tier CFO Business Case Lab, expiring HMAC prospect links, and bounded Red-Team claim verification.',
    type: 'website',
    siteName: 'WarRoom AI',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WarRoom AI — Executive Revenue Intelligence Studio',
    description: 'Bounded Red-Team Critic GTM & CFO Business Case studio for enterprise revenue teams.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=Source+Sans+3:ital,wght@0,400;0,500;0,600;1,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen overflow-x-hidden bg-[#F5F3EC] text-[#171614] font-sans antialiased selection:bg-[#B84A27]/15 selection:text-[#171614]">
        {children}
      </body>
    </html>
  );
}
