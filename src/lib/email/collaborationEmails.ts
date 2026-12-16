import { sendEmail } from '@/lib/email/service';
import { siteConfig } from '@/data/siteConfig';
import { CollaborationRequest } from '@/types/collaboration';
import { SCD_2027_EVENT_INFO } from '@/lib/collaborationConfig';
import {
  renderScdSponsorshipConfirmationEmailHtml,
  renderScdSponsorshipConfirmationEmailText,
  SCD_CONFIRMATION_EMAIL_SUBJECT,
  escapeEmailHtml as escapeHtml,
} from '@/lib/email/scdSponsorshipConfirmationEmail';

function buildOrgAcknowledgmentPayload(req: CollaborationRequest, baseUrl?: string) {
  const configuredSiteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (baseUrl && baseUrl.startsWith('https://') ? baseUrl : '') ||
    'https://www.awssbgcuup.tech'
  )
    .trim()
    .replace(/\/$/, '');

  const vars = {
    contactName: req.contactName,
    organizationName: req.companyName,
    referenceId: req.referenceId,
    eventName: SCD_2027_EVENT_INFO.eventName,
    eventDate: SCD_2027_EVENT_INFO.date,
    attendance: SCD_2027_EVENT_INFO.expectedAttendance,
    eventFormat: 'Offline (On-Campus)',
    websiteUrl: `${configuredSiteUrl}/sponsorship`,
    contactEmail: SCD_2027_EVENT_INFO.contactEmail,
    assetBaseUrl: configuredSiteUrl,
  };

  return {
    html: renderScdSponsorshipConfirmationEmailHtml(vars),
    text: renderScdSponsorshipConfirmationEmailText(vars),
  };
}

