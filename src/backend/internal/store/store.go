// Package store keeps analyses, accounts, model versions, channel connections and feedback in PostgreSQL.
package store

import (
	"context"
	"embed"
	"errors"
	"fmt"
	"io/fs"
	"sort"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/doni9977/fraud-guard/src/backend/internal/mlclient"
	"github.com/doni9977/fraud-guard/src/backend/internal/policy"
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
	UserID            *string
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

// Owner limits access to analyses. Exactly one field is set: a browser session, a channel connection or an account.
type Owner struct {
	SessionID    string
	ConnectionID string
	UserID       string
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

// Superuser tells whether the backend is connected as an administrator of the database, which it does not need.
func (s *Store) Superuser(ctx context.Context) (super bool, err error) {
	err = s.pool.QueryRow(ctx, `SELECT rolsuper FROM pg_roles WHERE rolname = current_user`).Scan(&super)
	return super, err
}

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

const columns = `id::text, source, external_msg_id, channel_connection_id::text, session_id::text, user_id::text, model_version,
	p_fraud::float8, classification, indicators, top_terms, language, language_supported, message_hash,
	redacted_preview, processing_time_ms, received_at, created_at,
	(SELECT threshold_suspicious::float8 FROM model_versions WHERE version = analyses.model_version),
	(SELECT threshold_fraudulent::float8 FROM model_versions WHERE version = analyses.model_version)`

func scan(row pgx.Row) (Analysis, error) {
	var a Analysis
	err := row.Scan(&a.ID, &a.Source, &a.ExternalID, &a.ConnectionID, &a.SessionID, &a.UserID, &a.ModelVersion, &a.PFraud,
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
			processing_time_ms, received_at, user_id)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
		ON CONFLICT (channel_connection_id, external_msg_id) DO NOTHING
		RETURNING `+columns,
		a.Source, a.ExternalID, a.ConnectionID, a.SessionID, a.ModelVersion, a.PFraud, a.Classification,
		a.Indicators, a.TopTerms, a.Language, a.LanguageSupported, a.MessageHash, a.Preview, a.ProcessingTimeMS,
		a.ReceivedAt, a.UserID))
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

const ownedBy = ` (session_id = NULLIF($1, '')::uuid OR channel_connection_id = NULLIF($2, '')::uuid
	OR user_id = NULLIF($3, '')::uuid) `

// Filter narrows the history. Empty fields match everything.
type Filter struct {
	Classification string
	Source         string
	Text           string     // a part of the masked preview in upper or lower case
	From, To       *time.Time // created at or after From and before To
}

// matching is the SQL condition for a Filter. A database with the locale C, such as the one created by
// scripts/dev.ps1, knows the case of Latin letters only, so the collation for Russian and Kazakh is explicit.
const matching = ` AND ($4 = '' OR classification = $4) AND ($5 = '' OR source = $5)
	AND ($6 = '' OR position(lower($6 COLLATE "und-x-icu") IN lower(redacted_preview COLLATE "und-x-icu")) > 0)
	AND ($7::timestamptz IS NULL OR created_at >= $7) AND ($8::timestamptz IS NULL OR created_at < $8) `

// ListAnalyses returns one page, newest first, and the number of all analyses that match.
func (s *Store) ListAnalyses(ctx context.Context, o Owner, f Filter, limit, offset int) ([]Analysis, int, error) {
	args := []any{o.SessionID, o.ConnectionID, o.UserID, f.Classification, f.Source, f.Text, f.From, f.To}
	var total int
	if err := s.pool.QueryRow(ctx, `SELECT count(*) FROM analyses WHERE`+ownedBy+matching, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.pool.Query(ctx, `SELECT `+columns+` FROM analyses WHERE`+ownedBy+matching+
		`ORDER BY created_at DESC, id LIMIT $9 OFFSET $10`, append(args, limit, offset)...)
	if err != nil {
		return nil, 0, err
	}
	items, err := pgx.CollectRows(rows, func(r pgx.CollectableRow) (Analysis, error) { return scan(r) })
	return items, total, err
}

func (s *Store) GetAnalysis(ctx context.Context, o Owner, id string) (Analysis, error) {
	return scan(s.pool.QueryRow(ctx, `SELECT `+columns+` FROM analyses WHERE id = $4 AND`+ownedBy,
		o.SessionID, o.ConnectionID, o.UserID, id))
}

func (s *Store) DeleteAnalysis(ctx context.Context, o Owner, id string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM analyses WHERE id = $4 AND`+ownedBy, o.SessionID, o.ConnectionID, o.UserID, id)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}

func (s *Store) DeleteAnalyses(ctx context.Context, o Owner) (int64, error) {
	tag, err := s.pool.Exec(ctx, `DELETE FROM analyses WHERE`+ownedBy, o.SessionID, o.ConnectionID, o.UserID)
	return tag.RowsAffected(), err
}

// SaveFeedback records the corrected label; ErrNotFound when the analysis does not exist or belongs to someone else.
func (s *Store) SaveFeedback(ctx context.Context, o Owner, analysisID, label string, comment *string) error {
	tag, err := s.pool.Exec(ctx, `
		INSERT INTO feedback (analysis_id, user_id, correct_label, comment)
		SELECT id, NULLIF($3, '')::uuid, $5, $6 FROM analyses WHERE id = $4 AND`+ownedBy+`
		ON CONFLICT (analysis_id) DO UPDATE SET user_id = EXCLUDED.user_id, correct_label = EXCLUDED.correct_label,
			comment = EXCLUDED.comment, created_at = now()`,
		o.SessionID, o.ConnectionID, o.UserID, analysisID, label, comment)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}
