BEGIN;

CREATE TABLE IF NOT EXISTS menini_operators (
  username text PRIMARY KEY,
  password_hash text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz
);

CREATE TABLE IF NOT EXISTS menini_operator_sessions (
  token_hash text PRIMARY KEY,
  username text NOT NULL REFERENCES menini_operators(username) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS menini_operator_sessions_expiry ON menini_operator_sessions(expires_at);

CREATE TABLE IF NOT EXISTS menini_chat_threads (
  patient_id bigint PRIMARY KEY,
  patient_name text NOT NULL DEFAULT '' CHECK (char_length(patient_name) <= 120),
  state text NOT NULL DEFAULT 'assistant' CHECK (state IN ('assistant', 'processing', 'waiting')),
  pending_message bigint,
  pending_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((state = 'processing') = (pending_message IS NOT NULL AND pending_until IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS menini_chat_threads_queue ON menini_chat_threads(state, updated_at DESC, patient_id);

CREATE TABLE IF NOT EXISTS menini_chat_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id bigint NOT NULL REFERENCES menini_chat_threads(patient_id) ON DELETE CASCADE,
  author text NOT NULL CHECK (author IN ('patient', 'assistant', 'operator')),
  operator_name text REFERENCES menini_operators(username),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 3000),
  request_id uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (patient_id, request_id)
);
CREATE INDEX IF NOT EXISTS menini_chat_messages_history ON menini_chat_messages(patient_id, id DESC);

CREATE TABLE IF NOT EXISTS menini_chat_knowledge (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  version integer NOT NULL DEFAULT 0,
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 20000),
  openai_file_id text,
  updated_by text REFERENCES menini_operators(username),
  updated_at timestamptz
);
INSERT INTO menini_chat_knowledge(singleton) VALUES (true) ON CONFLICT DO NOTHING;

COMMIT;
