-- =============================================================================
-- BUILD FOR TOMORROW — Additive Migration 006 (RDS PostgreSQL compatible)
-- Adds: coupon management (BUILD50), discount/original pricing columns,
--       full project submission fields (GitHub, live demo, S3 object pointers),
--       weighted judging rubric JSONB (Round 1 & 2), winner publication & settings.
-- DO NOT run automatically against production.
-- =============================================================================

CREATE TABLE IF NOT EXISTS ic27_coupons (
  code VARCHAR(32) PRIMARY KEY,
  discount_inr INTEGER NOT NULL CHECK (discount_inr >= 0),
  active BOOLEAN NOT NULL DEFAULT true,
  usage_limit INTEGER CHECK (usage_limit IS NULL OR usage_limit >= 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  description TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by VARCHAR(255) NOT NULL DEFAULT 'SYSTEM'
);

INSERT INTO ic27_coupons (code, discount_inr, active, usage_limit, used_count, description)
VALUES ('BUILD50', 50, true, NULL, 0, 'Flat ₹50 team discount for BUILD FOR TOMORROW')
ON CONFLICT (code) DO NOTHING;

ALTER TABLE ic27_registrations
  ADD COLUMN IF NOT EXISTS original_amount_inr INTEGER NOT NULL DEFAULT 200,
  ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(32),
  ADD COLUMN IF NOT EXISTS discount_amount_inr INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rubric_scores JSONB,
  ADD COLUMN IF NOT EXISTS round2_rubric_scores JSONB,
  ADD COLUMN IF NOT EXISTS round2_score NUMERIC(6, 2),
  ADD COLUMN IF NOT EXISTS round2_feedback TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS assigned_judge VARCHAR(255),
  ADD COLUMN IF NOT EXISTS winner_rank SMALLINT,
  ADD COLUMN IF NOT EXISTS winner_label VARCHAR(120),
  ADD COLUMN IF NOT EXISTS certificate_eligible BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS github_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS demo_url TEXT NOT NULL DEFAULT '';

ALTER TABLE ic27_round1_submissions
  ADD COLUMN IF NOT EXISTS project_title VARCHAR(200) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS project_description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS github_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS demo_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS storage_provider VARCHAR(24) NOT NULL DEFAULT 'DB_INLINE',
  ADD COLUMN IF NOT EXISTS s3_bucket VARCHAR(255),
  ADD COLUMN IF NOT EXISTS s3_key TEXT,
  ADD COLUMN IF NOT EXISTS rubric_scores JSONB,
  ADD COLUMN IF NOT EXISTS round2_rubric_scores JSONB,
  ADD COLUMN IF NOT EXISTS round2_score NUMERIC(6, 2),
  ADD COLUMN IF NOT EXISTS round2_feedback TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS assigned_judge VARCHAR(255);

ALTER TABLE ic27_settings
  ADD COLUMN IF NOT EXISTS round2_meet_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS results_published BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS winners JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS participation_certificates_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS rewards_summary TEXT NOT NULL DEFAULT 'REWARDS WORTH APPROXIMATELY ₹28,000';
