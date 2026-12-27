// Package store keeps analyses, model versions, channel connections and feedback in PostgreSQL.
package store

import (
	"context"
	"crypto/rand"
	"embed"
	"encoding/base64"
	"errors"
	"fmt"
	"io/fs"
	"sort"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/doni9977/fraud-guard/src/backend/internal/mlclient"
	"github.com/doni9977/fraud-guard/src/backend/internal/policy"
	"github.com/doni9977/fraud-guard/src/backend/internal/redact"
)

//go:embed migrations/*.sql
var migrations embed.FS

var ErrNotFound = errors.New("not found")

const migrationLock = 727001 // any constant: two instances must not migrate at the same time

type Analysis struct {
	ID                string
	Source            string
	ExternalID        *string
	ConnectionID      *string
	SessionID         *string
	ModelVersion      string
	PFraud            float64
	Thresholds        policy.Thresholds // of ModelVersion, read only
	Classification    string
	Indicators        []mlclient.Indicator
	TopTerms          []mlclient.Term
	Language          *string
	LanguageSupported bool
	MessageHash       string
	Preview           string
	ProcessingTimeMS  int
	ReceivedAt        *time.Time
	CreatedAt         time.Time
}

// Owner limits access to analyses: a browser session or a channel connection, never both.
type Owner struct {
	SessionID    string
	ConnectionID string
}

type Connection struct {
	ID          string
	ChannelType string
	Name        string
}

type Store struct{ pool *pgxpool.Pool }

func Open(ctx context.Context, url string) (*Store, error) {
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		return nil, err
	}
	s := &Store{pool}
	if err := s.Ping(ctx); err != nil {
		pool.Close()
		return nil, err
	}
	return s, nil
}

func (s *Store) Close()                         { s.pool.Close() }
func (s *Store) Ping(ctx context.Context) error { return s.pool.Ping(ctx) }

