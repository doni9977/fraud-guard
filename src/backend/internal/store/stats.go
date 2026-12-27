package store

import (
	"context"
	"encoding/json"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/doni9977/fraud-guard/src/backend/internal/policy"
)

// Group is the number of analyses with the same source, model version, probability and class.
type Group struct {
	Source         string
	Classification string
	ModelVersion   string
	PFraud         float64
	Thresholds     policy.Thresholds
	Count          int
}

// DayCount is the number of analyses of one class on one day (YYYY-MM-DD).
type DayCount struct {
	Date           string
	Classification string
	Count          int
}

// Model is a version registered by the ML service with the metrics measured on its test split.
type Model struct {
	Version      string
	Algorithm    string
	Thresholds   policy.Thresholds
	TestMetrics  json.RawMessage
	RegisteredAt time.Time
}

// ReportGroup is the number of reports in which users replaced Classification with CorrectLabel.
type ReportGroup struct {
	ModelVersion   string
	Classification string
	CorrectLabel   string
	Count          int
}

// Service is what only an administrator sees (UC-08).
type Service struct {
	Users             int
	ActiveConnections int
	Models            []Model
	Reports           []ReportGroup
}

type Report struct {
	ID           string
	CorrectLabel string
	Comment      *string
	CreatedAt    time.Time
	Analysis     Analysis // only the fields shown to the administrator
}

// visible selects the analyses of the owner, or all of them for the administrator dashboard.
const visible = ` ($4::boolean OR` + ownedBy + `) `

func (s *Store) GroupAnalyses(ctx context.Context, o Owner, all bool) ([]Group, error) {
	rows, err := s.pool.Query(ctx, `SELECT source, classification, model_version, p_fraud::float8,
			threshold_suspicious::float8, threshold_fraudulent::float8, count(*)::int
		FROM analyses JOIN model_versions ON version = model_version
		WHERE`+visible+`GROUP BY 1, 2, 3, 4, 5, 6`, o.SessionID, o.ConnectionID, o.UserID, all)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(r pgx.CollectableRow) (g Group, err error) {
		err = r.Scan(&g.Source, &g.Classification, &g.ModelVersion, &g.PFraud, &g.Thresholds.Suspicious,
			&g.Thresholds.Fraudulent, &g.Count)
		return g, err
	})
}

// CountDays returns the analyses since the given moment by day. The offset is the time zone of the viewer in
// minutes east of UTC: a message checked at 1 a.m. in Almaty belongs to that day and not to the previous one.
func (s *Store) CountDays(ctx context.Context, o Owner, all bool, since time.Time, offset int) ([]DayCount, error) {
	rows, err := s.pool.Query(ctx, `SELECT to_char(created_at AT TIME ZONE 'UTC' + make_interval(mins => $6), 'YYYY-MM-DD'),
			classification, count(*)::int
		FROM analyses WHERE created_at >= $5 AND`+visible+`GROUP BY 1, 2`,
		o.SessionID, o.ConnectionID, o.UserID, all, since, offset)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[DayCount])
}

func (s *Store) ServiceOverview(ctx context.Context) (Service, error) {
	var out Service
	if err := s.pool.QueryRow(ctx, `SELECT (SELECT count(*)::int FROM users),
		(SELECT count(*)::int FROM channel_connections WHERE status = 'active')`).Scan(&out.Users, &out.ActiveConnections); err != nil {
		return out, err
	}
	rows, err := s.pool.Query(ctx, `SELECT version, algorithm, threshold_suspicious::float8, threshold_fraudulent::float8,
		test_metrics, registered_at FROM model_versions ORDER BY registered_at DESC, version`)
	if err != nil {
		return out, err
	}
	if out.Models, err = pgx.CollectRows(rows, func(r pgx.CollectableRow) (m Model, err error) {
		err = r.Scan(&m.Version, &m.Algorithm, &m.Thresholds.Suspicious, &m.Thresholds.Fraudulent, &m.TestMetrics, &m.RegisteredAt)
		return m, err
	}); err != nil {
		return out, err
	}
	rows, err = s.pool.Query(ctx, `SELECT model_version, classification, correct_label, count(*)::int
		FROM feedback JOIN analyses ON analyses.id = analysis_id GROUP BY 1, 2, 3`)
	if err != nil {
		return out, err
	}
	out.Reports, err = pgx.CollectRows(rows, pgx.RowToStructByPos[ReportGroup])
	return out, err
}

// ListReports returns the reports of all users, newest first. It does not say who sent them.
func (s *Store) ListReports(ctx context.Context, limit, offset int) ([]Report, int, error) {
	var total int
	if err := s.pool.QueryRow(ctx, `SELECT count(*)::int FROM feedback`).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.pool.Query(ctx, `SELECT f.id::text, f.correct_label, f.comment, f.created_at,
			a.id::text, a.source, a.classification, a.p_fraud::float8, m.threshold_suspicious::float8,
			m.threshold_fraudulent::float8, a.model_version, a.language, a.language_supported, a.redacted_preview, a.created_at
		FROM feedback f JOIN analyses a ON a.id = f.analysis_id JOIN model_versions m ON m.version = a.model_version
		ORDER BY f.created_at DESC, f.id LIMIT $1 OFFSET $2`, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	items, err := pgx.CollectRows(rows, func(r pgx.CollectableRow) (x Report, err error) {
		a := &x.Analysis
		err = r.Scan(&x.ID, &x.CorrectLabel, &x.Comment, &x.CreatedAt, &a.ID, &a.Source, &a.Classification, &a.PFraud,
			&a.Thresholds.Suspicious, &a.Thresholds.Fraudulent, &a.ModelVersion, &a.Language, &a.LanguageSupported,
			&a.Preview, &a.CreatedAt)
		return x, err
	})
	return items, total, err
}
