-- User accounts (FR-06, ADR-006). Only additions: existing analyses, connections and reports stay as they are.

CREATE TABLE users (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email         varchar(254) NOT NULL UNIQUE CHECK (email = lower(email)),
    password_hash varchar(255) NOT NULL, -- Argon2id with its own salt, never the password itself
    name          varchar(80) NOT NULL DEFAULT '',
    role          varchar(16) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at    timestamptz NOT NULL DEFAULT now()
);

-- One row per signed-in browser. Deleting it signs that browser out at once.
CREATE TABLE user_sessions (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);
CREATE INDEX user_sessions_user_idx ON user_sessions (user_id);

-- A refresh token works once. Used ones are kept until the session ends: a second use means a stolen token.
CREATE TABLE refresh_tokens (
    token_hash char(64) PRIMARY KEY,
    session_id uuid NOT NULL REFERENCES user_sessions (id) ON DELETE CASCADE,
    used_at    timestamptz
);
CREATE INDEX refresh_tokens_session_idx ON refresh_tokens (session_id);

CREATE TABLE password_resets (
    token_hash char(64) PRIMARY KEY,
    user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);
CREATE INDEX password_resets_user_idx ON password_resets (user_id);

ALTER TABLE analyses ADD COLUMN user_id uuid REFERENCES users (id);
ALTER TABLE channel_connections ADD COLUMN user_id uuid REFERENCES users (id);
ALTER TABLE feedback ADD COLUMN user_id uuid REFERENCES users (id) ON DELETE SET NULL;
CREATE INDEX analyses_user_idx ON analyses (user_id, created_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX analyses_created_idx ON analyses (created_at); -- trend on the administrator dashboard
CREATE INDEX channel_connections_user_idx ON channel_connections (user_id) WHERE user_id IS NOT NULL;
