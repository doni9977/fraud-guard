-- Schema from diagrams/source/er-diagram.md. The raw message text is never stored (NFR-6).

CREATE TABLE model_versions (
    version              varchar(100) PRIMARY KEY,
    algorithm            varchar(100) NOT NULL,
    threshold_suspicious numeric(5,4) NOT NULL CHECK (threshold_suspicious BETWEEN 0 AND 1),
    threshold_fraudulent numeric(5,4) NOT NULL CHECK (threshold_fraudulent BETWEEN 0 AND 1),
    test_metrics         jsonb,
    registered_at        timestamptz NOT NULL DEFAULT now(),
    CHECK (threshold_suspicious <= threshold_fraudulent)
);

CREATE TABLE channel_connections (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_type varchar(16) NOT NULL CHECK (channel_type IN ('telegram', 'sms')),
    name         varchar(100) NOT NULL,
    api_key_hash char(64) NOT NULL UNIQUE,
    status       varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
    created_at   timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz
);

CREATE TABLE analyses (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source                varchar(16) NOT NULL CHECK (source IN ('web', 'telegram', 'sms')),
    external_msg_id       varchar(128),
    channel_connection_id uuid REFERENCES channel_connections (id),
    session_id            uuid,
    model_version         varchar(100) NOT NULL REFERENCES model_versions (version),
    p_fraud               numeric(5,4) NOT NULL CHECK (p_fraud BETWEEN 0 AND 1),
    classification        varchar(16) NOT NULL CHECK (classification IN ('safe', 'suspicious', 'fraudulent')),
    indicators            jsonb NOT NULL DEFAULT '[]',
    top_terms             jsonb NOT NULL DEFAULT '[]',
    language              varchar(8),
    language_supported    boolean NOT NULL,
    message_hash          char(64) NOT NULL,
    redacted_preview      varchar(100) NOT NULL,
    processing_time_ms    integer NOT NULL,
    received_at           timestamptz,
    created_at            timestamptz NOT NULL DEFAULT now(),
    CHECK ((source = 'web') = (channel_connection_id IS NULL)),
    CHECK ((source = 'web') = (external_msg_id IS NULL)),
    -- Idempotent delivery. Scoped to the connection: two phones may use the same SMS identifier.
    UNIQUE (channel_connection_id, external_msg_id)
);
CREATE INDEX analyses_session_idx ON analyses (session_id, created_at DESC) WHERE session_id IS NOT NULL;
CREATE INDEX analyses_connection_idx ON analyses (channel_connection_id, created_at DESC)
    WHERE channel_connection_id IS NOT NULL;

-- One current report per analysis; a new report replaces the previous one.
CREATE TABLE feedback (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_id   uuid NOT NULL UNIQUE REFERENCES analyses (id) ON DELETE CASCADE,
    correct_label varchar(16) NOT NULL CHECK (correct_label IN ('safe', 'suspicious', 'fraudulent')),
    comment       varchar(500),
    created_at    timestamptz NOT NULL DEFAULT now()
);
