import { NextResponse } from 'next/server';
import {
  extractAdminToken,
  isAuthorizedAdmin,
  unauthorizedAdminResponse,
  verifyAdminToken,
} from '@/lib/adminAuth';
import { collaborationDb } from '@/lib/collaborationDb';
import {
  COLLABORATION_STATUSES,
  PARTNER_VERIFICATION_STATUSES,
  PartnerVerificationStatus,
  SupportingPartner,
} from '@/types/collaboration';
import { sanitizeHttpUrl, sanitizePlainText } from '@/lib/collaborationSecurity';
import {
  sendAdminCollaborationContactEmail,
  sendCollaborationNotifications,
} from '@/lib/email/collaborationEmails';

export const dynamic = 'force-dynamic';

const noStoreHeaders = { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' };

function getAdminActor(request: Request): string {
  const token = extractAdminToken(request);
  const verified = verifyAdminToken(token);
  return verified.username || 'admin';
}

export async function GET(request: Request) {
  if (!isAuthorizedAdmin(request)) {
    return unauthorizedAdminResponse();
  }

  try {
    const [requests, partners, ecosystem, activityLogs] = await Promise.all([
      collaborationDb.listRequests(),
      collaborationDb.listPartners(),
      collaborationDb.listEcosystemEntries(),
      collaborationDb.listActivityLogs(200),
    ]);

    const summary = {
      total: requests.length,
      new: requests.filter((r) => r.status === 'New').length,
      underReview: requests.filter((r) => r.status === 'Under Review').length,
      contacted: requests.filter((r) => r.status === 'Contacted').length,
      inDiscussion: requests.filter((r) => r.status === 'In Discussion').length,
      awaitingResponse: requests.filter((r) => r.status === 'Awaiting Response').length,
      approved: requests.filter((r) => r.status === 'Approved').length,
      rejected: requests.filter((r) => r.status === 'Rejected').length,
      completed: requests.filter((r) => r.status === 'Completed').length,
      archived: requests.filter((r) => r.status === 'Archived').length,
    };

    return NextResponse.json(
      {
        success: true,
        summary,
        requests,
        partners,
        ecosystem,
        activityLogs,
      },
      { headers: noStoreHeaders }
    );
  } catch (err: any) {
    console.error('[API Admin Collaborations GET Error]:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to load collaborations data.' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function POST(request: Request) {
  if (!isAuthorizedAdmin(request)) {
    return unauthorizedAdminResponse();
  }

  const actor = getAdminActor(request);

  try {
    const body = await request.json().catch(() => ({}));
    const action = sanitizePlainText(body.action, 80);

    // 1. Update Request Status
    if (action === 'update-status') {
      const id = sanitizePlainText(body.id, 120);
      const status = sanitizePlainText(body.status, 60);
      const statusNote = sanitizePlainText(body.note, 500);

      if (!COLLABORATION_STATUSES.includes(status as any)) {
        return NextResponse.json(
          { success: false, error: `Invalid collaboration status: ${status}` },
          { status: 400, headers: noStoreHeaders }
        );
      }

      const updated = await collaborationDb.updateRequest(id, {
        status,
        statusNote,
        actor,
      });

      if (!updated) {
        return NextResponse.json(
          { success: false, error: 'Collaboration request not found.' },
          { status: 404, headers: noStoreHeaders }
        );
      }

      return NextResponse.json({ success: true, request: updated }, { headers: noStoreHeaders });
    }

    // 2. Edit Internal Notes
    if (action === 'update-notes') {
      const id = sanitizePlainText(body.id, 120);
      const internalNotes = sanitizePlainText(body.internalNotes, 5000);
      const updated = await collaborationDb.updateRequest(id, { internalNotes, actor });
      if (!updated) {
        return NextResponse.json(
          { success: false, error: 'Collaboration request not found.' },
          { status: 404, headers: noStoreHeaders }
        );
      }
      return NextResponse.json({ success: true, request: updated }, { headers: noStoreHeaders });
    }

    // 3. Archive Request
    if (action === 'archive-request') {
      const id = sanitizePlainText(body.id, 120);
      const updated = await collaborationDb.updateRequest(id, {
        status: 'Archived',
        statusNote: 'Archived by administrator',
        actor,
      });
      if (!updated) {
        return NextResponse.json(
          { success: false, error: 'Collaboration request not found.' },
          { status: 404, headers: noStoreHeaders }
        );
      }
      return NextResponse.json({ success: true, request: updated }, { headers: noStoreHeaders });
    }

    // 4. Send Direct Contact Email to Organization
    if (action === 'contact-organization') {
      const id = sanitizePlainText(body.id, 120);
      const reqRecord = await collaborationDb.getRequestById(id);
      if (!reqRecord) {
        return NextResponse.json(
          { success: false, error: 'Collaboration request not found.' },
          { status: 404, headers: noStoreHeaders }
        );
      }

      const toEmail = sanitizePlainText(body.to, 254) || reqRecord.contactEmail || reqRecord.officialEmail;
      const subject = sanitizePlainText(body.subject, 200);
      const messageBody = sanitizePlainText(body.messageBody, 4000);
      const updateStatusTo = body.updateStatusTo ? sanitizePlainText(body.updateStatusTo, 60) : 'Contacted';

      if (!subject || !messageBody) {
        return NextResponse.json(
          { success: false, error: 'Subject and message body are required.' },
          { status: 400, headers: noStoreHeaders }
        );
      }

      const emailRes = await sendAdminCollaborationContactEmail({
        request: reqRecord,
        to: toEmail,
        subject,
        messageBody,
        adminUsername: actor,
      });

      await collaborationDb.logActivity({
        requestId: reqRecord.id,
        action: 'ORGANIZATION_CONTACTED',
        actor,
        details: `Sent email "${subject}" to ${toEmail}. Delivery: ${emailRes.success ? 'SUCCESS' : `FAILED (${emailRes.error})`}`,
      });

      let updatedReq = reqRecord;
      if (COLLABORATION_STATUSES.includes(updateStatusTo as any) && reqRecord.status === 'New') {
        updatedReq =
          (await collaborationDb.updateRequest(reqRecord.id, {
            status: updateStatusTo,
            statusNote: `Contacted via Admin Portal (${toEmail})`,
            actor,
          })) || reqRecord;
      }

      return NextResponse.json(
        { success: emailRes.success, error: emailRes.error, request: updatedReq },
        { status: emailRes.success ? 200 : 502, headers: noStoreHeaders }
      );
    }

    // 5. Retry Notification Emails if Initial Delivery Failed
    if (action === 'retry-notification-email') {
      const id = sanitizePlainText(body.id, 120);
      const reqRecord = await collaborationDb.getRequestById(id);
      if (!reqRecord) {
        return NextResponse.json(
          { success: false, error: 'Collaboration request not found.' },
          { status: 404, headers: noStoreHeaders }
        );
      }
      const origin = request.headers.get('origin') || undefined;
      const emailStatus = await sendCollaborationNotifications(reqRecord, origin);
      const updated = await collaborationDb.updateRequest(reqRecord.id, {
        emailNotificationStatus: emailStatus,
        actor,
      });
      await collaborationDb.logActivity({
        requestId: reqRecord.id,
        action: 'NOTIFICATION_RETRIED',
        actor,
        details: `Retried initial notification emails for ${reqRecord.referenceId}. Ack=${emailStatus.acknowledgmentSent}, Admin=${emailStatus.adminAlertSent}`,
      });
      return NextResponse.json({ success: true, request: updated, emailStatus }, { headers: noStoreHeaders });
    }

    // 6. Promote Collaboration Request to Supporting Partner (Defaults strictly to Proposed / private)
    if (action === 'promote-to-partner') {
      const id = sanitizePlainText(body.id, 120);
      const reqRecord = await collaborationDb.getRequestById(id);
      if (!reqRecord) {
        return NextResponse.json(
          { success: false, error: 'Collaboration request not found.' },
          { status: 404, headers: noStoreHeaders }
        );
      }

      const existingPartners = await collaborationDb.listPartners();
      const existing = existingPartners.find(
        (p) =>
          p.linkedRequestId === reqRecord.id ||
          p.organizationName.toLowerCase() === reqRecord.companyName.toLowerCase()
      );
      if (existing) {
        return NextResponse.json(
          { success: true, partner: existing, alreadyExists: true },
          { headers: noStoreHeaders }
        );
      }

      const draftPartner: SupportingPartner = {
        id: `partner_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        organizationName: reqRecord.companyName,
        logoUrl: '',
        logoDocId: reqRecord.companyLogoDocId || null,
        website: reqRecord.website || '',
        partnershipCategory: reqRecord.interestedCategory || 'Supporting Partner',
        partnershipDescription:
          reqRecord.productServiceDescription || reqRecord.proposedContributionDetails || '',
        contributionTypes: reqRecord.contributionTypes || [],
        confirmationStatus: 'Proposed',
        logoDisplayPermission: false,
        publicDisplayPermission: false,
        displayOrder: existingPartners.length + 1,
        linkedRequestId: reqRecord.id,
        updatedAt: new Date().toISOString(),
        updatedBy: actor,
      };

      const saved = await collaborationDb.upsertPartner(draftPartner, actor);
      return NextResponse.json({ success: true, partner: saved }, { headers: noStoreHeaders });
    }

    // 7. Create / Update Supporting Partner
    if (action === 'upsert-partner') {
      const p = body.partner || {};
      const organizationName = sanitizePlainText(p.organizationName, 200);
      if (!organizationName) {
        return NextResponse.json(
          { success: false, error: 'Organization Name is required.' },
          { status: 400, headers: noStoreHeaders }
        );
      }

      const websiteRaw = sanitizeHttpUrl(p.website);
      if (websiteRaw === null) {
        return NextResponse.json(
          { success: false, error: 'Invalid website URL.' },
          { status: 400, headers: noStoreHeaders }
        );
      }

      const logoUrlRaw = sanitizeHttpUrl(p.logoUrl);
      if (logoUrlRaw === null && p.logoUrl && !String(p.logoUrl).startsWith('/')) {
        return NextResponse.json(
          { success: false, error: 'Invalid logo URL.' },
          { status: 400, headers: noStoreHeaders }
        );
      }

      const confirmationStatus = PARTNER_VERIFICATION_STATUSES.includes(p.confirmationStatus)
        ? (p.confirmationStatus as PartnerVerificationStatus)
        : 'Proposed';

      const partner: SupportingPartner = {
        id: sanitizePlainText(p.id, 120) || `partner_${Date.now()}`,
        organizationName,
        logoUrl:
          typeof p.logoUrl === 'string' && p.logoUrl.startsWith('/')
            ? sanitizePlainText(p.logoUrl, 300)
            : logoUrlRaw || '',
        logoDocId: p.logoDocId ? sanitizePlainText(p.logoDocId, 120) : null,
        website: websiteRaw || '',
        partnershipCategory: sanitizePlainText(p.partnershipCategory, 150) || 'Supporting Partner',
        partnershipDescription: sanitizePlainText(p.partnershipDescription, 1500),
        contributionTypes: Array.isArray(p.contributionTypes)
          ? p.contributionTypes.map((c: unknown) => sanitizePlainText(c, 100)).filter(Boolean)
          : [],
        confirmationStatus,
        logoDisplayPermission: !!p.logoDisplayPermission,
        publicDisplayPermission: !!p.publicDisplayPermission,
        displayOrder: Number.isFinite(Number(p.displayOrder)) ? Number(p.displayOrder) : 0,
        linkedRequestId: p.linkedRequestId ? sanitizePlainText(p.linkedRequestId, 120) : null,
        updatedAt: new Date().toISOString(),
        updatedBy: actor,
      };

      const saved = await collaborationDb.upsertPartner(partner, actor);
      return NextResponse.json({ success: true, partner: saved }, { headers: noStoreHeaders });
    }

    // 8. Delete Supporting Partner
    if (action === 'delete-partner') {
      const id = sanitizePlainText(body.id, 120);
      await collaborationDb.deletePartner(id, actor);
      return NextResponse.json({ success: true }, { headers: noStoreHeaders });
    }

    // 9. Update Technology Ecosystem Verification Status (AWS, DataCamp, Scrimba)
    if (action === 'update-ecosystem') {
      const id = sanitizePlainText(body.id, 120);
      const verificationStatus = body.verificationStatus;
      if (
        verificationStatus !== undefined &&
        !PARTNER_VERIFICATION_STATUSES.includes(verificationStatus)
      ) {
        return NextResponse.json(
          { success: false, error: 'Invalid verification status.' },
          { status: 400, headers: noStoreHeaders }
        );
      }

      const updated = await collaborationDb.updateEcosystemEntry(
        id,
        {
          verificationStatus,
          logoDisplayPermission:
            body.logoDisplayPermission !== undefined ? !!body.logoDisplayPermission : undefined,
          auditNotes:
            body.auditNotes !== undefined ? sanitizePlainText(body.auditNotes, 1000) : undefined,
        },
        actor
      );

      if (!updated) {
        return NextResponse.json(
          { success: false, error: 'Technology ecosystem entry not found.' },
          { status: 404, headers: noStoreHeaders }
        );
      }

      return NextResponse.json({ success: true, entry: updated }, { headers: noStoreHeaders });
    }

    return NextResponse.json(
      { success: false, error: 'Unknown administrative action.' },
      { status: 400, headers: noStoreHeaders }
    );
  } catch (err: any) {
    console.error('[API Admin Collaborations POST Error]:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Collaboration administrative action failed.' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function PATCH(request: Request) {
  return POST(request);
}
