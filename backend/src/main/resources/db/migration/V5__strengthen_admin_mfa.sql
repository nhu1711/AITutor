SET search_path TO aitutor, public;

ALTER TABLE admin_mfa_credentials
  ADD COLUMN last_totp_counter BIGINT,
  ADD COLUMN bootstrap_created_at TIMESTAMPTZ;

CREATE UNIQUE INDEX ux_single_admin_bootstrap
  ON users ((role))
  WHERE role = 'ADMIN';
