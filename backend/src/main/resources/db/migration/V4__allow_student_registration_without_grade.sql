-- Phase 1.2A registration collects identity and credentials only.
-- A student's grade is selected during the later learning-profile onboarding flow.
ALTER TABLE aitutor.users DROP CONSTRAINT IF EXISTS users_check;
