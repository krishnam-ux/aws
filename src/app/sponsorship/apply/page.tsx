import type { Metadata } from 'next';
import CollaborationApplicationForm from '@/components/sponsorship/CollaborationApplicationForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Submit Collaboration Request | AWS Student Community Day 2027',
  description:
    'Submit a sponsorship or collaboration inquiry for AWS Student Community Day 2027 at Chandigarh University – Uttar Pradesh.',
};

export default async function SponsorshipApplyPage({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = searchParams ? await searchParams : {};
  const contributeParam = typeof params.contribute === 'string' ? params.contribute : '';
  const initialContributions = contributeParam
    ? contributeParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return <CollaborationApplicationForm initialContributions={initialContributions} />;
}