function buildAdminAlertHtml(req: CollaborationRequest, adminPortalUrl: string): string {
  const contribs = req.contributionTypes.map((c) => escapeHtml(c)).join(', ');
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #F8FAFC; padding: 24px 16px; color: #0F172A;">
      <div style="max-width: 640px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #0B1B2B; padding: 20px 24px; border-bottom: 3px solid #FF9900; color: #FFFFFF;">
          <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #FF9900; font-weight: 700;">
            Admin Portal Notification
          </span>
          <h1 style="margin: 4px 0 0 0; font-size: 19px; font-weight: 800;">
            New SCD 2027 Collaboration Request: ${escapeHtml(req.companyName)}
          </h1>
        </div>

        <div style="padding: 24px;">
          <p style="margin: 0 0 14px 0; font-size: 14px; color: #334155;">
            A new sponsorship/collaboration request has been submitted for <strong>AWS Student Community Day 2027</strong>.
          </p>

          <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 20px;">
            <tr><td style="padding: 6px 0; color: #64748B; width: 38%;">Reference ID:</td><td style="padding: 6px 0; font-family: monospace; font-weight: 700; color: #0B1B2B;">${escapeHtml(req.referenceId)}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748B;">Organization:</td><td style="padding: 6px 0; font-weight: 700;">${escapeHtml(req.companyName)} (${escapeHtml(req.organizationType || 'N/A')})</td></tr>
            <tr><td style="padding: 6px 0; color: #64748B;">Contact Person:</td><td style="padding: 6px 0;">${escapeHtml(req.contactName)} (${escapeHtml(req.contactDesignation || 'N/A')})</td></tr>
            <tr><td style="padding: 6px 0; color: #64748B;">Official / Contact Email:</td><td style="padding: 6px 0;">${escapeHtml(req.officialEmail)} / ${escapeHtml(req.contactEmail)}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748B;">Phone / Mobile:</td><td style="padding: 6px 0;">${escapeHtml(req.contactMobile || req.contactNumber || 'N/A')}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748B;">Contribution Types:</td><td style="padding: 6px 0; font-weight: 600;">${contribs}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748B;">Estimated Value:</td><td style="padding: 6px 0;">${escapeHtml(req.estimatedValue || 'Not specified')}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748B;">Attachments Uploaded:</td><td style="padding: 6px 0;">${req.documents.length} file(s)</td></tr>
          </table>

          <a href="${escapeHtml(adminPortalUrl)}" style="display: inline-block; background-color: #FF9900; color: #0B1B2B; font-weight: 700; font-size: 13px; text-decoration: none; padding: 11px 20px; border-radius: 8px;">
            Review in Admin Portal &rarr;
          </a>
        </div>
      </div>
    </div>
  `;
}

/**
 * Dispatches acknowledgment to the submitting organization and alerts the configured admin team.
 * Never throws; returns structured delivery status so DB submission is always preserved.
 */
export async function sendCollaborationNotifications(
  req: CollaborationRequest,
  baseUrl?: string
): Promise<{
  acknowledgmentSent: boolean;
  adminAlertSent: boolean;
  lastAttemptAt: string;
  error?: string;
}> {
  const siteBase = (
    baseUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    'https://www.awssbgcuup.tech'
  ).replace(/\/$/, '');
  const adminPortalUrl = `${siteBase}/admin?tab=Collaborations&ref=${encodeURIComponent(req.referenceId)}`;

  // Section 10: Use the organization's submitted contact email (fallback to officialEmail only if empty)
  const recipientEmail = (req.contactEmail || req.officialEmail || '').trim().toLowerCase();

  // Support safe retries without generating duplicate confirmation emails
  const alreadyAckSent = Boolean(req.emailNotificationStatus?.acknowledgmentSent);
  const alreadyAdminSent = Boolean(req.emailNotificationStatus?.adminAlertSent);

  let acknowledgmentSent = alreadyAckSent;
  let adminAlertSent = alreadyAdminSent;
  const errors: string[] = [];

  if (!alreadyAckSent && recipientEmail) {
    try {
      const ackPayload = buildOrgAcknowledgmentPayload(req, baseUrl);
      const ackRes = await sendEmail({
        to: recipientEmail,
        recipientName: req.contactName,
        subject: SCD_CONFIRMATION_EMAIL_SUBJECT,
        html: ackPayload.html,
        text: ackPayload.text,
        type: 'collaboration_acknowledgment',
        category: 'COLLABORATION',
        triggeredBy: 'PUBLIC_SUBMISSION',
        metadata: {
          referenceId: req.referenceId,
          requestId: req.id,
          companyName: req.companyName,
        },
      });
      acknowledgmentSent = ackRes.success;
      if (!ackRes.success && ackRes.error) {
        errors.push(`Org ack: ${ackRes.error}`);
      }
    } catch (err: any) {
      errors.push(`Org ack exception: ${err?.message || 'Unknown error'}`);
    }
  }

  const adminEmail = (
    process.env.ADMIN_NOTIFICATION_EMAIL ||
    process.env.ADMIN_EMAIL ||
    siteConfig.email
  ).trim();

  if (!alreadyAdminSent && adminEmail) {
    try {
      const adminRes = await sendEmail({
        to: adminEmail,
        recipientName: 'AWS SBG Admin Team',
        subject: `[SCD 2027 Collaboration] ${req.companyName} (${req.referenceId})`,
        html: buildAdminAlertHtml(req, adminPortalUrl),
        type: 'collaboration_admin_alert',
        category: 'COLLABORATION',
        triggeredBy: 'SYSTEM_AUTO',
        metadata: {
          referenceId: req.referenceId,
          requestId: req.id,
          companyName: req.companyName,
        },
      });
      adminAlertSent = adminRes.success;
      if (!adminRes.success && adminRes.error) {
        errors.push(`Admin alert: ${adminRes.error}`);
      }
    } catch (err: any) {
      errors.push(`Admin alert exception: ${err?.message || 'Unknown error'}`);
    }
  }

  return {
    acknowledgmentSent,
    adminAlertSent,
    lastAttemptAt: new Date().toISOString(),
    ...(errors.length > 0 ? { error: errors.join('; ') } : {}),
  };
}

/**
 * Allows admins to send a direct follow-up communication to an organization and logs delivery.
 */
export async function sendAdminCollaborationContactEmail(params: {
  request: CollaborationRequest;
  to: string;
  subject: string;
  messageBody: string;
  adminUsername: string;
}): Promise<{ success: boolean; error?: string }> {
  const safeBody = escapeHtml(params.messageBody).replace(/\n/g, '<br/>');
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #0B1B2B; padding: 28px 16px; color: #F8FAFC;">
      <div style="max-width: 620px; margin: 0 auto; background-color: #112236; border: 1px solid #243B55; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #081423; padding: 20px 24px; border-bottom: 3px solid #FF9900;">
          <p style="margin: 0 0 4px 0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #FF9900; font-weight: 700;">
            AWS Student Community Day 2027 • Reference ${escapeHtml(params.request.referenceId)}
          </p>
          <h2 style="margin: 0; font-size: 18px; color: #FFFFFF;">${escapeHtml(params.subject)}</h2>
        </div>
        <div style="padding: 24px; font-size: 14px; line-height: 1.65; color: #E2E8F0;">
          ${safeBody}
        </div>
        <div style="background-color: #081423; padding: 14px 24px; border-top: 1px solid #1E334A; font-size: 11px; color: #94A3B8;">
          AWS Student Builder Group • ${SCD_2027_EVENT_INFO.institution}
        </div>
      </div>
    </div>
  `;

  const res = await sendEmail({
    to: params.to,
    recipientName: params.request.contactName,
    subject: params.subject,
    html,
    type: 'collaboration_status_update',
    category: 'COLLABORATION',
    triggeredBy: 'ADMIN_MANUAL',
    adminId: params.adminUsername,
    metadata: {
      referenceId: params.request.referenceId,
      requestId: params.request.id,
    },
  });

  return { success: res.success, error: res.error };
}
