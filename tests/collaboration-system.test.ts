import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { collaborationDb } from '../src/lib/collaborationDb';
import {
  generateCollaborationReferenceId,
  DEFAULT_TECHNOLOGY_ECOSYSTEM,
  SCD_2027_EVENT_INFO,
} from '../src/lib/collaborationConfig';
import {
  escapeCsvCell,
  sanitizeHttpUrl,
  sanitizePlainText,
  verifyUploadedFileMagicBytes,
} from '../src/lib/collaborationSecurity';
import { sendCollaborationNotifications } from '../src/lib/email/collaborationEmails';
import {
  renderScdSponsorshipConfirmationEmailHtml,
  renderScdSponsorshipConfirmationEmailText,
  SCD_CONFIRMATION_EMAIL_SUBJECT,
} from '../src/lib/email/scdSponsorshipConfirmationEmail';
import { generateAdminToken, verifyAdminToken } from '../src/lib/adminAuth';
import { db } from '../src/lib/db';
import { GET as getPublicSponsorship } from '../src/app/api/sponsorship/public/route';
import { GET as getAdminCollaborations, POST as postAdminCollaborations } from '../src/app/api/admin/collaborations/route';
import { GET as getAdminExport } from '../src/app/api/admin/collaborations/export/route';
import { GET as getAdminDocument } from '../src/app/api/admin/collaborations/documents/[docId]/route';
import { POST as postPublicCollaborate } from '../src/app/api/collaborate/route';

const DB_DIR = path.join(process.cwd(), 'src', 'data', 'db');
const FILES_TO_BACKUP = [
  'collaboration_requests.json',
  'collaboration_documents.json',
  'supporting_partners.json',
  'technology_ecosystem.json',
  'collaboration_activity_logs.json',
  'email_logs.json',
];

const backups = new Map<string, string | null>();
for (const file of FILES_TO_BACKUP) {
  const full = path.join(DB_DIR, file);
  backups.set(file, fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null);
}

test.after(() => {
  for (const [file, content] of backups.entries()) {
    const full = path.join(DB_DIR, file);
    if (content === null) {
      if (fs.existsSync(full)) fs.unlinkSync(full);
    } else {
      fs.writeFileSync(full, content, 'utf8');
    }
  }
});

test('1. Security Helpers: Sanitization, Magic Bytes, CSV Formula Injection & Auth', () => {
  // XSS stripping
  assert.equal(sanitizePlainText('<script>alert(1)</script>Acme Corp'), 'alert(1)Acme Corp');
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpUrl('https://aws.amazon.com/'), 'https://aws.amazon.com/');

  // Magic byte verification
  const validPdf = Buffer.from('%PDF-1.7\n1 0 obj', 'ascii');
  const fakePdf = Buffer.from('MZ\x90\x00ThisIsAnExe', 'ascii');
  assert.equal(verifyUploadedFileMagicBytes(validPdf, 'application/pdf'), true);
  assert.equal(verifyUploadedFileMagicBytes(fakePdf, 'application/pdf'), false);

  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(verifyUploadedFileMagicBytes(validPng, 'image/png'), true);
  assert.equal(verifyUploadedFileMagicBytes(validPdf, 'image/png'), false);

  // CSV formula neutralization
  assert.equal(escapeCsvCell('=CMD|"/C calc"!A0'), '"\'=CMD|""/C calc""!A0"');
});

test('2. Reference ID Format & Confirmed Official Partners (AWS, DataCamp, Scrimba)', async () => {
  const ref1 = generateCollaborationReferenceId();
  const ref2 = generateCollaborationReferenceId();
  assert.match(ref1, /^SCD27-\d{6}-[A-Z0-9]{3}$/);
  assert.notEqual(ref1, ref2);

  // Public GET should display AWS, DataCamp, Scrimba as Confirmed Official Partners with logos
  const res = await getPublicSponsorship();
  const json = await res.json();
  assert.equal(json.success, true);
  assert.equal(json.hasConfirmedEcosystem, true);
  assert.equal(json.ecosystemHeading, 'Our Supporting Organizations');
  assert.equal(json.ecosystem.length, 3);
  for (const item of json.ecosystem) {
    assert.equal(item.verificationStatus, 'Confirmed');
    assert.equal(item.logoDisplayPermission, true);
    assert.ok(item.logoPath, `Expected valid logoPath for confirmed partner ${item.name}`);
  }
  assert.equal(json.supportingPartners.length, 0);
});

