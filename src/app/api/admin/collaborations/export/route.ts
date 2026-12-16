import { NextResponse } from 'next/server';
import {
  extractAdminToken,
  isAuthorizedAdmin,
  unauthorizedAdminResponse,
  verifyAdminToken,
} from '@/lib/adminAuth';
import { collaborationDb } from '@/lib/collaborationDb';
import { escapeCsvCell } from '@/lib/collaborationSecurity';

export const dynamic = 'force-dynamic';

/**
 * Admin-only CSV export for Collaboration Requests with formula-injection protection.
 */
export async function GET(request: Request) {
  if (!isAuthorizedAdmin(request)) {
    return unauthorizedAdminResponse();
  }

  const actor = verifyAdminToken(extractAdminToken(request)).username || 'admin';
  const { searchParams } = new URL(request.url);
  const statusFilter = (searchParams.get('status') || '').trim();

  const allRequests = await collaborationDb.listRequests();
  const filtered =
    statusFilter && statusFilter !== 'ALL'
      ? allRequests.filter((r) => r.status === statusFilter)
      : allRequests;

  const headers = [
    'Reference ID',
    'Company Name',
    'Organization Type',
    'Website',
    'Industry',
    'Official Email',
    'Contact Number',
    'Company LinkedIn',
    'Contact Person',
    'Designation',
    'Contact Email',
    'Contact Mobile',
    'Contact LinkedIn',
    'Contribution Types',
    'Proposed Contribution Details',
    'Estimated Value',
    'Quantity',
    'Product/Service Description',
    'Preferred Delivery Date',
    'Interested Category',
    'Branding',
    'Product Demo',
    'Exhibition Booth',
    'Speaking/Mentorship',
    'Recruitment/Internship',
    'Additional Expectations',
    'Documents Count',
    'Additional Message',
    'Status',
    'Internal Notes',
    'Submitted At',
  ];

  const rows = filtered.map((r) =>
    [
      r.referenceId,
      r.companyName,
      r.organizationType,
      r.website,
      r.industry,
      r.officialEmail,
      r.contactNumber,
      r.companyLinkedin,
      r.contactName,
      r.contactDesignation,
      r.contactEmail,
      r.contactMobile,
      r.contactLinkedin,
      (r.contributionTypes || []).join('; '),
      r.proposedContributionDetails,
      r.estimatedValue,
      r.quantity,
      r.productServiceDescription,
      r.preferredDeliveryDate,
      r.interestedCategory,
      r.brandingOpportunities ? 'Yes' : 'No',
      r.productDemonstration ? 'Yes' : 'No',
      r.exhibitionBooth ? 'Yes' : 'No',
      r.speakingMentorship ? 'Yes' : 'No',
      r.recruitmentInteraction ? 'Yes' : 'No',
      r.additionalExpectations,
      (r.documents || []).length,
      r.additionalMessage,
      r.status,
      r.internalNotes,
      r.createdAt,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');

  await collaborationDb.logActivity({
    requestId: null,
    action: 'RECORDS_EXPORTED',
    actor,
    details: `Exported ${filtered.length} collaboration records (filter: ${statusFilter || 'ALL'})`,
  });

  return new NextResponse(csvContent, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="scd2027-collaborations-${new Date().toISOString().slice(0, 10)}.csv"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}
