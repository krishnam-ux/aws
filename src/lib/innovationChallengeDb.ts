import { sql, readJsonFile, writeJsonFile, withCollectionLock } from '@/lib/db';
import type {
  AwsAssetMeta,
  AwsServiceEntry,
  CouponRecord,
  EmailOtpRecord,
  InnovationChallengeSettings,
  InnovationParticipant,
  InnovationRegistration,
  JudgingRubricScores,
  PaymentTransactionRecord,
  RegistrationAuditLog,
  RegistrationStatus,
  PaymentStatus,
  Round1SubmissionMeta,
  Round1SubmissionRecord,
  Round1SubmissionStatus,
  Round2Status,
  TeamSize,
} from '@/types/innovationChallenge';
import { IC27_DEFAULT_SCHEDULE_PHASES, IC27_EVENT_META } from '@/lib/innovationChallengeConfig';
import { DEFAULT_COUPON_CODE, DEFAULT_COUPON_DISCOUNT_INR } from '@/lib/innovationChallengePricing';

const FILES = {
  registrations: 'ic27_registrations.json',
  otps: 'ic27_email_otps.json',
  payments: 'ic27_payment_transactions.json',
  submissions: 'ic27_round1_submissions.json',
  coupons: 'ic27_coupons.json',
  audit: 'ic27_audit_logs.json',
  counters: 'ic27_counters.json',
  settings: 'ic27_settings.json',
};

const ACTIVE_TEAM_STATUSES = new Set<RegistrationStatus>([
  'PAYMENT_PENDING',
  'CONFIRMED',
  'WAITLISTED',
]);

// =============================================================================
// Isolated In-Memory Store (for staging/unit tests — never touches prod DB)
// =============================================================================
interface MemoryStore {
  registrations: InnovationRegistration[];
  otps: EmailOtpRecord[];
  payments: PaymentTransactionRecord[];
  submissions: Round1SubmissionRecord[];
  coupons: CouponRecord[];
  auditLogs: RegistrationAuditLog[];
  counter: number;
  settings: InnovationChallengeSettings;
}

let memoryModeEnabled = process.env.IC27_STORAGE_MODE === 'memory';
let memoryStore: MemoryStore = createEmptyMemoryStore();

function defaultCoupons(): CouponRecord[] {
  return [
    {
      code: DEFAULT_COUPON_CODE,
      discountInr: DEFAULT_COUPON_DISCOUNT_INR,
      active: true,
      usageLimit: null,
      usedCount: 0,
      description: 'Flat ₹50 discount per team (final payable ₹150).',
      updatedAt: new Date().toISOString(),
      updatedBy: 'SYSTEM',
    },
  ];
}

function defaultSettings(): InnovationChallengeSettings {
  return {
    registrationOpen: true,
    pptSubmissionsOpen: true,
    pptMaxFileSizeMb: IC27_EVENT_META.defaultPptMaxFileSizeMb,
    round2DateLabel: 'To be announced',
    round2DurationLabel: 'To be announced',
    round2MeetUrl: '',
    round2DetailsLabel: 'Shortlisted teams present their solution to the evaluation panel via Google Meet.',
    resultsPublished: false,
    winners: [],
    participationCertificatesEnabled: true,
    rewardsSummary: IC27_EVENT_META.prizeHeadline,
    updatedAt: new Date().toISOString(),
    updatedBy: 'SYSTEM',
    schedulePhases: IC27_DEFAULT_SCHEDULE_PHASES,
  };
}

function createEmptyMemoryStore(): MemoryStore {
  return {
    registrations: [],
    otps: [],
    payments: [],
    submissions: [],
    coupons: defaultCoupons(),
    auditLogs: [],
    counter: 0,
    settings: defaultSettings(),
  };
}

export function setInnovationChallengeMemoryMode(enabled: boolean): void {
  memoryModeEnabled = enabled;
  if (enabled) {
    memoryStore = createEmptyMemoryStore();
  }
}

export function resetInnovationChallengeMemoryStore(): void {
  memoryStore = createEmptyMemoryStore();
}

function shouldUsePostgres(): boolean {
  if (memoryModeEnabled) return false;
  if (process.env.IC27_STORAGE_MODE === 'json') return false;
  return Boolean(sql);
}

let schemaEnsured = false;

