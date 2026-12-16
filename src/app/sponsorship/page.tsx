import type { Metadata } from 'next';
import SponsorshipPageClient, {
  PublicEcosystemItem,
  PublicSupportingPartner,
} from '@/components/sponsorship/SponsorshipPageClient';
import { collaborationDb } from '@/lib/collaborationDb';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sponsorship & Collaboration | AWS Student Community Day 2027 — CU-UP',
  description:
    'Become a Supporting Partner for AWS Student Community Day 2027 (March 2027, Chandigarh University – Uttar Pradesh). Every contribution makes a difference.',
};

export default async function SponsorshipPage() {
  const [ecosystemEntries, allPartners] = await Promise.all([
    collaborationDb.listEcosystemEntries(),
    collaborationDb.listPartners(),
  ]);

  const sanitizedEcosystem: PublicEcosystemItem[] = ecosystemEntries.map((entry) => ({
    id: entry.id,
    name: entry.name,
    slug: entry.slug,
    website: entry.website,
    ecosystemRole: entry.ecosystemRole,
    verificationStatus: entry.verificationStatus,
    logoDisplayPermission: entry.logoDisplayPermission,
    logoPath: entry.logoDisplayPermission ? entry.logoPath : null,
    brandColor: entry.brandColor,
    displayOrder: entry.displayOrder,
  }));

  const hasConfirmedEcosystem = sanitizedEcosystem.some(
    (e) => e.verificationStatus === 'Confirmed'
  );

  const publicPartners: PublicSupportingPartner[] = allPartners
    .filter(
      (partner) =>
        partner.confirmationStatus === 'Confirmed' && partner.publicDisplayPermission === true
    )
    .map((partner) => ({
      id: partner.id,
      organizationName: partner.organizationName,
      website: partner.website,
      partnershipCategory: partner.partnershipCategory,
      partnershipDescription: partner.partnershipDescription,
      contributionTypes: partner.contributionTypes,
      confirmationStatus: partner.confirmationStatus,
      logoDisplayPermission: partner.logoDisplayPermission,
      logoSrc: partner.logoDisplayPermission
        ? partner.logoDocId
          ? `/api/sponsorship/partner-logo/${partner.id}`
          : partner.logoUrl || null
        : null,
      displayOrder: partner.displayOrder,
    }));

  const ecosystemHeading = hasConfirmedEcosystem
    ? 'Our Supporting Organizations'
    : 'Technology Platforms & Learning Ecosystem';

  return (
    <SponsorshipPageClient
      initialEcosystemHeading={ecosystemHeading}
      initialHasConfirmedEcosystem={hasConfirmedEcosystem}
      initialEcosystem={sanitizedEcosystem}
      initialSupportingPartners={publicPartners}
    />
  );
}
