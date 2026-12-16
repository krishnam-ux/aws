import { NextResponse } from 'next/server';
import { collaborationDb } from '@/lib/collaborationDb';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Public read-only endpoint for Sponsorship & Collaboration page.
 * STRICT PRIVACY:
 * - Never exposes collaboration requests, internal notes, contact emails/phones, or uploaded proposals.
 * - Exposes Supporting Partners ONLY when confirmed AND permitted for public display.
 * - Masks logos unless logoDisplayPermission is explicitly true.
 */
export async function GET() {
  try {
    const [ecosystemEntries, allPartners] = await Promise.all([
      collaborationDb.listEcosystemEntries(),
      collaborationDb.listPartners(),
    ]);

    const sanitizedEcosystem = ecosystemEntries.map((entry) => ({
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

    const publicPartners = allPartners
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

    return NextResponse.json(
      {
        success: true,
        ecosystemHeading: hasConfirmedEcosystem
          ? 'Our Supporting Organizations'
          : 'Technology Platforms & Learning Ecosystem',
        hasConfirmedEcosystem,
        ecosystem: sanitizedEcosystem,
        supportingPartners: publicPartners,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
      }
    );
  } catch (err) {
    console.error('[API Sponsorship Public GET Error]:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to load sponsorship information.' },
      { status: 500 }
    );
  }
}