test('3. End-to-End Public Form Submission, Storage, Reference ID & Email Notifications', async () => {
  const uniqueSuffix = Date.now();
  const body = {
    companyName: `CloudNova Builders ${uniqueSuffix}`,
    organizationType: 'Technology Company',
    website: 'https://cloudnova.example.com',
    industry: 'Cloud Infrastructure',
    officialEmail: `partnerships.${uniqueSuffix}@example.com`,
    contactNumber: '+91 9811122334',
    companyLinkedin: 'https://linkedin.com/company/cloudnova',
    contactName: 'Riya Malhotra',
    contactDesignation: 'Developer Relations Lead',
    contactEmail: `riya.${uniqueSuffix}@example.com`,
    contactMobile: '+91 9811122335',
    contributionTypes: ['Cloud Credits', 'Goodies & Merchandise', 'Competition Prizes'],
    proposedContributionDetails: 'Providing 250 sticker packs and sandbox cloud lab vouchers.',
    estimatedValue: '', // Intentionally empty — no compulsory fixed amount!
    quantity: '250 units',
    interestedCategory: 'Prize & Voucher Partner',
    brandingOpportunities: true,
    speakingMentorship: true,
    additionalMessage: 'Excited to support AWS Student Community Day 2027 at CU-UP.',
    consent: true,
  };

  const req = new Request('http://localhost:3000/api/collaborate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const res = await postPublicCollaborate(req);
  const json = await res.json();

  assert.equal(res.status, 201);
  assert.equal(json.success, true);
  assert.match(json.referenceId, /^SCD27-\d{6}-[A-Z0-9]{3}$/);

  // Verify stored in Collaboration DB
  const saved = await collaborationDb.getRequestById(json.requestId);
  assert.ok(saved);
  assert.equal(saved.companyName, body.companyName);
  assert.equal(saved.status, 'New');
  assert.deepEqual(saved.contributionTypes, body.contributionTypes);
  assert.equal(saved.statusHistory.length >= 1, true);

  // Verify Email Logs recorded acknowledgment and admin alert
  const logs = await db.emailLogs.getAll();
  const ackLog = logs.find(
    (l: any) =>
      l.type === 'collaboration_acknowledgment' &&
      l.metadata?.referenceId === json.referenceId
  );
  const adminLog = logs.find(
    (l: any) =>
      l.type === 'collaboration_admin_alert' &&
      l.metadata?.referenceId === json.referenceId
  );
  assert.ok(ackLog, 'Organization acknowledgment email log must exist');
  assert.equal(ackLog.subject, 'Collaboration Request Received – AWS Student Community Day 2027');
  assert.ok(
    ackLog.recipient.includes(body.contactEmail.toLowerCase()),
    'Confirmation email must be sent to submitted contactEmail'
  );
  assert.ok(adminLog, 'Admin alert email log must exist');
});

test('4. Admin Authorization Enforcement & Full Collaboration Management Workflow', async () => {
  // Unauthorized request must fail 401
  const unauthRes = await getAdminCollaborations(
    new Request('http://localhost:3000/api/admin/collaborations')
  );
  assert.equal(unauthRes.status, 401);

  const unauthExportRes = await getAdminExport(
    new Request('http://localhost:3000/api/admin/collaborations/export')
  );
  assert.equal(unauthExportRes.status, 401);

  const adminToken = generateAdminToken('awsadmin@culko.in');
  assert.equal(verifyAdminToken(adminToken).valid, true);

  // Authorized GET
  const authRes = await getAdminCollaborations(
    new Request('http://localhost:3000/api/admin/collaborations', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
  );
  assert.equal(authRes.status, 200);
  const adminData = await authRes.json();
  assert.equal(adminData.success, true);
  assert.ok(adminData.summary.total >= 1);
  const target = adminData.requests[0];

  // Update status -> In Discussion
  const statusRes = await postAdminCollaborations(
    new Request('http://localhost:3000/api/admin/collaborations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        action: 'update-status',
        id: target.id,
        status: 'In Discussion',
        note: 'Initial call scheduled with sponsor POC',
      }),
    })
  );
  const statusJson = await statusRes.json();
  assert.equal(statusJson.success, true);
  assert.equal(statusJson.request.status, 'In Discussion');
  assert.equal(statusJson.request.statusHistory[0].status, 'In Discussion');
  assert.equal(statusJson.request.statusHistory[0].changedBy, 'awsadmin@culko.in');

  // Promote to Supporting Partner (Must remain Proposed & Private initially!)
  const promoteRes = await postAdminCollaborations(
    new Request('http://localhost:3000/api/admin/collaborations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        action: 'promote-to-partner',
        id: target.id,
      }),
    })
  );
  const promoteJson = await promoteRes.json();
  assert.equal(promoteJson.success, true);
  assert.equal(promoteJson.partner.confirmationStatus, 'Proposed');
  assert.equal(promoteJson.partner.publicDisplayPermission, false);
  assert.equal(promoteJson.partner.logoDisplayPermission, false);

  // Verify Proposed partner is NOT exposed publicly
  const pubBefore = await (await getPublicSponsorship()).json();
  assert.equal(pubBefore.supportingPartners.length, 0);

  // Admin confirms partner & enables public + logo permissions
  const confirmRes = await postAdminCollaborations(
    new Request('http://localhost:3000/api/admin/collaborations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        action: 'upsert-partner',
        partner: {
          ...promoteJson.partner,
          confirmationStatus: 'Confirmed',
          publicDisplayPermission: true,
          logoDisplayPermission: false, // Test logo still restricted even when partner confirmed
        },
      }),
    })
  );
  assert.equal((await confirmRes.json()).success, true);

  const pubConfirmed = await (await getPublicSponsorship()).json();
  assert.equal(pubConfirmed.supportingPartners.length, 1);
  assert.equal(pubConfirmed.supportingPartners[0].organizationName, target.companyName);
  assert.equal(pubConfirmed.supportingPartners[0].logoSrc, null, 'Logo must not leak without logoDisplayPermission');

  // Export CSV Check
  const exportRes = await getAdminExport(
    new Request('http://localhost:3000/api/admin/collaborations/export', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
  );
  assert.equal(exportRes.status, 200);
  const csvText = await exportRes.text();
  assert.match(csvText, /Reference ID/);
  assert.ok(csvText.includes(target.referenceId));
});

