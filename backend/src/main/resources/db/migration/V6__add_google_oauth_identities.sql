SET search_path TO aitutor, public;

CREATE TABLE auth_identities (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider VARCHAR(20) NOT NULL CHECK (provider IN ('GOOGLE')),
  provider_user_id VARCHAR(255) NOT NULL,
  provider_email VARCHAR(320) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, provider_user_id)
);
CREATE INDEX idx_auth_identities_user_id ON auth_identities(user_id);

CREATE TABLE oauth_registration_states (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  state_token_hash VARCHAR(128) NOT NULL UNIQUE,
  provider VARCHAR(20) NOT NULL CHECK (provider IN ('GOOGLE')),
  provider_user_id VARCHAR(255) NOT NULL,
  provider_email VARCHAR(320) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_oauth_registration_states_active
  ON oauth_registration_states(state_token_hash, expires_at)
  WHERE used_at IS NULL;
