import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  setInnovationChallengeMemoryMode,
  resetInnovationChallengeMemoryStore,
  innovationChallengeDb,
} from '../src/lib/innovationChallengeDb';
import {
  saveRegistrationDraft,
  issueOtpForParticipant,
  verifyParticipantOtp,
  finalizeRegistration,
  submitRound1Presentation,
  reviewRound1AndRound2,
  publishWinnersAndResults,
  computeAdminAnalytics,
  ServiceError,
} from '../src/lib/innovationChallengeService';
import { GET as adminGet, PATCH as adminPatch } from '../src/app/api/admin/innovation-challenge-2027/route';
import { GET as adminDownloadGet } from '../src/app/api/admin/innovation-challenge-2027/submissions/[registrationId]/download/route';
import { generateAdminToken } from '../src/lib/adminAuth';

process.env.IC27_STORAGE_MODE = 'memory';
process.env.IC27_DISABLE_REAL_EMAIL = 'true';

function buildParticipants(emails: string[]) {
  return emails.map((email, idx) => ({
    slot: (idx + 1) as 1 | 2 | 3,
    fullName: `Synthetic Student ${idx + 1}`,
    email,
    college: 'Synthetic Institute',
    course: 'B.Tech CSE',
    academicYear: '2nd Year',
    mobile: idx === 0 ? '9876543210' : '',
  }));
}

async function registerAndVerifyTeam(teamName: string, emails: string[]) {
  const { registration, sessionToken } = await saveRegistrationDraft({
    teamName,
    teamSize: emails.length,
    themeId: 'ai-automation',
    projectTitle: `${teamName} Idea`,
    projectDescription: 'Synthetic test description',
    participants: buildParticipants(emails),
    ipAddress: '127.0.0.1',
  });

  for (let i = 1; i <= emails.length; i++) {
    let otpCode = '';
    await issueOtpForParticipant({
      registrationId: registration.id,
      sessionToken,
      slot: i as 1 | 2 | 3,
      ipAddress: '127.0.0.1',
      __onGeneratedOtpForTest: (otp) => {
        otpCode = otp;
      },
    });
    await verifyParticipantOtp({
      registrationId: registration.id,
      sessionToken,
      slot: i as 1 | 2 | 3,
      otp: otpCode,
      ipAddress: '127.0.0.1',
    });
  }

  return { registrationId: registration.id, sessionToken };
}

// Valid minimal magic-byte buffers for PDF, PPTX (ZIP), PNG
const PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
const PPTX_BUFFER = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x00, 0x00]);
const PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const FAKE_BUFFER = Buffer.from('not a real presentation file');

const VALID_AWS_PAYLOAD = {
  awsServices: ['Amazon S3', 'AWS Lambda'],
  awsServicePurposes: [
    { service: 'Amazon S3', purpose: 'Stores sanitized uploaded documents privately.' },
    { service: 'AWS Lambda', purpose: 'Processes document extraction events serverlessly.' },
  ],
  awsIntegrationExplanation: 'The frontend uploads documents via presigned URLs to Amazon S3, which invokes an AWS Lambda processor to generate structured summaries.',
  awsDocumentation: 'Documented on slides 4-6 of pitch-deck.pptx and README section "AWS Architecture".',
  awsDocumentationUrl: 'https://github.com/example/smart-triage#aws-architecture',
  awsArchitectureFile: { fileName: 'aws-arch.png', buffer: PNG_BUFFER },
  awsEvidenceFile: { fileName: 'aws-console-sanitized.png', buffer: PNG_BUFFER },
};