export async function ensureIc27Schema(): Promise<void> {
  if (!shouldUsePostgres() || schemaEnsured) return;
  await sql`
    CREATE TABLE IF NOT EXISTS ic27_settings (
      id VARCHAR(64) PRIMARY KEY,
      registration_open BOOLEAN NOT NULL DEFAULT true,
      ppt_submissions_open BOOLEAN NOT NULL DEFAULT true,
      ppt_max_file_size_mb SMALLINT NOT NULL DEFAULT 15,
      round2_date_label VARCHAR(160) NOT NULL DEFAULT 'To be announced',
      round2_duration_label VARCHAR(160) NOT NULL DEFAULT 'To be announced',
      round2_details_label TEXT NOT NULL DEFAULT 'Selected teams present their proposed solution to the evaluation panel.',
      schedule_phases JSONB NOT NULL DEFAULT '[]'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by VARCHAR(255) NOT NULL DEFAULT 'SYSTEM'
    )
  `;
  await sql`ALTER TABLE ic27_settings ADD COLUMN IF NOT EXISTS ppt_submissions_open BOOLEAN NOT NULL DEFAULT true`;
  await sql`ALTER TABLE ic27_settings ADD COLUMN IF NOT EXISTS ppt_max_file_size_mb SMALLINT NOT NULL DEFAULT 15`;
  await sql`ALTER TABLE ic27_settings ADD COLUMN IF NOT EXISTS round2_date_label VARCHAR(160) NOT NULL DEFAULT 'To be announced'`;
  await sql`ALTER TABLE ic27_settings ADD COLUMN IF NOT EXISTS round2_duration_label VARCHAR(160) NOT NULL DEFAULT 'To be announced'`;
  await sql`ALTER TABLE ic27_settings ADD COLUMN IF NOT EXISTS round2_details_label TEXT NOT NULL DEFAULT 'Selected teams present their proposed solution to the evaluation panel.'`;
  await sql`ALTER TABLE ic27_settings ADD COLUMN IF NOT EXISTS round2_meet_url TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_settings ADD COLUMN IF NOT EXISTS results_published BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE ic27_settings ADD COLUMN IF NOT EXISTS winners JSONB NOT NULL DEFAULT '[]'::jsonb`;
  await sql`ALTER TABLE ic27_settings ADD COLUMN IF NOT EXISTS participation_certificates_enabled BOOLEAN NOT NULL DEFAULT true`;
  await sql`ALTER TABLE ic27_settings ADD COLUMN IF NOT EXISTS rewards_summary TEXT NOT NULL DEFAULT 'REWARDS WORTH APPROXIMATELY ₹28,000'`;
  await sql`
    CREATE TABLE IF NOT EXISTS ic27_coupons (
      code VARCHAR(64) PRIMARY KEY,
      discount_inr INTEGER NOT NULL CHECK (discount_inr >= 0),
      active BOOLEAN NOT NULL DEFAULT true,
      usage_limit INTEGER,
      used_count INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by VARCHAR(255) NOT NULL DEFAULT 'SYSTEM'
    )
  `;
  await sql`
    INSERT INTO ic27_coupons (code, discount_inr, active, usage_limit, used_count, description, updated_by)
    VALUES ('BUILD50', 50, true, NULL, 0, 'Flat ₹50 discount per team (final payable ₹150).', 'SYSTEM')
    ON CONFLICT (code) DO NOTHING
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS ic27_counters (
      name VARCHAR(64) PRIMARY KEY,
      last_value INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `;
  await sql`
    INSERT INTO ic27_counters (name, last_value)
    VALUES ('registration_code', 0)
    ON CONFLICT (name) DO NOTHING
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS ic27_registrations (
      id VARCHAR(255) PRIMARY KEY,
      registration_code VARCHAR(32) UNIQUE,
      session_token_hash VARCHAR(128) NOT NULL,
      team_name VARCHAR(160) NOT NULL,
      team_name_normalized VARCHAR(160) NOT NULL,
      theme_id VARCHAR(64) NOT NULL,
      project_title VARCHAR(200) NOT NULL DEFAULT '',
      project_description TEXT NOT NULL DEFAULT '',
      status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
      internal_fee_tier VARCHAR(48) NOT NULL DEFAULT 'UNCOMPUTED',
      fee_amount_inr INTEGER NOT NULL DEFAULT 0,
      fee_amount_paise INTEGER NOT NULL DEFAULT 0,
      currency VARCHAR(8) NOT NULL DEFAULT 'INR',
      approved_domain_match_count SMALLINT NOT NULL DEFAULT 0,
      payment_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
      payment_gateway VARCHAR(32),
      latest_gateway_order_id VARCHAR(128),
      latest_gateway_payment_id VARCHAR(128),
      confirmation_email_status VARCHAR(24) NOT NULL DEFAULT 'NOT_SENT',
      confirmation_email_sent_at TIMESTAMPTZ,
      receipt_email_status VARCHAR(24) NOT NULL DEFAULT 'NOT_SENT',
      receipt_email_sent_at TIMESTAMPTZ,
      admin_notes TEXT NOT NULL DEFAULT '',
      duplicate_flag BOOLEAN NOT NULL DEFAULT false,
      duplicate_flag_reason TEXT NOT NULL DEFAULT '',
      ip_address VARCHAR(64) NOT NULL DEFAULT '',
      submitted_at TIMESTAMPTZ,
      confirmed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_reg_code ON ic27_registrations(registration_code)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_reg_status ON ic27_registrations(status)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_reg_theme ON ic27_registrations(theme_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_reg_team_norm ON ic27_registrations(team_name_normalized)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_reg_created ON ic27_registrations(created_at DESC)`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS team_size SMALLINT NOT NULL DEFAULT 3`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS round1_status VARCHAR(32) NOT NULL DEFAULT 'NOT_SUBMITTED'`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS round2_status VARCHAR(32) NOT NULL DEFAULT 'NOT_QUALIFIED'`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS jury_score NUMERIC(6, 2)`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS jury_feedback TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS ppt_submitted_at TIMESTAMPTZ`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS ppt_file_name VARCHAR(255)`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS round2_qualified_at TIMESTAMPTZ`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS original_amount_inr INTEGER NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(64)`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS discount_amount_inr INTEGER NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS rubric_scores JSONB`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS round2_rubric_scores JSONB`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS round2_score NUMERIC(6, 2)`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS round2_feedback TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS assigned_judge VARCHAR(255)`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS winner_rank SMALLINT`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS winner_label VARCHAR(160)`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS certificate_eligible BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS github_url TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS demo_url TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS aws_integration_acknowledged BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS aws_services JSONB NOT NULL DEFAULT '[]'::jsonb`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS aws_integration_verified BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE ic27_registrations ADD COLUMN IF NOT EXISTS aws_review_notes TEXT NOT NULL DEFAULT ''`;
  await sql`
    CREATE TABLE IF NOT EXISTS ic27_round1_submissions (
      id VARCHAR(255) PRIMARY KEY,
      registration_id VARCHAR(255) NOT NULL UNIQUE REFERENCES ic27_registrations(id) ON DELETE CASCADE,
      registration_code VARCHAR(32) NOT NULL,
      file_name VARCHAR(255) NOT NULL,
      mime_type VARCHAR(160) NOT NULL,
      size_bytes INTEGER NOT NULL CHECK (size_bytes > 0),
      storage_data_base64 TEXT NOT NULL,
      uploaded_by_email VARCHAR(255) NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      status VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED',
      jury_score NUMERIC(6, 2),
      jury_feedback TEXT NOT NULL DEFAULT '',
      reviewed_by VARCHAR(255),
      reviewed_at TIMESTAMPTZ,
      submitted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS project_title VARCHAR(200) NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS project_description TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS github_url TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS demo_url TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS storage_provider VARCHAR(32) NOT NULL DEFAULT 'DB_INLINE'`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS s3_bucket VARCHAR(255)`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS s3_key TEXT`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS rubric_scores JSONB`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS round2_rubric_scores JSONB`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS round2_score NUMERIC(6, 2)`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS round2_feedback TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS assigned_judge VARCHAR(255)`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS aws_services JSONB NOT NULL DEFAULT '[]'::jsonb`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS aws_service_purposes JSONB NOT NULL DEFAULT '[]'::jsonb`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS aws_integration_explanation TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS aws_documentation TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS aws_documentation_url TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS aws_architecture_file JSONB`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS aws_architecture_data_base64 TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS aws_evidence_file JSONB`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS aws_evidence_data_base64 TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS aws_integration_verified BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE ic27_round1_submissions ADD COLUMN IF NOT EXISTS aws_review_notes TEXT NOT NULL DEFAULT ''`;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_r1_status ON ic27_round1_submissions(status)`;
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_ic27_active_team_name
    ON ic27_registrations(team_name_normalized)
    WHERE status IN ('PAYMENT_PENDING', 'CONFIRMED', 'WAITLISTED')
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS ic27_participants (
      id VARCHAR(255) PRIMARY KEY,
      registration_id VARCHAR(255) NOT NULL REFERENCES ic27_registrations(id) ON DELETE CASCADE,
      slot SMALLINT NOT NULL CHECK (slot IN (1, 2, 3)),
      role VARCHAR(16) NOT NULL CHECK (role IN ('LEADER', 'MEMBER')),
      full_name VARCHAR(160) NOT NULL,
      email VARCHAR(255) NOT NULL,
      email_domain VARCHAR(255) NOT NULL,
      college VARCHAR(255) NOT NULL,
      course VARCHAR(160) NOT NULL,
      academic_year VARCHAR(64) NOT NULL,
      mobile VARCHAR(32) NOT NULL DEFAULT '',
      email_verified BOOLEAN NOT NULL DEFAULT false,
      email_verified_at TIMESTAMPTZ,
      otp_last_sent_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (registration_id, slot),
      UNIQUE (registration_id, email)
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_part_email ON ic27_participants(email)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_part_college ON ic27_participants(college)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_part_reg ON ic27_participants(registration_id)`;
  await sql`
    CREATE TABLE IF NOT EXISTS ic27_email_otps (
      id VARCHAR(255) PRIMARY KEY,
      registration_id VARCHAR(255) NOT NULL REFERENCES ic27_registrations(id) ON DELETE CASCADE,
      participant_slot SMALLINT NOT NULL CHECK (participant_slot IN (1, 2, 3)),
      email VARCHAR(255) NOT NULL,
      otp_hash VARCHAR(128) NOT NULL,
      otp_salt VARCHAR(64) NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      resend_available_at TIMESTAMPTZ NOT NULL,
      attempts SMALLINT NOT NULL DEFAULT 0,
      max_attempts SMALLINT NOT NULL DEFAULT 5,
      consumed_at TIMESTAMPTZ,
      invalidated_at TIMESTAMPTZ,
      delivery_status VARCHAR(24) NOT NULL DEFAULT 'NOT_SENT',
      provider_message_id VARCHAR(255),
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_otp_lookup ON ic27_email_otps(registration_id, participant_slot, email, created_at DESC)`;
  await sql`
    CREATE TABLE IF NOT EXISTS ic27_payment_transactions (
      id VARCHAR(255) PRIMARY KEY,
      registration_id VARCHAR(255) NOT NULL REFERENCES ic27_registrations(id) ON DELETE CASCADE,
      idempotency_key VARCHAR(128) NOT NULL UNIQUE,
      gateway VARCHAR(32) NOT NULL DEFAULT 'RAZORPAY',
      gateway_order_id VARCHAR(128) NOT NULL UNIQUE,
      gateway_payment_id VARCHAR(128) UNIQUE,
      gateway_signature VARCHAR(255),
      amount_paise INTEGER NOT NULL,
      currency VARCHAR(8) NOT NULL DEFAULT 'INR',
      status VARCHAR(32) NOT NULL DEFAULT 'ORDER_CREATED',
      failure_code VARCHAR(128),
      failure_description TEXT,
      webhook_event_id VARCHAR(128),
      webhook_verified_at TIMESTAMPTZ,
      raw_payload_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_pay_reg ON ic27_payment_transactions(registration_id)`;
  await sql`
    CREATE TABLE IF NOT EXISTS ic27_audit_logs (
      id VARCHAR(255) PRIMARY KEY,
      registration_id VARCHAR(255),
      action VARCHAR(120) NOT NULL,
      actor VARCHAR(255) NOT NULL,
      actor_type VARCHAR(24) NOT NULL DEFAULT 'SYSTEM',
      details TEXT NOT NULL DEFAULT '',
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      ip_address VARCHAR(64) NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_audit_reg ON ic27_audit_logs(registration_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_ic27_audit_created ON ic27_audit_logs(created_at DESC)`;
  schemaEnsured = true;
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

function toIsoNullable(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

function clone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

function mapParticipantRow(row: Record<string, unknown>): InnovationParticipant {
  return {
    id: String(row.id),
    registrationId: String(row.registration_id),
    slot: Number(row.slot) as 1 | 2 | 3,
    role: row.role as 'LEADER' | 'MEMBER',
    fullName: String(row.full_name),
    email: String(row.email),
    emailDomain: String(row.email_domain),
    college: String(row.college),
    course: String(row.course),
    academicYear: String(row.academic_year),
    mobile: String(row.mobile || ''),
    emailVerified: Boolean(row.email_verified),
    emailVerifiedAt: toIsoNullable(row.email_verified_at),
    otpLastSentAt: toIsoNullable(row.otp_last_sent_at),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function parseRubricScores(val: unknown): JudgingRubricScores | null {
  if (!val || typeof val !== 'object') return null;
  const r = val as Record<string, unknown>;
  const nums = [r.innovation, r.technical, r.impact, r.presentation, r.documentation].map(Number);
  if (nums.some((n) => !Number.isFinite(n))) return null;
  return {
    innovation: nums[0],
    technical: nums[1],
    impact: nums[2],
    presentation: nums[3],
    documentation: nums[4],
  };
}

function mapCouponRow(row: Record<string, unknown>): CouponRecord {
  return {
    code: String(row.code).toUpperCase(),
    discountInr: Number(row.discount_inr || 0),
    active: Boolean(row.active),
    usageLimit: row.usage_limit === null || row.usage_limit === undefined ? null : Number(row.usage_limit),
    usedCount: Number(row.used_count || 0),
    description: String(row.description || ''),
    updatedAt: toIso(row.updated_at),
    updatedBy: String(row.updated_by || 'SYSTEM'),
  };
}

function normalizeLegacyRegistration(reg: InnovationRegistration): InnovationRegistration {
  const inferredSize = reg.participants.length === 2 ? 2 : 3;
  return {
    ...reg,
    teamSize: (reg.teamSize === 2 || reg.teamSize === 3 ? reg.teamSize : inferredSize) as TeamSize,
    originalAmountInr: typeof reg.originalAmountInr === 'number' ? reg.originalAmountInr : reg.feeAmountInr || 0,
    couponCode: reg.couponCode || null,
    discountAmountInr: typeof reg.discountAmountInr === 'number' ? reg.discountAmountInr : 0,
    round1Status: reg.round1Status || 'NOT_SUBMITTED',
    round2Status: reg.round2Status || 'NOT_QUALIFIED',
    rubricScores: reg.rubricScores || null,
    juryScore: typeof reg.juryScore === 'number' ? reg.juryScore : null,
    juryFeedback: reg.juryFeedback || '',
    round2RubricScores: reg.round2RubricScores || null,
    round2Score: typeof reg.round2Score === 'number' ? reg.round2Score : null,
    round2Feedback: reg.round2Feedback || '',
    assignedJudge: reg.assignedJudge || null,
    winnerRank: typeof reg.winnerRank === 'number' ? reg.winnerRank : null,
    winnerLabel: reg.winnerLabel || null,
    certificateEligible: Boolean(reg.certificateEligible),
    pptSubmittedAt: reg.pptSubmittedAt || null,
    pptFileName: reg.pptFileName || null,
    githubUrl: reg.githubUrl || '',
    demoUrl: reg.demoUrl || '',
    awsIntegrationAcknowledged: Boolean(reg.awsIntegrationAcknowledged),
    awsServices: Array.isArray(reg.awsServices) ? reg.awsServices : [],
    awsIntegrationVerified: Boolean(reg.awsIntegrationVerified),
    awsReviewNotes: reg.awsReviewNotes || '',
    round2QualifiedAt: reg.round2QualifiedAt || null,
  };
}

function mapRegistrationRow(
  row: Record<string, unknown>,
  participants: InnovationParticipant[]
): InnovationRegistration {
  const rawSize = Number(row.team_size);
  const teamSize: TeamSize = rawSize === 2 ? 2 : rawSize === 3 ? 3 : participants.length === 2 ? 2 : 3;
  const feeAmountInr = Number(row.fee_amount_inr || 0);
  return {
    id: String(row.id),
    registrationCode: row.registration_code ? String(row.registration_code) : null,
    sessionTokenHash: String(row.session_token_hash),
    teamName: String(row.team_name),
    teamNameNormalized: String(row.team_name_normalized),
    teamSize,
    themeId: row.theme_id as InnovationRegistration['themeId'],
    projectTitle: String(row.project_title || ''),
    projectDescription: String(row.project_description || ''),
    status: row.status as RegistrationStatus,
    internalFeeTier: row.internal_fee_tier as InnovationRegistration['internalFeeTier'],
    originalAmountInr:
      row.original_amount_inr !== null && row.original_amount_inr !== undefined
        ? Number(row.original_amount_inr)
        : feeAmountInr,
    couponCode: row.coupon_code ? String(row.coupon_code).toUpperCase() : null,
    discountAmountInr: Number(row.discount_amount_inr || 0),
    feeAmountInr,
    feeAmountPaise: Number(row.fee_amount_paise || 0),
    currency: 'INR',
    approvedDomainMatchCount: Number(row.approved_domain_match_count || 0),
    paymentStatus: row.payment_status as PaymentStatus,
    paymentGateway: row.payment_gateway ? String(row.payment_gateway) : null,
    latestGatewayOrderId: row.latest_gateway_order_id ? String(row.latest_gateway_order_id) : null,
    latestGatewayPaymentId: row.latest_gateway_payment_id ? String(row.latest_gateway_payment_id) : null,
    confirmationEmailStatus: (row.confirmation_email_status || 'NOT_SENT') as InnovationRegistration['confirmationEmailStatus'],
    confirmationEmailSentAt: toIsoNullable(row.confirmation_email_sent_at),
    receiptEmailStatus: (row.receipt_email_status || 'NOT_SENT') as InnovationRegistration['receiptEmailStatus'],
    receiptEmailSentAt: toIsoNullable(row.receipt_email_sent_at),
    adminNotes: String(row.admin_notes || ''),
    duplicateFlag: Boolean(row.duplicate_flag),
    duplicateFlagReason: String(row.duplicate_flag_reason || ''),
    ipAddress: String(row.ip_address || ''),
    round1Status: (row.round1_status || 'NOT_SUBMITTED') as Round1SubmissionStatus,
    round2Status: (row.round2_status || 'NOT_QUALIFIED') as Round2Status,
    rubricScores: parseRubricScores(row.rubric_scores),
    juryScore: row.jury_score !== null && row.jury_score !== undefined ? Number(row.jury_score) : null,
    juryFeedback: String(row.jury_feedback || ''),
    round2RubricScores: parseRubricScores(row.round2_rubric_scores),
    round2Score: row.round2_score !== null && row.round2_score !== undefined ? Number(row.round2_score) : null,
    round2Feedback: String(row.round2_feedback || ''),
    assignedJudge: row.assigned_judge ? String(row.assigned_judge) : null,
    winnerRank: row.winner_rank !== null && row.winner_rank !== undefined ? Number(row.winner_rank) : null,
    winnerLabel: row.winner_label ? String(row.winner_label) : null,
    certificateEligible: Boolean(row.certificate_eligible),
    pptSubmittedAt: toIsoNullable(row.ppt_submitted_at),
    pptFileName: row.ppt_file_name ? String(row.ppt_file_name) : null,
    githubUrl: String(row.github_url || ''),
    demoUrl: String(row.demo_url || ''),
    awsIntegrationAcknowledged: Boolean(row.aws_integration_acknowledged),
    awsServices: Array.isArray(row.aws_services) ? (row.aws_services as string[]) : [],
    awsIntegrationVerified: Boolean(row.aws_integration_verified),
    awsReviewNotes: String(row.aws_review_notes || ''),
    round2QualifiedAt: toIsoNullable(row.round2_qualified_at),
    submittedAt: toIsoNullable(row.submitted_at),
    confirmedAt: toIsoNullable(row.confirmed_at),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    participants: participants.sort((a, b) => a.slot - b.slot),
  };
}

function parseAwsAssetMeta(val: unknown): AwsAssetMeta | null {
  if (!val || typeof val !== 'object') return null;
  const r = val as Record<string, unknown>;
  if (!r.fileName) return null;
  return {
    fileName: String(r.fileName),
    mimeType: String(r.mimeType || 'application/octet-stream'),
    sizeBytes: Number(r.sizeBytes || 0),
    storageProvider: r.storageProvider === 'S3' ? 'S3' : 'DB_INLINE',
    s3Bucket: r.s3Bucket ? String(r.s3Bucket) : null,
    s3Key: r.s3Key ? String(r.s3Key) : null,
  };
}

function mapSubmissionRow(row: Record<string, unknown>, includeData: boolean): Round1SubmissionRecord {
  return {
    id: String(row.id),
    registrationId: String(row.registration_id),
    registrationCode: String(row.registration_code),
    projectTitle: String(row.project_title || ''),
    projectDescription: String(row.project_description || ''),
    githubUrl: String(row.github_url || ''),
    demoUrl: String(row.demo_url || ''),
    awsServices: Array.isArray(row.aws_services) ? (row.aws_services as string[]) : [],
    awsServicePurposes: Array.isArray(row.aws_service_purposes) ? (row.aws_service_purposes as AwsServiceEntry[]) : [],
    awsIntegrationExplanation: String(row.aws_integration_explanation || ''),
    awsDocumentation: String(row.aws_documentation || ''),
    awsDocumentationUrl: String(row.aws_documentation_url || ''),
    awsArchitectureFile: parseAwsAssetMeta(row.aws_architecture_file),
    awsArchitectureDataBase64: includeData ? String(row.aws_architecture_data_base64 || '') : '',
    awsEvidenceFile: parseAwsAssetMeta(row.aws_evidence_file),
    awsEvidenceDataBase64: includeData ? String(row.aws_evidence_data_base64 || '') : '',
    awsIntegrationVerified: Boolean(row.aws_integration_verified),
    awsReviewNotes: String(row.aws_review_notes || ''),
    fileName: String(row.file_name),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes || 0),
    storageProvider: row.storage_provider === 'S3' ? 'S3' : 'DB_INLINE',
    s3Bucket: row.s3_bucket ? String(row.s3_bucket) : null,
    s3Key: row.s3_key ? String(row.s3_key) : null,
    storageDataBase64: includeData ? String(row.storage_data_base64 || '') : '',
    uploadedByEmail: String(row.uploaded_by_email || ''),
    notes: String(row.notes || ''),
    status: (row.status || 'SUBMITTED') as Round1SubmissionStatus,
    rubricScores: parseRubricScores(row.rubric_scores),
    juryScore: row.jury_score !== null && row.jury_score !== undefined ? Number(row.jury_score) : null,
    juryFeedback: String(row.jury_feedback || ''),
    round2RubricScores: parseRubricScores(row.round2_rubric_scores),
    round2Score: row.round2_score !== null && row.round2_score !== undefined ? Number(row.round2_score) : null,
    round2Feedback: String(row.round2_feedback || ''),
    assignedJudge: row.assigned_judge ? String(row.assigned_judge) : null,
    reviewedBy: row.reviewed_by ? String(row.reviewed_by) : null,
    reviewedAt: toIsoNullable(row.reviewed_at),
    submittedAt: toIso(row.submitted_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapOtpRow(row: Record<string, unknown>): EmailOtpRecord {
  return {
    id: String(row.id),
    registrationId: String(row.registration_id),
    participantSlot: Number(row.participant_slot) as 1 | 2 | 3,
    email: String(row.email),
    otpHash: String(row.otp_hash),
    otpSalt: String(row.otp_salt),
    expiresAt: toIso(row.expires_at),
    resendAvailableAt: toIso(row.resend_available_at),
    attempts: Number(row.attempts || 0),
    maxAttempts: Number(row.max_attempts || 5),
    consumedAt: toIsoNullable(row.consumed_at),
    invalidatedAt: toIsoNullable(row.invalidated_at),
    deliveryStatus: (row.delivery_status || 'NOT_SENT') as EmailOtpRecord['deliveryStatus'],
    providerMessageId: row.provider_message_id ? String(row.provider_message_id) : null,
    createdAt: toIso(row.created_at),
  };
}

function mapPaymentRow(row: Record<string, unknown>): PaymentTransactionRecord {
  return {
    id: String(row.id),
    registrationId: String(row.registration_id),
    idempotencyKey: String(row.idempotency_key),
    gateway: 'RAZORPAY',
    gatewayOrderId: String(row.gateway_order_id),
    gatewayPaymentId: row.gateway_payment_id ? String(row.gateway_payment_id) : null,
    gatewaySignature: row.gateway_signature ? String(row.gateway_signature) : null,
    amountPaise: Number(row.amount_paise || 0),
    currency: 'INR',
    status: row.status as PaymentStatus,
    failureCode: row.failure_code ? String(row.failure_code) : null,
    failureDescription: row.failure_description ? String(row.failure_description) : null,
    webhookEventId: row.webhook_event_id ? String(row.webhook_event_id) : null,
    webhookVerifiedAt: toIsoNullable(row.webhook_verified_at),
    rawPayloadMeta:
      row.raw_payload_meta && typeof row.raw_payload_meta === 'object'
        ? (row.raw_payload_meta as Record<string, unknown>)
        : {},
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapAuditRow(row: Record<string, unknown>): RegistrationAuditLog {
  return {
    id: String(row.id),
    registrationId: row.registration_id ? String(row.registration_id) : null,
    action: String(row.action),
    actor: String(row.actor),
    actorType: row.actor_type as RegistrationAuditLog['actorType'],
    details: String(row.details || ''),
    metadata:
      row.metadata && typeof row.metadata === 'object'
        ? (row.metadata as Record<string, unknown>)
        : {},
    ipAddress: String(row.ip_address || ''),
    createdAt: toIso(row.created_at),
  };
}

export function formatRegistrationCode(sequence: number): string {
  return `BFT27-${String(sequence).padStart(5, '0')}`;
}

export const innovationChallengeDb = {
  async listCoupons(): Promise<CouponRecord[]> {
    if (memoryModeEnabled) {
      return clone(memoryStore.coupons);
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`SELECT * FROM ic27_coupons ORDER BY code ASC`;
      return rows.map(mapCouponRow);
    }
    const list = await readJsonFile<CouponRecord[]>(FILES.coupons, []);
    if (list.length === 0) {
      return defaultCoupons();
    }
    return list;
  },

  async getCouponByCode(code: string): Promise<CouponRecord | null> {
    const clean = code.trim().toUpperCase();
    if (!clean) return null;
    const all = await this.listCoupons();
    return all.find((c) => c.code.toUpperCase() === clean) || null;
  },

  async upsertCoupon(coupon: CouponRecord): Promise<CouponRecord> {
    const clean: CouponRecord = {
      ...coupon,
      code: coupon.code.trim().toUpperCase(),
      discountInr: Math.max(0, Math.round(coupon.discountInr)),
      usageLimit:
        coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usageLimit > 0
          ? Math.round(coupon.usageLimit)
          : null,
      usedCount: Math.max(0, Math.round(coupon.usedCount || 0)),
      updatedAt: new Date().toISOString(),
    };
    if (memoryModeEnabled) {
      const idx = memoryStore.coupons.findIndex((c) => c.code.toUpperCase() === clean.code);
      if (idx >= 0) memoryStore.coupons[idx] = clone(clean);
      else memoryStore.coupons.push(clone(clean));
      return clone(clean);
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      await sql`
        INSERT INTO ic27_coupons (
          code, discount_inr, active, usage_limit, used_count, description, updated_at, updated_by
        ) VALUES (
          ${clean.code}, ${clean.discountInr}, ${clean.active}, ${clean.usageLimit},
          ${clean.usedCount}, ${clean.description}, ${clean.updatedAt}, ${clean.updatedBy}
        )
        ON CONFLICT (code) DO UPDATE SET
          discount_inr = EXCLUDED.discount_inr,
          active = EXCLUDED.active,
          usage_limit = EXCLUDED.usage_limit,
          used_count = EXCLUDED.used_count,
          description = EXCLUDED.description,
          updated_at = EXCLUDED.updated_at,
          updated_by = EXCLUDED.updated_by
      `;
      return clean;
    }
    return withCollectionLock(FILES.coupons, async () => {
      const list = await readJsonFile<CouponRecord[]>(FILES.coupons, defaultCoupons());
      const idx = list.findIndex((c) => c.code.toUpperCase() === clean.code);
      if (idx >= 0) list[idx] = clean;
      else list.push(clean);
      await writeJsonFile(FILES.coupons, list);
      return clean;
    });
  },

  async incrementCouponUsage(code: string): Promise<void> {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    if (memoryModeEnabled) {
      const found = memoryStore.coupons.find((c) => c.code.toUpperCase() === clean);
      if (found) {
        found.usedCount += 1;
        found.updatedAt = new Date().toISOString();
      }
      return;
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      await sql`
        UPDATE ic27_coupons
        SET used_count = used_count + 1, updated_at = CURRENT_TIMESTAMP
        WHERE code = ${clean}
      `;
      return;
    }
    await withCollectionLock(FILES.coupons, async () => {
      const list = await readJsonFile<CouponRecord[]>(FILES.coupons, defaultCoupons());
      const found = list.find((c) => c.code.toUpperCase() === clean);
      if (found) {
        found.usedCount += 1;
        found.updatedAt = new Date().toISOString();
        await writeJsonFile(FILES.coupons, list);
      }
    });
  },

  async getSettings(): Promise<InnovationChallengeSettings> {
    if (memoryModeEnabled) {
      return clone(memoryStore.settings);
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`SELECT * FROM ic27_settings WHERE id = 'default' LIMIT 1`;
      if (rows.length > 0) {
        const d = defaultSettings();
        return {
          registrationOpen: Boolean(rows[0].registration_open),
          pptSubmissionsOpen:
            rows[0].ppt_submissions_open === undefined ? d.pptSubmissionsOpen : Boolean(rows[0].ppt_submissions_open),
          pptMaxFileSizeMb:
            Number(rows[0].ppt_max_file_size_mb) >= 1 ? Number(rows[0].ppt_max_file_size_mb) : d.pptMaxFileSizeMb,
          round2DateLabel: String(rows[0].round2_date_label || d.round2DateLabel),
          round2DurationLabel: String(rows[0].round2_duration_label || d.round2DurationLabel),
          round2MeetUrl: String(rows[0].round2_meet_url || ''),
          round2DetailsLabel: String(rows[0].round2_details_label || d.round2DetailsLabel),
          resultsPublished: Boolean(rows[0].results_published),
          winners: Array.isArray(rows[0].winners) ? rows[0].winners : [],
          participationCertificatesEnabled:
            rows[0].participation_certificates_enabled === undefined
              ? true
              : Boolean(rows[0].participation_certificates_enabled),
          rewardsSummary: String(rows[0].rewards_summary || d.rewardsSummary),
          schedulePhases: Array.isArray(rows[0].schedule_phases) && rows[0].schedule_phases.length > 0
            ? rows[0].schedule_phases
            : IC27_DEFAULT_SCHEDULE_PHASES,
          updatedAt: toIso(rows[0].updated_at),
          updatedBy: String(rows[0].updated_by || 'SYSTEM'),
        };
      }
      return defaultSettings();
    }
    const stored = await readJsonFile<Partial<InnovationChallengeSettings>>(FILES.settings, {});
    const d = defaultSettings();
    return {
      ...d,
      ...stored,
      winners: Array.isArray(stored.winners) ? stored.winners : [],
      schedulePhases:
        Array.isArray(stored.schedulePhases) && stored.schedulePhases.length > 0
          ? stored.schedulePhases
          : d.schedulePhases,
    };
  },

  async updateSettings(
    partial: Partial<
      Pick<
        InnovationChallengeSettings,
        | 'registrationOpen'
        | 'pptSubmissionsOpen'
        | 'pptMaxFileSizeMb'
        | 'round2DateLabel'
        | 'round2DurationLabel'
        | 'round2MeetUrl'
        | 'round2DetailsLabel'
        | 'resultsPublished'
        | 'winners'
        | 'participationCertificatesEnabled'
        | 'rewardsSummary'
        | 'schedulePhases'
      >
    >,
    updatedBy: string
  ): Promise<InnovationChallengeSettings> {
    const current = await this.getSettings();
    const maxMb =
      typeof partial.pptMaxFileSizeMb === 'number' && Number.isFinite(partial.pptMaxFileSizeMb)
        ? Math.min(50, Math.max(1, Math.round(partial.pptMaxFileSizeMb)))
        : current.pptMaxFileSizeMb;
    const next: InnovationChallengeSettings = {
      registrationOpen:
        typeof partial.registrationOpen === 'boolean'
          ? partial.registrationOpen
          : current.registrationOpen,
      pptSubmissionsOpen:
        typeof partial.pptSubmissionsOpen === 'boolean'
          ? partial.pptSubmissionsOpen
          : current.pptSubmissionsOpen,
      pptMaxFileSizeMb: maxMb,
      round2DateLabel:
        typeof partial.round2DateLabel === 'string' && partial.round2DateLabel.trim()
          ? partial.round2DateLabel.trim().slice(0, 160)
          : current.round2DateLabel,
      round2DurationLabel:
        typeof partial.round2DurationLabel === 'string' && partial.round2DurationLabel.trim()
          ? partial.round2DurationLabel.trim().slice(0, 160)
          : current.round2DurationLabel,
      round2MeetUrl:
        typeof partial.round2MeetUrl === 'string'
          ? partial.round2MeetUrl.trim().slice(0, 400)
          : current.round2MeetUrl,
      round2DetailsLabel:
        typeof partial.round2DetailsLabel === 'string' && partial.round2DetailsLabel.trim()
          ? partial.round2DetailsLabel.trim().slice(0, 600)
          : current.round2DetailsLabel,
      resultsPublished:
        typeof partial.resultsPublished === 'boolean'
          ? partial.resultsPublished
          : current.resultsPublished,
      winners: Array.isArray(partial.winners) ? partial.winners : current.winners,
      participationCertificatesEnabled:
        typeof partial.participationCertificatesEnabled === 'boolean'
          ? partial.participationCertificatesEnabled
          : current.participationCertificatesEnabled,
      rewardsSummary:
        typeof partial.rewardsSummary === 'string' && partial.rewardsSummary.trim()
          ? partial.rewardsSummary.trim().slice(0, 300)
          : current.rewardsSummary,
      schedulePhases: Array.isArray(partial.schedulePhases) && partial.schedulePhases.length > 0
        ? partial.schedulePhases
        : current.schedulePhases,
      updatedAt: new Date().toISOString(),
      updatedBy,
    };
    if (memoryModeEnabled) {
      memoryStore.settings = clone(next);
      return clone(next);
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      await sql`
        INSERT INTO ic27_settings (
          id, registration_open, ppt_submissions_open, ppt_max_file_size_mb,
          round2_date_label, round2_duration_label, round2_meet_url, round2_details_label,
          results_published, winners, participation_certificates_enabled, rewards_summary,
          schedule_phases, updated_at, updated_by
        )
        VALUES (
          'default', ${next.registrationOpen}, ${next.pptSubmissionsOpen}, ${next.pptMaxFileSizeMb},
          ${next.round2DateLabel}, ${next.round2DurationLabel}, ${next.round2MeetUrl}, ${next.round2DetailsLabel},
          ${next.resultsPublished}, ${sql.json(next.winners)}, ${next.participationCertificatesEnabled}, ${next.rewardsSummary},
          ${sql.json(next.schedulePhases)}, ${next.updatedAt}, ${next.updatedBy}
        )
        ON CONFLICT (id) DO UPDATE SET
          registration_open = EXCLUDED.registration_open,
          ppt_submissions_open = EXCLUDED.ppt_submissions_open,
          ppt_max_file_size_mb = EXCLUDED.ppt_max_file_size_mb,
          round2_date_label = EXCLUDED.round2_date_label,
          round2_duration_label = EXCLUDED.round2_duration_label,
          round2_meet_url = EXCLUDED.round2_meet_url,
          round2_details_label = EXCLUDED.round2_details_label,
          results_published = EXCLUDED.results_published,
          winners = EXCLUDED.winners,
          participation_certificates_enabled = EXCLUDED.participation_certificates_enabled,
          rewards_summary = EXCLUDED.rewards_summary,
          schedule_phases = EXCLUDED.schedule_phases,
          updated_at = EXCLUDED.updated_at,
          updated_by = EXCLUDED.updated_by
      `;
      return next;
    }
    await withCollectionLock(FILES.settings, async () => {
      await writeJsonFile(FILES.settings, next);
    });
    return next;
  },

  async allocateRegistrationCode(): Promise<string> {
    if (memoryModeEnabled) {
      memoryStore.counter += 1;
      return formatRegistrationCode(memoryStore.counter);
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`
        INSERT INTO ic27_counters (name, last_value, updated_at)
        VALUES ('registration_code', 1, CURRENT_TIMESTAMP)
        ON CONFLICT (name) DO UPDATE
        SET last_value = ic27_counters.last_value + 1,
            updated_at = CURRENT_TIMESTAMP
        RETURNING last_value
      `;
      return formatRegistrationCode(Number(rows[0].last_value));
    }
    return withCollectionLock(FILES.counters, async () => {
      const data = await readJsonFile<{ registrationCode: number }>(FILES.counters, { registrationCode: 0 });
      const next = (data.registrationCode || 0) + 1;
      await writeJsonFile(FILES.counters, { registrationCode: next });
      return formatRegistrationCode(next);
    });
  },

  async createOrUpdateDraft(reg: InnovationRegistration): Promise<InnovationRegistration> {
    if (memoryModeEnabled) {
      const idx = memoryStore.registrations.findIndex((r) => r.id === reg.id);
      if (idx >= 0) {
        memoryStore.registrations[idx] = clone(reg);
      } else {
        memoryStore.registrations.push(clone(reg));
      }
      return clone(reg);
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      await sql.begin(async (tx: typeof sql) => {
        await tx`
          INSERT INTO ic27_registrations (
            id, registration_code, session_token_hash, team_name, team_name_normalized, team_size,
            theme_id, project_title, project_description, status,
            internal_fee_tier, original_amount_inr, coupon_code, discount_amount_inr,
            fee_amount_inr, fee_amount_paise, currency, approved_domain_match_count,
            payment_status, payment_gateway, latest_gateway_order_id, latest_gateway_payment_id,
            confirmation_email_status, confirmation_email_sent_at,
            receipt_email_status, receipt_email_sent_at,
            admin_notes, duplicate_flag, duplicate_flag_reason, ip_address,
            round1_status, round2_status, rubric_scores, jury_score, jury_feedback,
            round2_rubric_scores, round2_score, round2_feedback, assigned_judge,
            winner_rank, winner_label, certificate_eligible,
            ppt_submitted_at, ppt_file_name, github_url, demo_url,
            aws_integration_acknowledged, aws_services, aws_integration_verified, aws_review_notes,
            round2_qualified_at,
            submitted_at, confirmed_at, created_at, updated_at
          ) VALUES (
            ${reg.id}, ${reg.registrationCode}, ${reg.sessionTokenHash}, ${reg.teamName}, ${reg.teamNameNormalized}, ${reg.teamSize},
            ${reg.themeId}, ${reg.projectTitle}, ${reg.projectDescription}, ${reg.status},
            ${reg.internalFeeTier}, ${reg.originalAmountInr}, ${reg.couponCode}, ${reg.discountAmountInr},
            ${reg.feeAmountInr}, ${reg.feeAmountPaise}, ${reg.currency}, ${reg.approvedDomainMatchCount},
            ${reg.paymentStatus}, ${reg.paymentGateway}, ${reg.latestGatewayOrderId}, ${reg.latestGatewayPaymentId},
            ${reg.confirmationEmailStatus}, ${reg.confirmationEmailSentAt},
            ${reg.receiptEmailStatus}, ${reg.receiptEmailSentAt},
            ${reg.adminNotes}, ${reg.duplicateFlag}, ${reg.duplicateFlagReason}, ${reg.ipAddress},
            ${reg.round1Status}, ${reg.round2Status}, ${reg.rubricScores ? sql.json(reg.rubricScores) : null}, ${reg.juryScore}, ${reg.juryFeedback},
            ${reg.round2RubricScores ? sql.json(reg.round2RubricScores) : null}, ${reg.round2Score}, ${reg.round2Feedback}, ${reg.assignedJudge},
            ${reg.winnerRank}, ${reg.winnerLabel}, ${reg.certificateEligible},
            ${reg.pptSubmittedAt}, ${reg.pptFileName}, ${reg.githubUrl}, ${reg.demoUrl},
            ${reg.awsIntegrationAcknowledged}, ${sql.json(reg.awsServices || [])}, ${reg.awsIntegrationVerified}, ${reg.awsReviewNotes || ''},
            ${reg.round2QualifiedAt},
            ${reg.submittedAt}, ${reg.confirmedAt}, ${reg.createdAt}, ${reg.updatedAt}
          )
          ON CONFLICT (id) DO UPDATE SET
            registration_code = EXCLUDED.registration_code,
            team_name = EXCLUDED.team_name,
            team_name_normalized = EXCLUDED.team_name_normalized,
            team_size = EXCLUDED.team_size,
            theme_id = EXCLUDED.theme_id,
            project_title = EXCLUDED.project_title,
            project_description = EXCLUDED.project_description,
            status = EXCLUDED.status,
            internal_fee_tier = EXCLUDED.internal_fee_tier,
            original_amount_inr = EXCLUDED.original_amount_inr,
            coupon_code = EXCLUDED.coupon_code,
            discount_amount_inr = EXCLUDED.discount_amount_inr,
            fee_amount_inr = EXCLUDED.fee_amount_inr,
            fee_amount_paise = EXCLUDED.fee_amount_paise,
            approved_domain_match_count = EXCLUDED.approved_domain_match_count,
            payment_status = EXCLUDED.payment_status,
            payment_gateway = EXCLUDED.payment_gateway,
            latest_gateway_order_id = EXCLUDED.latest_gateway_order_id,
            latest_gateway_payment_id = EXCLUDED.latest_gateway_payment_id,
            confirmation_email_status = EXCLUDED.confirmation_email_status,
            confirmation_email_sent_at = EXCLUDED.confirmation_email_sent_at,
            receipt_email_status = EXCLUDED.receipt_email_status,
            receipt_email_sent_at = EXCLUDED.receipt_email_sent_at,
            admin_notes = EXCLUDED.admin_notes,
            duplicate_flag = EXCLUDED.duplicate_flag,
            duplicate_flag_reason = EXCLUDED.duplicate_flag_reason,
            round1_status = EXCLUDED.round1_status,
            round2_status = EXCLUDED.round2_status,
            rubric_scores = EXCLUDED.rubric_scores,
            jury_score = EXCLUDED.jury_score,
            jury_feedback = EXCLUDED.jury_feedback,
            round2_rubric_scores = EXCLUDED.round2_rubric_scores,
            round2_score = EXCLUDED.round2_score,
            round2_feedback = EXCLUDED.round2_feedback,
            assigned_judge = EXCLUDED.assigned_judge,
            winner_rank = EXCLUDED.winner_rank,
            winner_label = EXCLUDED.winner_label,
            certificate_eligible = EXCLUDED.certificate_eligible,
            ppt_submitted_at = EXCLUDED.ppt_submitted_at,
            ppt_file_name = EXCLUDED.ppt_file_name,
            github_url = EXCLUDED.github_url,
            demo_url = EXCLUDED.demo_url,
            aws_integration_acknowledged = EXCLUDED.aws_integration_acknowledged,
            aws_services = EXCLUDED.aws_services,
            aws_integration_verified = EXCLUDED.aws_integration_verified,
            aws_review_notes = EXCLUDED.aws_review_notes,
            round2_qualified_at = EXCLUDED.round2_qualified_at,
            submitted_at = EXCLUDED.submitted_at,
            confirmed_at = EXCLUDED.confirmed_at,
            updated_at = EXCLUDED.updated_at
        `;

        // Remove dangling slot 3 if a draft switches from 3 members to 2 members
        const keepSlots = reg.participants.map((p) => p.slot);
        await tx`
          DELETE FROM ic27_participants
          WHERE registration_id = ${reg.id}
            AND NOT (slot = ANY(${keepSlots}::smallint[]))
        `;

        for (const p of reg.participants) {
          await tx`
            INSERT INTO ic27_participants (
              id, registration_id, slot, role, full_name, email, email_domain,
              college, course, academic_year, mobile, email_verified, email_verified_at,
              otp_last_sent_at, created_at, updated_at
            ) VALUES (
              ${p.id}, ${reg.id}, ${p.slot}, ${p.role}, ${p.fullName}, ${p.email}, ${p.emailDomain},
              ${p.college}, ${p.course}, ${p.academicYear}, ${p.mobile}, ${p.emailVerified}, ${p.emailVerifiedAt},
              ${p.otpLastSentAt}, ${p.createdAt}, ${p.updatedAt}
            )
            ON CONFLICT (registration_id, slot) DO UPDATE SET
              role = EXCLUDED.role,
              full_name = EXCLUDED.full_name,
              email = EXCLUDED.email,
              email_domain = EXCLUDED.email_domain,
              college = EXCLUDED.college,
              course = EXCLUDED.course,
              academic_year = EXCLUDED.academic_year,
              mobile = EXCLUDED.mobile,
              email_verified = EXCLUDED.email_verified,
              email_verified_at = EXCLUDED.email_verified_at,
              otp_last_sent_at = EXCLUDED.otp_last_sent_at,
              updated_at = EXCLUDED.updated_at
          `;
        }
      });
      return reg;
    }
    return withCollectionLock(FILES.registrations, async () => {
      const list = await readJsonFile<InnovationRegistration[]>(FILES.registrations, []);
      const idx = list.findIndex((r) => r.id === reg.id);
      if (idx >= 0) {
        list[idx] = reg;
      } else {
        list.push(reg);
      }
      await writeJsonFile(FILES.registrations, list);
      return reg;
    });
  },

  async getRegistrationById(id: string): Promise<InnovationRegistration | null> {
    if (memoryModeEnabled) {
      const found = memoryStore.registrations.find((r) => r.id === id);
      return found ? clone(found) : null;
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`SELECT * FROM ic27_registrations WHERE id = ${id} LIMIT 1`;
      if (rows.length === 0) return null;
      const pRows = await sql`SELECT * FROM ic27_participants WHERE registration_id = ${id} ORDER BY slot ASC`;
      return mapRegistrationRow(rows[0], pRows.map(mapParticipantRow));
    }
    const list = await readJsonFile<InnovationRegistration[]>(FILES.registrations, []);
    const found = list.find((r) => r.id === id);
    return found ? normalizeLegacyRegistration(found) : null;
  },

  async getRegistrationByCode(registrationCode: string): Promise<InnovationRegistration | null> {
    const clean = registrationCode.trim().toUpperCase();
    if (!clean) return null;
    if (memoryModeEnabled) {
      const found = memoryStore.registrations.find(
        (r) => (r.registrationCode || '').toUpperCase() === clean
      );
      return found ? clone(found) : null;
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`
        SELECT * FROM ic27_registrations WHERE UPPER(registration_code) = ${clean} LIMIT 1
      `;
      if (rows.length === 0) return null;
      const id = String(rows[0].id);
      const pRows = await sql`SELECT * FROM ic27_participants WHERE registration_id = ${id} ORDER BY slot ASC`;
      return mapRegistrationRow(rows[0], pRows.map(mapParticipantRow));
    }
    const list = await readJsonFile<InnovationRegistration[]>(FILES.registrations, []);
    const found = list.find((r) => (r.registrationCode || '').toUpperCase() === clean);
    return found ? normalizeLegacyRegistration(found) : null;
  },

  async saveRound1Submission(sub: Round1SubmissionRecord): Promise<Round1SubmissionRecord> {
    if (memoryModeEnabled) {
      const idx = memoryStore.submissions.findIndex((s) => s.registrationId === sub.registrationId);
      if (idx >= 0) memoryStore.submissions[idx] = clone(sub);
      else memoryStore.submissions.push(clone(sub));
      return clone(sub);
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      await sql`
        INSERT INTO ic27_round1_submissions (
          id, registration_id, registration_code, project_title, project_description, github_url, demo_url,
          aws_services, aws_service_purposes, aws_integration_explanation, aws_documentation, aws_documentation_url,
          aws_architecture_file, aws_architecture_data_base64, aws_evidence_file, aws_evidence_data_base64,
          aws_integration_verified, aws_review_notes,
          file_name, mime_type, size_bytes, storage_provider, s3_bucket, s3_key,
          storage_data_base64, uploaded_by_email, notes, status,
          rubric_scores, jury_score, jury_feedback,
          round2_rubric_scores, round2_score, round2_feedback, assigned_judge,
          reviewed_by, reviewed_at, submitted_at, updated_at
        ) VALUES (
          ${sub.id}, ${sub.registrationId}, ${sub.registrationCode}, ${sub.projectTitle}, ${sub.projectDescription}, ${sub.githubUrl}, ${sub.demoUrl},
          ${sql.json(sub.awsServices || [])}, ${sql.json(sub.awsServicePurposes || [])}, ${sub.awsIntegrationExplanation || ''}, ${sub.awsDocumentation || ''}, ${sub.awsDocumentationUrl || ''},
          ${sub.awsArchitectureFile ? sql.json(sub.awsArchitectureFile) : null}, ${sub.awsArchitectureDataBase64 || ''}, ${sub.awsEvidenceFile ? sql.json(sub.awsEvidenceFile) : null}, ${sub.awsEvidenceDataBase64 || ''},
          ${Boolean(sub.awsIntegrationVerified)}, ${sub.awsReviewNotes || ''},
          ${sub.fileName}, ${sub.mimeType}, ${sub.sizeBytes}, ${sub.storageProvider}, ${sub.s3Bucket}, ${sub.s3Key},
          ${sub.storageDataBase64}, ${sub.uploadedByEmail}, ${sub.notes}, ${sub.status},
          ${sub.rubricScores ? sql.json(sub.rubricScores) : null}, ${sub.juryScore}, ${sub.juryFeedback},
          ${sub.round2RubricScores ? sql.json(sub.round2RubricScores) : null}, ${sub.round2Score}, ${sub.round2Feedback}, ${sub.assignedJudge},
          ${sub.reviewedBy}, ${sub.reviewedAt}, ${sub.submittedAt}, ${sub.updatedAt}
        )
        ON CONFLICT (registration_id) DO UPDATE SET
          project_title = EXCLUDED.project_title,
          project_description = EXCLUDED.project_description,
          github_url = EXCLUDED.github_url,
          demo_url = EXCLUDED.demo_url,
          aws_services = EXCLUDED.aws_services,
          aws_service_purposes = EXCLUDED.aws_service_purposes,
          aws_integration_explanation = EXCLUDED.aws_integration_explanation,
          aws_documentation = EXCLUDED.aws_documentation,
          aws_documentation_url = EXCLUDED.aws_documentation_url,
          aws_architecture_file = EXCLUDED.aws_architecture_file,
          aws_architecture_data_base64 = EXCLUDED.aws_architecture_data_base64,
          aws_evidence_file = EXCLUDED.aws_evidence_file,
          aws_evidence_data_base64 = EXCLUDED.aws_evidence_data_base64,
          aws_integration_verified = EXCLUDED.aws_integration_verified,
          aws_review_notes = EXCLUDED.aws_review_notes,
          file_name = EXCLUDED.file_name,
          mime_type = EXCLUDED.mime_type,
          size_bytes = EXCLUDED.size_bytes,
          storage_provider = EXCLUDED.storage_provider,
          s3_bucket = EXCLUDED.s3_bucket,
          s3_key = EXCLUDED.s3_key,
          storage_data_base64 = EXCLUDED.storage_data_base64,
          uploaded_by_email = EXCLUDED.uploaded_by_email,
          notes = EXCLUDED.notes,
          status = EXCLUDED.status,
          rubric_scores = EXCLUDED.rubric_scores,
          jury_score = EXCLUDED.jury_score,
          jury_feedback = EXCLUDED.jury_feedback,
          round2_rubric_scores = EXCLUDED.round2_rubric_scores,
          round2_score = EXCLUDED.round2_score,
          round2_feedback = EXCLUDED.round2_feedback,
          assigned_judge = EXCLUDED.assigned_judge,
          reviewed_by = EXCLUDED.reviewed_by,
          reviewed_at = EXCLUDED.reviewed_at,
          submitted_at = EXCLUDED.submitted_at,
          updated_at = EXCLUDED.updated_at
      `;
      return sub;
    }
    return withCollectionLock(FILES.submissions, async () => {
      const list = await readJsonFile<Round1SubmissionRecord[]>(FILES.submissions, []);
      const idx = list.findIndex((s) => s.registrationId === sub.registrationId);
      if (idx >= 0) list[idx] = sub;
      else list.push(sub);
      await writeJsonFile(FILES.submissions, list);
      return sub;
    });
  },

  async getRound1Submission(
    registrationId: string,
    includeData = false
  ): Promise<Round1SubmissionRecord | null> {
    if (memoryModeEnabled) {
      const found = memoryStore.submissions.find((s) => s.registrationId === registrationId);
      if (!found) return null;
      return includeData
        ? clone(found)
        : { ...clone(found), storageDataBase64: '', awsArchitectureDataBase64: '', awsEvidenceDataBase64: '' };
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = includeData
        ? await sql`SELECT * FROM ic27_round1_submissions WHERE registration_id = ${registrationId} LIMIT 1`
        : await sql`
            SELECT id, registration_id, registration_code, project_title, project_description, github_url, demo_url,
                   aws_services, aws_service_purposes, aws_integration_explanation, aws_documentation, aws_documentation_url,
                   aws_architecture_file, aws_evidence_file, aws_integration_verified, aws_review_notes,
                   file_name, mime_type, size_bytes, storage_provider, s3_bucket, s3_key,
                   uploaded_by_email, notes, status, rubric_scores, jury_score, jury_feedback,
                   round2_rubric_scores, round2_score, round2_feedback, assigned_judge,
                   reviewed_by, reviewed_at, submitted_at, updated_at
            FROM ic27_round1_submissions
            WHERE registration_id = ${registrationId}
            LIMIT 1
          `;
      return rows.length > 0 ? mapSubmissionRow(rows[0], includeData) : null;
    }
    const list = await readJsonFile<Round1SubmissionRecord[]>(FILES.submissions, []);
    const found = list.find((s) => s.registrationId === registrationId);
    if (!found) return null;
    return includeData
      ? found
      : { ...found, storageDataBase64: '', awsArchitectureDataBase64: '', awsEvidenceDataBase64: '' };
  },

  async listRound1SubmissionsMeta(): Promise<Round1SubmissionMeta[]> {
    const stripData = (s: Round1SubmissionRecord): Round1SubmissionMeta => ({
      id: s.id,
      registrationId: s.registrationId,
      registrationCode: s.registrationCode,
      projectTitle: s.projectTitle || '',
      projectDescription: s.projectDescription || '',
      githubUrl: s.githubUrl || '',
      demoUrl: s.demoUrl || '',
      awsServices: Array.isArray(s.awsServices) ? s.awsServices : [],
      awsServicePurposes: Array.isArray(s.awsServicePurposes) ? s.awsServicePurposes : [],
      awsIntegrationExplanation: s.awsIntegrationExplanation || '',
      awsDocumentation: s.awsDocumentation || '',
      awsDocumentationUrl: s.awsDocumentationUrl || '',
      awsArchitectureFile: s.awsArchitectureFile || null,
      awsEvidenceFile: s.awsEvidenceFile || null,
      awsIntegrationVerified: Boolean(s.awsIntegrationVerified),
      awsReviewNotes: s.awsReviewNotes || '',
      fileName: s.fileName,
      mimeType: s.mimeType,
      sizeBytes: s.sizeBytes,
      storageProvider: s.storageProvider || 'DB_INLINE',
      s3Bucket: s.s3Bucket || null,
      s3Key: s.s3Key || null,
      uploadedByEmail: s.uploadedByEmail,
      notes: s.notes,
      status: s.status,
      rubricScores: s.rubricScores || null,
      juryScore: s.juryScore,
      juryFeedback: s.juryFeedback,
      round2RubricScores: s.round2RubricScores || null,
      round2Score: s.round2Score ?? null,
      round2Feedback: s.round2Feedback || '',
      assignedJudge: s.assignedJudge || null,
      reviewedBy: s.reviewedBy,
      reviewedAt: s.reviewedAt,
      submittedAt: s.submittedAt,
      updatedAt: s.updatedAt,
    });
    if (memoryModeEnabled) {
      return memoryStore.submissions.map((s) => stripData(clone(s)));
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`
        SELECT id, registration_id, registration_code, project_title, project_description, github_url, demo_url,
               aws_services, aws_service_purposes, aws_integration_explanation, aws_documentation, aws_documentation_url,
               aws_architecture_file, aws_evidence_file, aws_integration_verified, aws_review_notes,
               file_name, mime_type, size_bytes, storage_provider, s3_bucket, s3_key,
               uploaded_by_email, notes, status, rubric_scores, jury_score, jury_feedback,
               round2_rubric_scores, round2_score, round2_feedback, assigned_judge,
               reviewed_by, reviewed_at, submitted_at, updated_at
        FROM ic27_round1_submissions
        ORDER BY submitted_at DESC
      `;
      return rows.map((r: Record<string, unknown>) => stripData(mapSubmissionRow(r, false)));
    }
    const list = await readJsonFile<Round1SubmissionRecord[]>(FILES.submissions, []);
    return list.map(stripData);
  },

  async listRegistrations(): Promise<InnovationRegistration[]> {
    if (memoryModeEnabled) {
      return clone(memoryStore.registrations).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`SELECT * FROM ic27_registrations ORDER BY created_at DESC`;
      if (rows.length === 0) return [];
      const pRows = await sql`SELECT * FROM ic27_participants ORDER BY slot ASC`;
      const byReg = new Map<string, InnovationParticipant[]>();
      for (const pr of pRows) {
        const mapped = mapParticipantRow(pr);
        const existing = byReg.get(mapped.registrationId) || [];
        existing.push(mapped);
        byReg.set(mapped.registrationId, existing);
      }
      return rows.map((r: Record<string, unknown>) => mapRegistrationRow(r, byReg.get(String(r.id)) || []));
    }
    const list = await readJsonFile<InnovationRegistration[]>(FILES.registrations, []);
    return list
      .map(normalizeLegacyRegistration)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async findActiveDuplicateTeamName(teamNameNormalized: string, excludeId: string): Promise<InnovationRegistration | null> {
    const all = await this.listRegistrations();
    return (
      all.find(
        (r) =>
          r.id !== excludeId &&
          r.teamNameNormalized === teamNameNormalized &&
          ACTIVE_TEAM_STATUSES.has(r.status)
      ) || null
    );
  },

  async findActiveDuplicateEmails(
    emails: string[],
    excludeId: string
  ): Promise<Array<{ email: string; registrationCode: string | null; teamName: string }>> {
    const normalizedSet = new Set(emails.map((e) => e.trim().toLowerCase()));
    const all = await this.listRegistrations();
    const hits: Array<{ email: string; registrationCode: string | null; teamName: string }> = [];
    for (const r of all) {
      if (r.id === excludeId) continue;
      if (!ACTIVE_TEAM_STATUSES.has(r.status)) continue;
      for (const p of r.participants) {
        if (normalizedSet.has(p.email.toLowerCase())) {
          hits.push({ email: p.email, registrationCode: r.registrationCode, teamName: r.teamName });
        }
      }
    }
    return hits;
  },

  async saveOtp(otp: EmailOtpRecord): Promise<EmailOtpRecord> {
    if (memoryModeEnabled) {
      const idx = memoryStore.otps.findIndex((o) => o.id === otp.id);
      if (idx >= 0) memoryStore.otps[idx] = clone(otp);
      else memoryStore.otps.push(clone(otp));
      return clone(otp);
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      await sql`
        INSERT INTO ic27_email_otps (
          id, registration_id, participant_slot, email, otp_hash, otp_salt,
          expires_at, resend_available_at, attempts, max_attempts,
          consumed_at, invalidated_at, delivery_status, provider_message_id, created_at
        ) VALUES (
          ${otp.id}, ${otp.registrationId}, ${otp.participantSlot}, ${otp.email}, ${otp.otpHash}, ${otp.otpSalt},
          ${otp.expiresAt}, ${otp.resendAvailableAt}, ${otp.attempts}, ${otp.maxAttempts},
          ${otp.consumedAt}, ${otp.invalidatedAt}, ${otp.deliveryStatus}, ${otp.providerMessageId}, ${otp.createdAt}
        )
        ON CONFLICT (id) DO UPDATE SET
          attempts = EXCLUDED.attempts,
          consumed_at = EXCLUDED.consumed_at,
          invalidated_at = EXCLUDED.invalidated_at,
          delivery_status = EXCLUDED.delivery_status,
          provider_message_id = EXCLUDED.provider_message_id
      `;
      return otp;
    }
    return withCollectionLock(FILES.otps, async () => {
      const list = await readJsonFile<EmailOtpRecord[]>(FILES.otps, []);
      const idx = list.findIndex((o) => o.id === otp.id);
      if (idx >= 0) list[idx] = otp;
      else list.push(otp);
      await writeJsonFile(FILES.otps, list);
      return otp;
    });
  },

  async invalidateOpenOtpsForSlot(registrationId: string, participantSlot: 1 | 2 | 3): Promise<void> {
    const now = new Date().toISOString();
    if (memoryModeEnabled) {
      for (const o of memoryStore.otps) {
        if (
          o.registrationId === registrationId &&
          o.participantSlot === participantSlot &&
          !o.consumedAt &&
          !o.invalidatedAt
        ) {
          o.invalidatedAt = now;
        }
      }
      return;
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      await sql`
        UPDATE ic27_email_otps
        SET invalidated_at = ${now}
        WHERE registration_id = ${registrationId}
          AND participant_slot = ${participantSlot}
          AND consumed_at IS NULL
          AND invalidated_at IS NULL
      `;
      return;
    }
    await withCollectionLock(FILES.otps, async () => {
      const list = await readJsonFile<EmailOtpRecord[]>(FILES.otps, []);
      for (const o of list) {
        if (
          o.registrationId === registrationId &&
          o.participantSlot === participantSlot &&
          !o.consumedAt &&
          !o.invalidatedAt
        ) {
          o.invalidatedAt = now;
        }
      }
      await writeJsonFile(FILES.otps, list);
    });
  },

  async getLatestOtpForSlot(
    registrationId: string,
    participantSlot: 1 | 2 | 3
  ): Promise<EmailOtpRecord | null> {
    if (memoryModeEnabled) {
      const matches = memoryStore.otps
        .filter((o) => o.registrationId === registrationId && o.participantSlot === participantSlot)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return matches[0] ? clone(matches[0]) : null;
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`
        SELECT * FROM ic27_email_otps
        WHERE registration_id = ${registrationId} AND participant_slot = ${participantSlot}
        ORDER BY created_at DESC
        LIMIT 1
      `;
      return rows.length > 0 ? mapOtpRow(rows[0]) : null;
    }
    const list = await readJsonFile<EmailOtpRecord[]>(FILES.otps, []);
    const matches = list
      .filter((o) => o.registrationId === registrationId && o.participantSlot === participantSlot)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return matches[0] || null;
  },

  async listOtpsForRegistration(registrationId: string): Promise<EmailOtpRecord[]> {
    if (memoryModeEnabled) {
      return clone(
        memoryStore.otps
          .filter((o) => o.registrationId === registrationId)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      );
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`
        SELECT * FROM ic27_email_otps
        WHERE registration_id = ${registrationId}
        ORDER BY created_at DESC
      `;
      return rows.map(mapOtpRow);
    }
    const list = await readJsonFile<EmailOtpRecord[]>(FILES.otps, []);
    return list
      .filter((o) => o.registrationId === registrationId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async savePaymentTransaction(txRecord: PaymentTransactionRecord): Promise<PaymentTransactionRecord> {
    if (memoryModeEnabled) {
      const idx = memoryStore.payments.findIndex((p) => p.id === txRecord.id);
      if (idx >= 0) memoryStore.payments[idx] = clone(txRecord);
      else memoryStore.payments.push(clone(txRecord));
      return clone(txRecord);
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      await sql`
        INSERT INTO ic27_payment_transactions (
          id, registration_id, idempotency_key, gateway, gateway_order_id, gateway_payment_id,
          gateway_signature, amount_paise, currency, status, failure_code, failure_description,
          webhook_event_id, webhook_verified_at, raw_payload_meta, created_at, updated_at
        ) VALUES (
          ${txRecord.id}, ${txRecord.registrationId}, ${txRecord.idempotencyKey}, ${txRecord.gateway},
          ${txRecord.gatewayOrderId}, ${txRecord.gatewayPaymentId}, ${txRecord.gatewaySignature},
          ${txRecord.amountPaise}, ${txRecord.currency}, ${txRecord.status}, ${txRecord.failureCode},
          ${txRecord.failureDescription}, ${txRecord.webhookEventId}, ${txRecord.webhookVerifiedAt},
          ${sql.json(txRecord.rawPayloadMeta)}, ${txRecord.createdAt}, ${txRecord.updatedAt}
        )
        ON CONFLICT (id) DO UPDATE SET
          gateway_payment_id = COALESCE(EXCLUDED.gateway_payment_id, ic27_payment_transactions.gateway_payment_id),
          gateway_signature = COALESCE(EXCLUDED.gateway_signature, ic27_payment_transactions.gateway_signature),
          status = EXCLUDED.status,
          failure_code = EXCLUDED.failure_code,
          failure_description = EXCLUDED.failure_description,
          webhook_event_id = COALESCE(EXCLUDED.webhook_event_id, ic27_payment_transactions.webhook_event_id),
          webhook_verified_at = COALESCE(EXCLUDED.webhook_verified_at, ic27_payment_transactions.webhook_verified_at),
          raw_payload_meta = EXCLUDED.raw_payload_meta,
          updated_at = EXCLUDED.updated_at
      `;
      return txRecord;
    }
    return withCollectionLock(FILES.payments, async () => {
      const list = await readJsonFile<PaymentTransactionRecord[]>(FILES.payments, []);
      const idx = list.findIndex((p) => p.id === txRecord.id);
      if (idx >= 0) list[idx] = txRecord;
      else list.push(txRecord);
      await writeJsonFile(FILES.payments, list);
      return txRecord;
    });
  },

  async findPaymentByOrderId(orderId: string): Promise<PaymentTransactionRecord | null> {
    if (memoryModeEnabled) {
      const found = memoryStore.payments.find((p) => p.gatewayOrderId === orderId);
      return found ? clone(found) : null;
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`
        SELECT * FROM ic27_payment_transactions WHERE gateway_order_id = ${orderId} LIMIT 1
      `;
      return rows.length > 0 ? mapPaymentRow(rows[0]) : null;
    }
    const list = await readJsonFile<PaymentTransactionRecord[]>(FILES.payments, []);
    return list.find((p) => p.gatewayOrderId === orderId) || null;
  },

  async findPaymentByIdempotencyKey(key: string): Promise<PaymentTransactionRecord | null> {
    if (memoryModeEnabled) {
      const found = memoryStore.payments.find((p) => p.idempotencyKey === key);
      return found ? clone(found) : null;
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`
        SELECT * FROM ic27_payment_transactions WHERE idempotency_key = ${key} LIMIT 1
      `;
      return rows.length > 0 ? mapPaymentRow(rows[0]) : null;
    }
    const list = await readJsonFile<PaymentTransactionRecord[]>(FILES.payments, []);
    return list.find((p) => p.idempotencyKey === key) || null;
  },

  async listPaymentsForRegistration(registrationId: string): Promise<PaymentTransactionRecord[]> {
    if (memoryModeEnabled) {
      return clone(
        memoryStore.payments
          .filter((p) => p.registrationId === registrationId)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      );
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`
        SELECT * FROM ic27_payment_transactions
        WHERE registration_id = ${registrationId}
        ORDER BY created_at DESC
      `;
      return rows.map(mapPaymentRow);
    }
    const list = await readJsonFile<PaymentTransactionRecord[]>(FILES.payments, []);
    return list
      .filter((p) => p.registrationId === registrationId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async listAllPayments(): Promise<PaymentTransactionRecord[]> {
    if (memoryModeEnabled) {
      return clone(memoryStore.payments);
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = await sql`SELECT * FROM ic27_payment_transactions ORDER BY created_at DESC`;
      return rows.map(mapPaymentRow);
    }
    return readJsonFile<PaymentTransactionRecord[]>(FILES.payments, []);
  },

  async appendAuditLog(entry: RegistrationAuditLog): Promise<void> {
    if (memoryModeEnabled) {
      memoryStore.auditLogs.unshift(clone(entry));
      return;
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      await sql`
        INSERT INTO ic27_audit_logs (
          id, registration_id, action, actor, actor_type, details, metadata, ip_address, created_at
        ) VALUES (
          ${entry.id}, ${entry.registrationId}, ${entry.action}, ${entry.actor},
          ${entry.actorType}, ${entry.details}, ${sql.json(entry.metadata)}, ${entry.ipAddress}, ${entry.createdAt}
        )
      `;
      return;
    }
    await withCollectionLock(FILES.audit, async () => {
      const list = await readJsonFile<RegistrationAuditLog[]>(FILES.audit, []);
      list.unshift(entry);
      await writeJsonFile(FILES.audit, list.slice(0, 2000));
    });
  },

  async listAuditLogs(options?: { registrationId?: string; limit?: number }): Promise<RegistrationAuditLog[]> {
    const limit = Math.min(Math.max(options?.limit || 200, 1), 1000);
    if (memoryModeEnabled) {
      const filtered = options?.registrationId
        ? memoryStore.auditLogs.filter((l) => l.registrationId === options.registrationId)
        : memoryStore.auditLogs;
      return clone(filtered.slice(0, limit));
    }
    if (shouldUsePostgres()) {
      await ensureIc27Schema();
      const rows = options?.registrationId
        ? await sql`
            SELECT * FROM ic27_audit_logs
            WHERE registration_id = ${options.registrationId}
            ORDER BY created_at DESC
            LIMIT ${limit}
          `
        : await sql`
            SELECT * FROM ic27_audit_logs
            ORDER BY created_at DESC
            LIMIT ${limit}
          `;
      return rows.map(mapAuditRow);
    }
    const list = await readJsonFile<RegistrationAuditLog[]>(FILES.audit, []);
    const filtered = options?.registrationId
      ? list.filter((l) => l.registrationId === options.registrationId)
      : list;
    return filtered.slice(0, limit);
  },
};