test('5. Admin Controls Ecosystem Verification, Logo Permissions & Neutral/Confirmed Headings', async () => {
  const adminToken = generateAdminToken('awsadmin@culko.in');

  // Admin restricts DataCamp logo permission & sets status back to Proposed temporarily
  const restrictRes = await postAdminCollaborations(
    new Request('http://localhost:3000/api/admin/collaborations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        action: 'update-ecosystem',
        id: 'eco-datacamp',
        verificationStatus: 'Proposed',
        logoDisplayPermission: false,
        auditNotes: 'Temporarily testing permission toggle',
      }),
    })
  );
  const restrictJson = await restrictRes.json();
  assert.equal(restrictJson.success, true);
  assert.equal(restrictJson.entry.verificationStatus, 'Proposed');
  assert.equal(restrictJson.entry.logoDisplayPermission, false);

  const pubRestricted = await (await getPublicSponsorship()).json();
  const dcRestricted = pubRestricted.ecosystem.find((e: any) => e.slug === 'datacamp');
  assert.equal(dcRestricted.logoPath, null, 'Restricted partner must omit logo path publicly');

  // Restore DataCamp back to Confirmed & logo permitted
  const restoreRes = await postAdminCollaborations(
    new Request('http://localhost:3000/api/admin/collaborations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        action: 'update-ecosystem',
        id: 'eco-datacamp',
        verificationStatus: 'Confirmed',
        logoDisplayPermission: true,
        auditNotes: 'Confirmed official partner for AWS Student Community Day 2027.',
      }),
    })
  );
  assert.equal((await restoreRes.json()).success, true);

  const pubAfter = await (await getPublicSponsorship()).json();
  assert.equal(pubAfter.hasConfirmedEcosystem, true);
  assert.equal(pubAfter.ecosystemHeading, 'Our Supporting Organizations');
  assert.equal(pubAfter.ecosystem.find((e: any) => e.slug === 'datacamp').logoPath, '/logos/datacamp-donates.jpg');
});

