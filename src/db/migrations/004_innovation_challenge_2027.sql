-- =============================================================================
-- 48 Hours Innovation Challenge 2027 — Isolated Schema Migration
-- DO NOT run automatically against production. Apply explicitly during approved
-- staging/production rollout windows.
-- =============================================================================

CREATE TABLE IF NOT EXISTS ic27_settings (
  id VARCHAR(64) PRIMARY KEY,
  registration_open BOOLEAN NOT NULL DEFAULT true,
  schedule_phases JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by VARCHAR(255) NOT NULL DEFAULT 'SYSTEM'
);

CREATE TABLE IF NOT EXISTS ic27_counters (
  name VARCHAR(64) PRIMARY KEY,
  last_value INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO ic27_counters (name, last_value)
VALUES ('registration_code', 0)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS ic27_registrations (
  id VARCHAR(255) PRIMARY KEY,
  registration_code VARCHAR(32) UNIQUE,
  session_token_hash VARCHAR(128) NOT NULL,
  team_name VARCHAR(160) NOT NULL,
  team_name_normalized VARCHAR(160) NOT NULL,
  theme_id VARCHAR(64) NOT NULL,
  project_title VARCHAR(200) NOT NULL DEFAULT '',
  project_description TEXT NOT NULL DEFAULT '',
  status VARCHAR(32) NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'VERIFYING', 'PAYMENT_PENDING', 'CONFIRMED', 'WAITLISTED', 'REJECTED', 'CANCELLED')),
  internal_fee_tier VARCHAR(48) NOT NULL DEFAULT 'UNCOMPUTED'
    CHECK (internal_fee_tier IN ('CUUP_VERIFIED_WAIVED', 'EXTERNAL_STANDARD_FEE', 'UNCOMPUTED')),
  fee_amount_inr INTEGER NOT NULL DEFAULT 0,
  fee_amount_paise INTEGER NOT NULL DEFAULT 0,
  currency VARCHAR(8) NOT NULL DEFAULT 'INR',
  approved_domain_match_count SMALLINT NOT NULL DEFAULT 0,
  payment_status VARCHAR(32) NOT NULL DEFAULT 'PENDING'
    CHECK (payment_status IN ('PENDING', 'NOT_REQUIRED', 'ORDER_CREATED', 'CAPTURED', 'FAILED', 'CANCELLED', 'REFUNDED')),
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
);

CREATE INDEX IF NOT EXISTS idx_ic27_reg_code ON ic27_registrations(registration_code);
CREATE INDEX IF NOT EXISTS idx_ic27_reg_status ON ic27_registrations(status);
CREATE INDEX IF NOT EXISTS idx_ic27_reg_theme ON ic27_registrations(theme_id);
CREATE INDEX IF NOT EXISTS idx_ic27_reg_team_norm ON ic27_registrations(team_name_normalized);
CREATE INDEX IF NOT EXISTS idx_ic27_reg_created ON ic27_registrations(created_at DESC);

-- Prevent duplicate active team names
CREATE UNIQUE INDEX IF NOT EXISTS uq_ic27_active_team_name
  ON ic27_registrations(team_name_normalized)
  WHERE status IN ('PAYMENT_PENDING', 'CONFIRMED', 'WAITLISTED');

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
);

CREATE INDEX IF NOT EXISTS idx_ic27_part_email ON ic27_participants(email);
CREATE INDEX IF NOT EXISTS idx_ic27_part_college ON ic27_participants(college);
CREATE INDEX IF NOT EXISTS idx_ic27_part_reg ON ic27_participants(registration_id);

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
);

CREATE INDEX IF NOT EXISTS idx_ic27_otp_lookup
  ON ic27_email_otps(registration_id, participant_slot, email, created_at DESC);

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
  status VARCHAR(32) NOT NULL DEFAULT 'ORDER_CREATED'
    CHECK (status IN ('PENDING', 'NOT_REQUIRED', 'ORDER_CREATED', 'CAPTURED', 'FAILED', 'CANCELLED', 'REFUNDED')),
  failure_code VARCHAR(128),
  failure_description TEXT,
  webhook_event_id VARCHAR(128),
  webhook_verified_at TIMESTAMPTZ,
  raw_payload_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ic27_pay_reg ON ic27_payment_transactions(registration_id);
CREATE INDEX IF NOT EXISTS idx_ic27_pay_status ON ic27_payment_transactions(status);

CREATE TABLE IF NOT EXISTS ic27_audit_logs (
  id VARCHAR(255) PRIMARY KEY,
  registration_id VARCHAR(255),
  action VARCHAR(120) NOT NULL,
  actor VARCHAR(255) NOT NULL,
  actor_type VARCHAR(24) NOT NULL DEFAULT 'SYSTEM'
    CHECK (actor_type IN ('PARTICIPANT', 'SYSTEM', 'WEBHOOK', 'ADMIN')),
  details TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address VARCHAR(64) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ic27_audit_reg ON ic27_audit_logs(registration_id);
CREATE INDEX IF NOT EXISTS idx_ic27_audit_created ON ic27_audit_logs(created_at DESC);
