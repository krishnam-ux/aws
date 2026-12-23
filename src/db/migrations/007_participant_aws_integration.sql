-- Additive migration: Participant AWS Technology Integration Requirement
-- Safe to run on staging/RDS Postgres. NOT executed on production automatically.

ALTER TABLE ic27_registrations
  ADD COLUMN IF NOT EXISTS aws_integration_acknowledged BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS aws_services JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS aws_integration_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS aws_review_notes TEXT NOT NULL DEFAULT '';

ALTER TABLE ic27_round1_submissions
  ADD COLUMN IF NOT EXISTS aws_services JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS aws_service_purposes JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS aws_integration_explanation TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS aws_documentation TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS aws_documentation_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS aws_architecture_file JSONB,
  ADD COLUMN IF NOT EXISTS aws_architecture_data_base64 TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS aws_evidence_file JSONB,
  ADD COLUMN IF NOT EXISTS aws_evidence_data_base64 TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS aws_integration_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS aws_review_notes TEXT NOT NULL DEFAULT '';
