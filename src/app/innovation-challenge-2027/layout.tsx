import type { Metadata } from 'next';
import { Space_Grotesk, IBM_Plex_Mono } from 'next/font/google';
import './ic27.css';
import { IC27_EVENT_META } from '@/lib/innovationChallengeConfig';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hn-display',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-hn-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: `${IC27_EVENT_META.brandName} — 2-Day Online Innovation Hackathon | AWS SBG CU-UP`,
  description: IC27_EVENT_META.description,
  openGraph: {
    title: IC27_EVENT_META.fullTitle,
    description: IC27_EVENT_META.description,
    type: 'website',
  },
};

export default function InnovationChallengeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`ic27-root ${spaceGrotesk.variable} ${ibmPlexMono.variable}`}>
      {children}
    </div>
  );
}