test('6. Multipart FormData Upload, Private Document Storage & Admin Download Authorization', async () => {
  const form = new FormData();
  form.append('companyName', 'VectorStack AI');
  form.append('organizationType', 'Startup');
  form.append('officialEmail', 'team@vectorstack.example.com');
  form.append('contactName', 'Kabir Mehta');
  form.append('contactEmail', 'kabir@vectorstack.example.com');
  form.append('contactMobile', '+91 9876543210');
  form.append('contributionTypes', 'Food and Refreshments');
  form.append('contributionTypes', 'Software and Developer Tools');
  form.append('additionalMessage', 'Happy to sponsor snacks & student Pro accounts.');
  form.append('consent', 'true');

  // Minimal valid 1x1 PNG + PDF
  const pngBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
  ]);
  const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF', 'ascii');

  form.append('companyLogo', new File([pngBytes], 'vector-logo.png', { type: 'image/png' }));
  form.append('sponsorshipProposal', new File([pdfBytes], 'proposal.pdf', { type: 'application/pdf' }));

  const res = await postPublicCollaborate(
    new Request('http://localhost:3000/api/collaborate', {
      method: 'POST',
      body: form,
    })
  );
  assert.equal(res.status, 201);
  const json = await res.json();
  const saved = await collaborationDb.getRequestById(json.requestId);
  assert.ok(saved);
  assert.equal(saved.documents.length, 2);
  assert.ok(saved.companyLogoDocId);

  const proposalMeta = saved.documents.find((d) => d.category === 'sponsorship_proposal');
  assert.ok(proposalMeta);

  // Unauthenticated access MUST be denied (401)
  const unauthDocRes = await getAdminDocument(
    new Request(`http://localhost:3000/api/admin/collaborations/documents/${proposalMeta.id}`),
    { params: Promise.resolve({ docId: proposalMeta.id }) }
  );
  assert.equal(unauthDocRes.status, 401);

  // Authorized Admin access MUST succeed (200)
  const adminToken = generateAdminToken('awsadmin@culko.in');
  const authDocRes = await getAdminDocument(
    new Request(`http://localhost:3000/api/admin/collaborations/documents/${proposalMeta.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }),
    { params: Promise.resolve({ docId: proposalMeta.id }) }
  );
  assert.equal(authDocRes.status, 200);
  assert.equal(authDocRes.headers.get('Content-Type'), 'application/pdf');
});

test('7. SCD 2027 Sponsorship Confirmation Email Template: Variables, Escaping, Layout & Compatibility', () => {
  assert.equal(
    SCD_CONFIRMATION_EMAIL_SUBJECT,
    'Collaboration Request Received – AWS Student Community Day 2027'
  );

  const html = renderScdSponsorshipConfirmationEmailHtml({
    contactName: 'Ananya <script>alert(1)</script> Sharma',
    organizationName: 'Acme & Co "Cloud"',
    referenceId: 'SCD27-889900-XYZ',
    eventName: 'AWS Student Community Day 2027',
    eventDate: 'March 2027',
    attendance: '200–300 Students',
    eventFormat: 'Offline (On-Campus)',
    websiteUrl: 'https://www.awssbgcuup.tech/sponsorship',
    contactEmail: 'awssbgchandigarhuniversity@gmail.com',
  });

  // Dynamic values interpolated and XSS-escaped
  assert.ok(html.includes('Ananya &lt;script&gt;alert(1)&lt;/script&gt; Sharma'));
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.ok(html.includes('Acme &amp; Co &quot;Cloud&quot;'));
  assert.ok(html.includes('SCD27-889900-XYZ'));
  assert.ok(html.includes('AWS Student Community Day 2027'));
  assert.ok(html.includes('March 2027'));
  assert.ok(html.includes('200–300 Students'));
  assert.ok(html.includes('Offline (On-Campus)'));
  assert.ok(html.includes('https://www.awssbgcuup.tech/sponsorship'));

  // Key visual sections matching reference design & responsive email table rules
  assert.ok(html.includes('Collaboration Request Received'));
  assert.ok(html.includes('Your request has been successfully received.'));
  assert.ok(html.includes('What Happens Next?'));
  assert.ok(html.includes('Review'));
  assert.ok(html.includes('Discussion'));
  assert.ok(html.includes('Collaboration'));
  assert.ok(html.includes('View Event Details'));
  assert.ok(html.includes('max-width:600px'));
  assert.ok(html.includes('@media screen and (max-width: 620px)'));

  // Email-client safe HTTPS raster images (no relative or SVG <img src>)
  assert.ok(html.includes('https://www.awssbgcuup.tech/aws-logo.png'));
  assert.ok(html.includes('https://www.awssbgcuup.tech/chandigarh-university-logo.jpg'));
  assert.ok(html.includes('https://www.awssbgcuup.tech/cu-campus-hero-dark.png'));
  assert.equal(/<img[^>]+src=["'][^"']*\.svg/i.test(html), false);

  // Verified social URLs (LinkedIn and Instagram only; YouTube removed)
  assert.ok(html.includes('https://www.linkedin.com/company/aws-sbg-cu/'));
  assert.ok(html.includes('https://www.instagram.com/awssbgcu/'));
  assert.equal(html.includes('youtube.com'), false);

  // Plain-text version also contains all details
  const text = renderScdSponsorshipConfirmationEmailText({
    contactName: 'Ananya Sharma',
    organizationName: 'Acme & Co',
    referenceId: 'SCD27-889900-XYZ',
    eventName: 'AWS Student Community Day 2027',
    eventDate: 'March 2027',
    attendance: '200–300 Students',
    eventFormat: 'Offline (On-Campus)',
    websiteUrl: 'https://www.awssbgcuup.tech/sponsorship',
  });
  assert.ok(text.includes('Dear Ananya Sharma,'));
  assert.ok(text.includes('SCD27-889900-XYZ'));
  assert.ok(text.includes('View Event Details: https://www.awssbgcuup.tech/sponsorship'));
});

test('8. Safe Email Retry Idempotency Prevents Duplicate Confirmation Emails', async () => {
  const logsBefore = await db.emailLogs.getAll();
  const ref = 'SCD27-777777-DUP';
  const countBefore = logsBefore.filter(
    (l: any) => l.type === 'collaboration_acknowledgment' && l.metadata?.referenceId === ref
  ).length;

  await sendCollaborationNotifications(
    {
      id: 'col_dup_test',
      referenceId: ref,
      eventName: 'AWS Student Community Day 2027',
      companyName: 'Idempotent Corp',
      organizationType: 'Technology Company',
      website: 'https://idempotent.example.com',
      industry: 'Cloud',
      officialEmail: 'org@idempotent.example.com',
      contactNumber: '+91 9811100000',
      companyLinkedin: '',
      contactName: 'Neha Singh',
      contactDesignation: 'Director',
      contactEmail: 'neha@idempotent.example.com',
      contactMobile: '+91 9811100001',
      contactLinkedin: '',
      contributionTypes: ['Financial Support'],
      proposedContributionDetails: '',
      estimatedValue: '',
      quantity: '',
      productServiceDescription: '',
      preferredDeliveryDate: '',
      additionalRequirements: '',
      interestedCategory: 'Supporting Partner',
      brandingOpportunities: false,
      productDemonstration: false,
      exhibitionBooth: false,
      speakingMentorship: false,
      recruitmentInteraction: false,
      additionalExpectations: '',
      documents: [],
      additionalMessage: '',
      consent: true,
      status: 'New',
      internalNotes: 'CONFIDENTIAL_INTERNAL_ADMIN_NOTE',
      statusHistory: [],
      emailNotificationStatus: {
        acknowledgmentSent: true,
        adminAlertSent: true,
        lastAttemptAt: new Date().toISOString(),
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    'http://localhost:3000'
  );

  const logsAfter = await db.emailLogs.getAll();
  const countAfter = logsAfter.filter(
    (l: any) => l.type === 'collaboration_acknowledgment' && l.metadata?.referenceId === ref
  ).length;
  assert.equal(countAfter, countBefore, 'Already-sent confirmation email must not be duplicated on retry');
});
