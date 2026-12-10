SET search_path TO aitutor, public;

-- UC-28: Versioned AI Tutor configuration (immutable history + atomic active pointer)
CREATE TABLE IF NOT EXISTS ai_tutor_config_versions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  version_number INT NOT NULL UNIQUE CHECK (version_number >= 1),
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  disable_mode VARCHAR(20) NOT NULL DEFAULT 'NORMAL_DISABLE'
    CHECK (disable_mode IN ('NONE', 'NORMAL_DISABLE', 'EMERGENCY_DISABLE')),
  allowed_grade_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  allowed_topic_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  allowed_skill_codes JSONB NOT NULL DEFAULT '["NUM-01"]'::jsonb,
  max_support_level SMALLINT NOT NULL DEFAULT 3 CHECK (max_support_level BETWEEN 1 AND 3),
  allowed_strategies JSONB NOT NULL DEFAULT '["DIAGNOSTIC_QUESTION","GUIDING_QUESTION","FOCUSED_HINT","STEP_BY_STEP_SCAFFOLDING","CONCEPTUAL_EXPLANATION"]'::jsonb,
  max_turns_per_attempt INT NOT NULL DEFAULT 6 CHECK (max_turns_per_attempt BETWEEN 1 AND 20),
  max_student_message_chars INT NOT NULL DEFAULT 300 CHECK (max_student_message_chars BETWEEN 50 AND 1000),
  timeout_ms INT NOT NULL DEFAULT 8000 CHECK (timeout_ms BETWEEN 1000 AND 30000),
  allow_approved_hint_fallback BOOLEAN NOT NULL DEFAULT TRUE,
  change_summary TEXT,
  updated_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_tutor_active_config (
  singleton_key BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton_key = TRUE),
  active_version_id BIGINT NOT NULL REFERENCES ai_tutor_config_versions(id),
  emergency_disabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by BIGINT REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed initial safe default configuration (AI disabled, Grade 1, NUM-01)
INSERT INTO ai_tutor_config_versions (
  version_number,
  enabled,
  disable_mode,
  allowed_grade_ids,
  allowed_topic_ids,
  allowed_skill_codes,
  max_support_level,
  allowed_strategies,
  max_turns_per_attempt,
  max_student_message_chars,
  timeout_ms,
  allow_approved_hint_fallback,
  change_summary
)
SELECT
  1,
  FALSE,
  'NORMAL_DISABLE',
  COALESCE((SELECT jsonb_agg(id) FROM grades WHERE grade_number = 1), '[]'::jsonb),
  '[]'::jsonb,
  '["NUM-01"]'::jsonb,
  3,
  '["DIAGNOSTIC_QUESTION","GUIDING_QUESTION","FOCUSED_HINT","STEP_BY_STEP_SCAFFOLDING","CONCEPTUAL_EXPLANATION"]'::jsonb,
  6,
  300,
  8000,
  TRUE,
  'Cấu hình mặc định khởi tạo hệ thống (AI tắt, phạm vi Toán lớp 1 - NUM-01)'
WHERE NOT EXISTS (SELECT 1 FROM ai_tutor_config_versions WHERE version_number = 1);

INSERT INTO ai_tutor_active_config (singleton_key, active_version_id, emergency_disabled)
SELECT TRUE, v.id, FALSE
FROM ai_tutor_config_versions v
WHERE v.version_number = 1
ON CONFLICT (singleton_key) DO NOTHING;

-- UC-07: Practice-only AI Tutor sessions & multi-turn interactions
CREATE TABLE IF NOT EXISTS ai_tutor_sessions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  attempt_id BIGINT NOT NULL UNIQUE REFERENCES attempts(id) ON DELETE CASCADE,
  student_id BIGINT NOT NULL REFERENCES users(id),
  exercise_version_id BIGINT NOT NULL REFERENCES exercise_versions(id),
  skill_id BIGINT REFERENCES skills(id),
  config_version_id BIGINT NOT NULL REFERENCES ai_tutor_config_versions(id),
  status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ENDED')),
  current_support_level SMALLINT NOT NULL DEFAULT 0 CHECK (current_support_level BETWEEN 0 AND 3),
  turn_count INT NOT NULL DEFAULT 0 CHECK (turn_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS ai_tutor_interactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id BIGINT NOT NULL REFERENCES ai_tutor_sessions(id) ON DELETE CASCADE,
  turn_number INT NOT NULL CHECK (turn_number >= 1),
  role VARCHAR(16) NOT NULL CHECK (role IN ('STUDENT', 'AI_TUTOR', 'SYSTEM')),
  request_type VARCHAR(24) CHECK (request_type IN ('HINT_REQUEST', 'STUDENT_REPLY', 'NEXT_STEP', 'END_SESSION')),
  response_type VARCHAR(32),
  support_level SMALLINT CHECK (support_level IS NULL OR support_level BETWEEN 1 AND 3),
  message TEXT NOT NULL,
  outcome VARCHAR(32) CHECK (outcome IN (
    'STUDENT_INPUT', 'AI_HINT_GENERATED', 'APPROVED_HINT_FALLBACK',
    'AI_UNAVAILABLE', 'SAFETY_BLOCKED', 'OUT_OF_SCOPE'
  )),
  prompt_version VARCHAR(40),
  config_version_id BIGINT REFERENCES ai_tutor_config_versions(id),
  provider_model VARCHAR(80),
  latency_ms INT CHECK (latency_ms IS NULL OR latency_ms >= 0),
  token_usage JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_tutor_sessions_student
  ON ai_tutor_sessions(student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_tutor_interactions_session
  ON ai_tutor_interactions(session_id, turn_number, id);