// Migrate applies the embedded SQL files that have not been applied yet, all in one transaction.
func (s *Store) Migrate(ctx context.Context) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock($1)`, migrationLock); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `CREATE TABLE IF NOT EXISTS schema_migrations (
			name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`); err != nil {
			return err
		}
		files, err := fs.Glob(migrations, "migrations/*.sql")
		if err != nil {
			return err
		}
		sort.Strings(files)
		for _, f := range files {
			tag, err := tx.Exec(ctx, `INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT DO NOTHING`, f)
			if err != nil {
				return err
			}
			if tag.RowsAffected() == 0 {
				continue
			}
			sql, err := migrations.ReadFile(f)
			if err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, string(sql)); err != nil {
				return fmt.Errorf("%s: %w", f, err)
			}
		}
		return nil
	})
}

// SaveModel registers a model version. The thresholds of a known version are never changed, so stored
// analyses stay reproducible; the stored thresholds are returned.
func (s *Store) SaveModel(ctx context.Context, m mlclient.Model) (policy.Thresholds, error) {
	var t policy.Thresholds
	var metrics any
	if len(m.TestMetrics) > 0 && string(m.TestMetrics) != "null" {
		metrics = string(m.TestMetrics)
	}
	if _, err := s.pool.Exec(ctx, `
		INSERT INTO model_versions (version, algorithm, threshold_suspicious, threshold_fraudulent, test_metrics)
		VALUES ($1, $2, $3, $4, $5::jsonb) ON CONFLICT (version) DO NOTHING`,
		m.Version, m.Algorithm, m.Thresholds.Suspicious, m.Thresholds.Fraudulent, metrics); err != nil {
		return t, err
	}
	err := s.pool.QueryRow(ctx, `SELECT threshold_suspicious::float8, threshold_fraudulent::float8
		FROM model_versions WHERE version = $1`, m.Version).Scan(&t.Suspicious, &t.Fraudulent)
	return t, err
}

const columns = `id::text, source, external_msg_id, channel_connection_id::text, session_id::text, model_version,
	p_fraud::float8, classification, indicators, top_terms, language, language_supported, message_hash,
	redacted_preview, processing_time_ms, received_at, created_at,
	(SELECT threshold_suspicious::float8 FROM model_versions WHERE version = analyses.model_version),
	(SELECT threshold_fraudulent::float8 FROM model_versions WHERE version = analyses.model_version)`

func scan(row pgx.Row) (Analysis, error) {
	var a Analysis
	err := row.Scan(&a.ID, &a.Source, &a.ExternalID, &a.ConnectionID, &a.SessionID, &a.ModelVersion, &a.PFraud,
		&a.Classification, &a.Indicators, &a.TopTerms, &a.Language, &a.LanguageSupported, &a.MessageHash,
		&a.Preview, &a.ProcessingTimeMS, &a.ReceivedAt, &a.CreatedAt,
		&a.Thresholds.Suspicious, &a.Thresholds.Fraudulent)
	if errors.Is(err, pgx.ErrNoRows) {
		err = ErrNotFound
	}
	return a, err
}

// SaveAnalysis stores a new analysis. For a repeated channel delivery it returns the first one and duplicate = true,
// also when two deliveries arrive at the same moment.
func (s *Store) SaveAnalysis(ctx context.Context, a Analysis) (saved Analysis, duplicate bool, err error) {
	saved, err = scan(s.pool.QueryRow(ctx, `
		INSERT INTO analyses (source, external_msg_id, channel_connection_id, session_id, model_version, p_fraud,
			classification, indicators, top_terms, language, language_supported, message_hash, redacted_preview,
			processing_time_ms, received_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
		ON CONFLICT (channel_connection_id, external_msg_id) DO NOTHING
		RETURNING `+columns,
		a.Source, a.ExternalID, a.ConnectionID, a.SessionID, a.ModelVersion, a.PFraud, a.Classification,
		a.Indicators, a.TopTerms, a.Language, a.LanguageSupported, a.MessageHash, a.Preview, a.ProcessingTimeMS,
		a.ReceivedAt))
	if errors.Is(err, ErrNotFound) && a.ConnectionID != nil && a.ExternalID != nil {
		saved, err = s.FindDelivery(ctx, *a.ConnectionID, *a.ExternalID)
		return saved, true, err
	}
	return saved, false, err
}

func (s *Store) FindDelivery(ctx context.Context, connectionID, externalID string) (Analysis, error) {
	return scan(s.pool.QueryRow(ctx, `SELECT `+columns+` FROM analyses
		WHERE channel_connection_id = $1 AND external_msg_id = $2`, connectionID, externalID))
}

const ownedBy = ` (session_id = NULLIF($1, '')::uuid OR channel_connection_id = NULLIF($2, '')::uuid) `

func (s *Store) ListAnalyses(ctx context.Context, o Owner, limit, offset int) ([]Analysis, int, error) {
	var total int
	if err := s.pool.QueryRow(ctx, `SELECT count(*) FROM analyses WHERE`+ownedBy, o.SessionID, o.ConnectionID).
		Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.pool.Query(ctx, `SELECT `+columns+` FROM analyses WHERE`+ownedBy+
		`ORDER BY created_at DESC, id LIMIT $3 OFFSET $4`, o.SessionID, o.ConnectionID, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	items, err := pgx.CollectRows(rows, func(r pgx.CollectableRow) (Analysis, error) { return scan(r) })
	return items, total, err
}

func (s *Store) DeleteAnalyses(ctx context.Context, o Owner) (int64, error) {
	tag, err := s.pool.Exec(ctx, `DELETE FROM analyses WHERE`+ownedBy, o.SessionID, o.ConnectionID)
	return tag.RowsAffected(), err
}

// SaveFeedback records the corrected label; ErrNotFound when the analysis does not exist or belongs to someone else.
func (s *Store) SaveFeedback(ctx context.Context, o Owner, analysisID, label string, comment *string) error {
	tag, err := s.pool.Exec(ctx, `
		INSERT INTO feedback (analysis_id, correct_label, comment)
		SELECT id, $4, $5 FROM analyses WHERE id = $3 AND`+ownedBy+`
		ON CONFLICT (analysis_id) DO UPDATE
		SET correct_label = EXCLUDED.correct_label, comment = EXCLUDED.comment, created_at = now()`,
		o.SessionID, o.ConnectionID, analysisID, label, comment)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}

// CreateConnection registers an adapter and returns its API key. Only the hash is stored, so the key is shown once.
func (s *Store) CreateConnection(ctx context.Context, channelType, name string) (Connection, string, error) {
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return Connection{}, "", err
	}
	key := "fg_" + base64.RawURLEncoding.EncodeToString(raw)
	c := Connection{ChannelType: channelType, Name: name}
	err := s.pool.QueryRow(ctx, `INSERT INTO channel_connections (channel_type, name, api_key_hash)
		VALUES ($1, $2, $3) RETURNING id::text`, channelType, name, redact.Hash(key)).Scan(&c.ID)
	return c, key, err
}

func (s *Store) RevokeConnection(ctx context.Context, id string) error {
	tag, err := s.pool.Exec(ctx, `UPDATE channel_connections SET status = 'revoked' WHERE id::text = $1`, id)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}

// Authenticate finds the active connection of an API key and records its activity.
func (s *Store) Authenticate(ctx context.Context, key string) (Connection, error) {
	var c Connection
	err := s.pool.QueryRow(ctx, `UPDATE channel_connections SET last_seen_at = now()
		WHERE api_key_hash = $1 AND status = 'active' RETURNING id::text, channel_type, name`, redact.Hash(key)).
		Scan(&c.ID, &c.ChannelType, &c.Name)
	if errors.Is(err, pgx.ErrNoRows) {
		err = ErrNotFound
	}
	return c, err
}
