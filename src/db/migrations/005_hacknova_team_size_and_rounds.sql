-- =============================================================================
-- HACKNOVA 2027 — Additive Migration: Team Size (2-3) & Two-Round Competition
-- DO NOT run automatically against production. Safe & additive — preserves all
-- existing registrations (existing rows default to team_size = 3).
-- =============================================================================

ALTER TABLE ic27_registrations
  ADD COLUMN IF NOT EXISTS team_size SMALLINT NOT NULL DEFAULT 3 CHECK (team_size IN (2, 3)),
  ADD COLUMN IF NOT EXISTS round1_status VARCHAR(32) NOT NULL DEFAULT 'NOT_SUBMITTED'
    CHECK (round1_status IN ('NOT_SUBMITTED', 'SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED')),
  ADD COLUMN IF NOT EXISTS round2_status VARCHAR(32) NOT NULL DEFAULT 'NOT_QUALIFIED'
    CHECK (round2_status IN ('NOT_QUALIFIED', 'QUALIFIED', 'FINALIST', 'PRESENTED', 'ELIMINATED')),
  ADD COLUMN IF NOT EXISTS jury_score NUMERIC(6, 2),
  ADD COLUMN IF NOT EXISTS jury_feedback TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ppt_submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ppt_file_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS round2_qualified_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_ic27_reg_team_size ON ic27_registrations(team_size);
CREATE INDEX IF NOT EXISTS idx_ic27_reg_round1_status ON ic27_registrations(round1_status);
CREATE INDEX IF NOT EXISTS idx_ic27_reg_round2_status ON ic27_registrations(round2_status);

ALTER TABLE ic27_settings
  ADD COLUMN IF NOT EXISTS ppt_submissions_open BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS ppt_max_file_size_mb SMALLINT NOT NULL DEFAULT 15
    CHECK (ppt_max_file_size_mb >= 1 AND ppt_max_file_size_mb <= 50),
  ADD COLUMN IF NOT EXISTS round2_date_label VARCHAR(160) NOT NULL DEFAULT 'To be announced',
  ADD COLUMN IF NOT EXISTS round2_duration_label VARCHAR(160) NOT NULL DEFAULT 'To be announced',
  ADD COLUMN IF NOT EXISTS round2_details_label TEXT NOT NULL DEFAULT 'Selected teams present their proposed solution to the evaluation panel.';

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
  status VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED'
    CHECK (status IN ('NOT_SUBMITTED', 'SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED')),
  jury_score NUMERIC(6, 2),
  jury_feedback TEXT NOT NULL DEFAULT '',
  reviewed_by VARCHAR(255),
  reviewed_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ic27_r1_status ON ic27_round1_submissions(status);
CREATE INDEX IF NOT EXISTS idx_ic27_r1_reg_code ON ic27_round1_submissions(registration_code);