describe('HACKNOVA 2027 — Variable Team Size (2–3) & Two-Round Competition Suite', () => {
  beforeEach(() => {
    setInnovationChallengeMemoryMode(true);
    resetInnovationChallengeMemoryStore();
    process.env.IC27_DISABLE_REAL_EMAIL = 'true';
  });

  it('Scenario 1: Two CUUP members -> ₹0 free eligibility, confirmed with no slot 3 required', async () => {
    const t = await registerAndVerifyTeam('Duo CUUP', ['d1@culkomail.in', 'd2@culkomail.in']);
    const fin = await finalizeRegistration({
      registrationId: t.registrationId,
      sessionToken: t.sessionToken,
      ipAddress: '127.0.0.1',
    });
    assert.equal(fin.state, 'CONFIRMED');
    if (fin.state === 'CONFIRMED') {
      assert.equal(fin.confirmation.teamSize, 2);
      assert.equal(fin.confirmation.participants.length, 2);
    }
    const stored = await innovationChallengeDb.getRegistrationById(t.registrationId);
    assert.equal(stored?.feeAmountInr, 0);
    assert.equal(stored?.internalFeeTier, 'CUUP_VERIFIED_WAIVED');
    assert.equal(stored?.teamSize, 2);
    assert.equal(stored?.participants.length, 2);
  });

  it('Scenario 2: Three CUUP members -> ₹0 free eligibility', async () => {
    const t = await registerAndVerifyTeam('Trio CUUP', [
      't1@culkomail.in',
      't2@culkomail.in',
      't3@culkomail.in',
    ]);
    const fin = await finalizeRegistration({
      registrationId: t.registrationId,
      sessionToken: t.sessionToken,
      ipAddress: '127.0.0.1',
    });
    assert.equal(fin.state, 'CONFIRMED');
    const stored = await innovationChallengeDb.getRegistrationById(t.registrationId);
    assert.equal(stored?.feeAmountInr, 0);
    assert.equal(stored?.teamSize, 3);
  });

  it('Scenario 3: Two external members -> ₹200 per team (NOT per member)', async () => {
    const t = await registerAndVerifyTeam('Duo External', ['e1@ext.edu', 'e2@gmail.com']);
    const fin = await finalizeRegistration({
      registrationId: t.registrationId,
      sessionToken: t.sessionToken,
      ipAddress: '127.0.0.1',
      __forceGatewayModeForTest: 'SANDBOX',
      __createOrderOverride: async ({ amountPaise, currency }) => ({
        id: 'order_duo_ext',
        amount: amountPaise,
        currency,
      }),
    });
    assert.equal(fin.state, 'PAYMENT_REQUIRED');
    if (fin.state === 'PAYMENT_REQUIRED') {
      assert.equal(fin.payment.amountPaise, 20000);
    }
  });

  it('Scenario 4: Three external members -> ₹200 per team', async () => {
    const t = await registerAndVerifyTeam('Trio External', [
      'x1@ext.edu',
      'x2@ext.edu',
      'x3@gmail.com',
    ]);
    const fin = await finalizeRegistration({
      registrationId: t.registrationId,
      sessionToken: t.sessionToken,
      ipAddress: '127.0.0.1',
      __forceGatewayModeForTest: 'SANDBOX',
      __createOrderOverride: async ({ amountPaise, currency }) => ({
        id: 'order_trio_ext',
        amount: amountPaise,
        currency,
      }),
    });
    assert.equal(fin.state, 'PAYMENT_REQUIRED');
    if (fin.state === 'PAYMENT_REQUIRED') {
      assert.equal(fin.payment.amountPaise, 20000);
    }
  });

  it('Scenario 5: One CUUP + one external (2-member team) -> ₹200 per team', async () => {
    const t = await registerAndVerifyTeam('Mix 1+1', ['m1@culkomail.in', 'm2@gmail.com']);
    const fin = await finalizeRegistration({
      registrationId: t.registrationId,
      sessionToken: t.sessionToken,
      ipAddress: '127.0.0.1',
      __forceGatewayModeForTest: 'SANDBOX',
      __createOrderOverride: async ({ amountPaise, currency }) => ({
        id: 'order_mix11',
        amount: amountPaise,
        currency,
      }),
    });
    assert.equal(fin.state, 'PAYMENT_REQUIRED');
    const stored = await innovationChallengeDb.getRegistrationById(t.registrationId);
    assert.equal(stored?.feeAmountInr, 200);
    assert.equal(stored?.approvedDomainMatchCount, 1);
  });

  it('Scenario 6 & 7: Two CUUP + one external AND one CUUP + two external -> ₹200 per team', async () => {
    const t21 = await registerAndVerifyTeam('Mix 2+1', [
      'a@culkomail.in',
      'b@culkomail.in',
      'c@ext.com',
    ]);
    const r21 = await finalizeRegistration({
      registrationId: t21.registrationId,
      sessionToken: t21.sessionToken,
      ipAddress: '127.0.0.1',
      __forceGatewayModeForTest: 'SANDBOX',
      __createOrderOverride: async ({ amountPaise, currency }) => ({
        id: 'order_m21',
        amount: amountPaise,
        currency,
      }),
    });
    assert.equal(r21.state, 'PAYMENT_REQUIRED');
    assert.equal((await innovationChallengeDb.getRegistrationById(t21.registrationId))?.feeAmountInr, 200);

    const t12 = await registerAndVerifyTeam('Mix 1+2', [
      'p@culkomail.in',
      'q@ext.com',
      'r@ext.com',
    ]);
    const r12 = await finalizeRegistration({
      registrationId: t12.registrationId,
      sessionToken: t12.sessionToken,
      ipAddress: '127.0.0.1',
      __forceGatewayModeForTest: 'SANDBOX',
      __createOrderOverride: async ({ amountPaise, currency }) => ({
        id: 'order_m12',
        amount: amountPaise,
        currency,
      }),
    });
    assert.equal(r12.state, 'PAYMENT_REQUIRED');
    assert.equal((await innovationChallengeDb.getRegistrationById(t12.registrationId))?.feeAmountInr, 200);
  });

  it('Scenarios 8, 9, 10, 11: Rejects solo team, rejects slot 3 OTP on 2-member team, blocks duplicate email', async () => {
    // Rejects solo team
    await assert.rejects(
      () =>
        saveRegistrationDraft({
          teamName: 'Solo Invalid',
          teamSize: 1,
          themeId: 'ai-automation',
          participants: buildParticipants(['solo@culkomail.in']),
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'INVALID_TEAM_SIZE'
    );

    // 2-member team does NOT allow OTP to nonexistent slot 3
    const { registration, sessionToken } = await saveRegistrationDraft({
      teamName: 'Strict Two',
      teamSize: 2,
      themeId: 'education-innovation',
      participants: buildParticipants(['two1@culkomail.in', 'two2@culkomail.in']),
      ipAddress: '127.0.0.1',
    });

    await assert.rejects(
      () =>
        issueOtpForParticipant({
          registrationId: registration.id,
          sessionToken,
          slot: 3,
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'SLOT_NOT_FOUND'
    );

    // Duplicate email within same team rejected
    await assert.rejects(
      () =>
        saveRegistrationDraft({
          teamName: 'Dup Within',
          teamSize: 2,
          themeId: 'cybersecurity-safety',
          participants: buildParticipants(['same@culkomail.in', 'same@culkomail.in']),
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'DUPLICATE_EMAIL_IN_TEAM'
    );
  });

  it('Scenarios 12, 13, 14, 15: PPT upload validation, secure admin download, Round 1 shortlist & Round 2 qualification, auth guards', async () => {
    const t = await registerAndVerifyTeam('Finalists Duo', [
      'f1@culkomail.in',
      'f2@culkomail.in',
    ]);
    const fin = await finalizeRegistration({
      registrationId: t.registrationId,
      sessionToken: t.sessionToken,
      ipAddress: '127.0.0.1',
    });
    assert.equal(fin.state, 'CONFIRMED');
    const regCode = fin.state === 'CONFIRMED' ? fin.confirmation.registrationCode : '';

    // Rejects invalid file extension (.exe)
    await assert.rejects(
      () =>
        submitRound1Presentation({
          registrationId: t.registrationId,
          sessionToken: t.sessionToken,
          fileName: 'malware.exe',
          buffer: PDF_BUFFER,
          ...VALID_AWS_PAYLOAD,
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'INVALID_FILE_TYPE'
    );

    // Rejects spoofed magic bytes (.pdf containing plain text)
    await assert.rejects(
      () =>
        submitRound1Presentation({
          registrationId: t.registrationId,
          sessionToken: t.sessionToken,
          fileName: 'spoof.pdf',
          buffer: FAKE_BUFFER,
          ...VALID_AWS_PAYLOAD,
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'INVALID_FILE_SIGNATURE'
    );

    // Rejects oversized file when admin limits max MB to 1 MB
    await innovationChallengeDb.updateSettings({ pptMaxFileSizeMb: 1 }, 'test_admin');
    const oversized = Buffer.concat([PDF_BUFFER, Buffer.alloc(1024 * 1024 + 100)]);
    await assert.rejects(
      () =>
        submitRound1Presentation({
          registrationId: t.registrationId,
          sessionToken: t.sessionToken,
          fileName: 'huge.pdf',
          buffer: oversized,
          ...VALID_AWS_PAYLOAD,
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'FILE_TOO_LARGE'
    );

    // Rejects awsIntegrationAcknowledged: false on registration
    await assert.rejects(
      () =>
        saveRegistrationDraft({
          teamName: 'Unacked AWS Team',
          teamSize: 2,
          themeId: 'ai-automation',
          awsIntegrationAcknowledged: false,
          participants: buildParticipants(['ua1@culkomail.in', 'ua2@culkomail.in']),
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'AWS_ACKNOWLEDGEMENT_REQUIRED'
    );

    // Rejects missing AWS services
    await assert.rejects(
      () =>
        submitRound1Presentation({
          registrationId: '',
          registrationCode: regCode,
          leaderEmail: 'f1@culkomail.in',
          fileName: 'pitch-deck.pptx',
          buffer: PPTX_BUFFER,
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'AWS_SERVICES_REQUIRED'
    );

    // Rejects missing per-service purpose
    await assert.rejects(
      () =>
        submitRound1Presentation({
          registrationId: '',
          registrationCode: regCode,
          leaderEmail: 'f1@culkomail.in',
          fileName: 'pitch-deck.pptx',
          buffer: PPTX_BUFFER,
          awsServices: ['Amazon S3'],
          awsServicePurposes: [],
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'AWS_SERVICE_PURPOSE_REQUIRED'
    );

    // Rejects missing architecture diagram
    await assert.rejects(
      () =>
        submitRound1Presentation({
          registrationId: '',
          registrationCode: regCode,
          leaderEmail: 'f1@culkomail.in',
          fileName: 'pitch-deck.pptx',
          buffer: PPTX_BUFFER,
          ...VALID_AWS_PAYLOAD,
          awsArchitectureFile: null,
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'AWS_ARCHITECTURE_REQUIRED'
    );

    // Rejects missing sanitized evidence upload
    await assert.rejects(
      () =>
        submitRound1Presentation({
          registrationId: '',
          registrationCode: regCode,
          leaderEmail: 'f1@culkomail.in',
          fileName: 'pitch-deck.pptx',
          buffer: PPTX_BUFFER,
          ...VALID_AWS_PAYLOAD,
          awsEvidenceFile: null,
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'AWS_EVIDENCE_REQUIRED'
    );

    // Blocks accidental AWS access key leak in explanation text
    await assert.rejects(
      () =>
        submitRound1Presentation({
          registrationId: '',
          registrationCode: regCode,
          leaderEmail: 'f1@culkomail.in',
          fileName: 'pitch-deck.pptx',
          buffer: PPTX_BUFFER,
          ...VALID_AWS_PAYLOAD,
          awsIntegrationExplanation: 'Configured with key AKIAIOSFODNN7EXAMPLE in env to call S3.',
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'AWS_SECRET_DETECTED'
    );

    // Rejects javascript: URL in GitHub field
    await assert.rejects(
      () =>
        submitRound1Presentation({
          registrationId: '',
          registrationCode: regCode,
          leaderEmail: 'f1@culkomail.in',
          fileName: 'pitch-deck.pptx',
          buffer: PPTX_BUFFER,
          ...VALID_AWS_PAYLOAD,
          githubUrl: 'javascript:alert(1)',
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'INVALID_URL'
    );

    // Accepts valid PPTX upload via Registration ID + Leader Email lookup with full AWS integration proof
    const upload = await submitRound1Presentation({
      registrationId: '',
      registrationCode: regCode,
      leaderEmail: 'f1@culkomail.in',
      fileName: 'pitch-deck.pptx',
      buffer: PPTX_BUFFER,
      projectTitle: 'SmartTriage AI',
      githubUrl: 'https://github.com/example/smart-triage',
      demoUrl: 'https://smart-triage.example.com',
      ...VALID_AWS_PAYLOAD,
      notes: 'Architecture deck attached',
      ipAddress: '127.0.0.1',
    });
    assert.equal(upload.submission.fileName, 'pitch-deck.pptx');
    assert.equal(upload.submission.githubUrl, 'https://github.com/example/smart-triage');
    assert.equal(upload.submission.storageProvider, 'DB_INLINE');
    assert.deepEqual(upload.submission.awsServices, ['Amazon S3', 'AWS Lambda']);
    assert.equal(upload.submission.awsArchitectureFile?.fileName, 'aws-arch.png');
    assert.equal(upload.submission.awsEvidenceFile?.fileName, 'aws-console-sanitized.png');
    assert.equal(upload.registration.round1Status, 'SUBMITTED');

    // Unauthorized download blocked (401)
    const unauthDl = await adminDownloadGet(
      new Request(`http://localhost/api/admin/innovation-challenge-2027/submissions/${t.registrationId}/download`),
      { params: Promise.resolve({ registrationId: t.registrationId }) }
    );
    assert.equal(unauthDl.status, 401);

    // Authorized admin download succeeds with attachment + nosniff
    const adminToken = generateAdminToken('test_jury_admin');
    const authDl = await adminDownloadGet(
      new Request(`http://localhost/api/admin/innovation-challenge-2027/submissions/${t.registrationId}/download`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
      { params: Promise.resolve({ registrationId: t.registrationId }) }
    );
    assert.equal(authDl.status, 200);
    assert.equal(authDl.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.ok(String(authDl.headers.get('Content-Disposition')).includes('pitch-deck.pptx'));

    // Authorized admin download of architecture diagram & evidence succeeds with nosniff
    const archDl = await adminDownloadGet(
      new Request(`http://localhost/api/admin/innovation-challenge-2027/submissions/${t.registrationId}/download?asset=architecture`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
      { params: Promise.resolve({ registrationId: t.registrationId }) }
    );
    assert.equal(archDl.status, 200);
    assert.equal(archDl.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.ok(String(archDl.headers.get('Content-Disposition')).includes('aws-arch.png'));

    const evDl = await adminDownloadGet(
      new Request(`http://localhost/api/admin/innovation-challenge-2027/submissions/${t.registrationId}/download?asset=evidence`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
      { params: Promise.resolve({ registrationId: t.registrationId }) }
    );
    assert.equal(evDl.status, 200);
    assert.ok(String(evDl.headers.get('Content-Disposition')).includes('aws-console-sanitized.png'));

    // Admin shortlists team for Round 2 & records jury score + AWS verification + feedback
    const reviewRes = await adminPatch(
      new Request('http://localhost/api/admin/innovation-challenge-2027', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'review_round',
          registrationId: t.registrationId,
          round1Status: 'SHORTLISTED',
          round2Status: 'QUALIFIED',
          juryScore: 88.5,
          juryFeedback: 'Strong technical depth and clear real-world impact.',
          awsIntegrationVerified: true,
          awsReviewNotes: 'Genuine S3 + Lambda event-driven architecture confirmed.',
        }),
      })
    );
    assert.equal(reviewRes.status, 200);
    const reviewJson = await reviewRes.json();
    assert.equal(reviewJson.registration.awsIntegrationVerified, true);

    // Once shortlisted/evaluated, team cannot overwrite locked deck
    await assert.rejects(
      () =>
        submitRound1Presentation({
          registrationId: t.registrationId,
          sessionToken: t.sessionToken,
          fileName: 'updated.pdf',
          buffer: PDF_BUFFER,
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'SUBMISSION_LOCKED'
    );

    // Admin filter by teamSize=2 and analytics counts
    const listRes = await adminGet(
      new Request('http://localhost/api/admin/innovation-challenge-2027?teamSize=2&round2=QUALIFIED', {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.registrations.length, 1);
    assert.equal(listJson.registrations[0].juryScore, 88.5);
    assert.equal(listJson.registrations[0].round2Status, 'QUALIFIED');

    const analytics = await computeAdminAnalytics();
    assert.equal(analytics.twoMemberCount, 1);
    assert.equal(analytics.pptSubmittedCount, 1);
    assert.equal(analytics.shortlistedCount, 1);
    assert.equal(analytics.round2QualifiedCount, 1);

    // Direct helper check for Round 2 finalization update + weighted rubric + winners publication
    const updated = await reviewRound1AndRound2({
      registrationId: t.registrationId,
      round2Status: 'FINALIST',
      round2RubricScores: {
        innovation: 90,
        technical: 80,
        impact: 85,
        presentation: 90,
        documentation: 80,
      },
      assignedJudge: 'Prof. Reviewer',
      actor: 'test_jury_admin',
      ipAddress: '127.0.0.1',
    });
    assert.equal(updated.round2Status, 'FINALIST');
    assert.equal(updated.round2Score, 85.5);
    assert.equal(updated.assignedJudge, 'Prof. Reviewer');

    const pub = await publishWinnersAndResults({
      winners: [{ registrationId: t.registrationId, rank: 1, label: '1st Place' }],
      resultsPublished: true,
      actor: 'test_jury_admin',
      ipAddress: '127.0.0.1',
    });
    assert.equal(pub.resultsPublished, true);
    assert.equal(pub.winners.length, 1);
    assert.equal(pub.winners[0].finalScore, 85.5);
  });
});
