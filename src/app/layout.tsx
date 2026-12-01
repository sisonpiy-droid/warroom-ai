import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'WarRoom — B2B Revenue Intelligence & Red-Team Critic Engine',
  description:
    'Enterprise multi-agent account intelligence, live website signal extraction, buying committee modeling, and bounded red-team claim verification.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen bg-[#08090a] text-[#f7f8f8] font-sans antialiased selection:bg-[#5e6ad2]/35 selection:text-[#f7f8f8]">
        {children}
      </body>
    </html>
  );
}
