package store

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/doni9977/fraud-guard/src/backend/internal/redact"
)

// MaxConnections is the number of active sources of one account.
const MaxConnections = 10

var ErrLimit = errors.New("limit reached")

// Connection is one Telegram bot or SMS app that may submit messages with its API key (UC-10).
type Connection struct {
	ID          string
	ChannelType string
	Name        string
	Status      string  // active or revoked
	UserID      *string // nil: created on the command line, belongs to the service
	CreatedAt   time.Time
	LastSeenAt  *time.Time
	Messages    int
}

const connectionColumns = `id::text, channel_type, name, status, user_id::text, created_at, last_seen_at,
	(SELECT count(*)::int FROM analyses WHERE channel_connection_id = channel_connections.id)`

func scanConnection(row pgx.Row) (Connection, error) {
	var c Connection
	err := row.Scan(&c.ID, &c.ChannelType, &c.Name, &c.Status, &c.UserID, &c.CreatedAt, &c.LastSeenAt, &c.Messages)
	if errors.Is(err, pgx.ErrNoRows) {
		err = ErrNotFound
	}
	return c, err
}

// CreateConnection registers an adapter and returns its API key. Only the hash is stored, so the key is shown once.
// userID is nil for connections of the service itself.
func (s *Store) CreateConnection(ctx context.Context, userID *string, channelType, name string) (Connection, string, error) {
	raw := make([]byte, 32)
	_, _ = rand.Read(raw) // never fails, see crypto/rand
	key := "fg_" + base64.RawURLEncoding.EncodeToString(raw)
	c, err := scanConnection(s.pool.QueryRow(ctx, `INSERT INTO channel_connections (user_id, channel_type, name, api_key_hash)
		SELECT $1::uuid, $2::varchar, $3::varchar, $4::char(64) WHERE $1::uuid IS NULL
			OR (SELECT count(*) FROM channel_connections WHERE user_id = $1::uuid AND status = 'active') < $5
		RETURNING `+connectionColumns, userID, channelType, name, redact.Hash(key), MaxConnections))
	if errors.Is(err, ErrNotFound) {
		return c, "", ErrLimit
	}
	return c, key, err
}

func (s *Store) ListConnections(ctx context.Context, userID string) ([]Connection, error) {
	rows, err := s.pool.Query(ctx, `SELECT `+connectionColumns+` FROM channel_connections WHERE user_id = $1
		ORDER BY status, created_at DESC`, userID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(r pgx.CollectableRow) (Connection, error) { return scanConnection(r) })
}

func (s *Store) RenameConnection(ctx context.Context, userID, id, name string) (Connection, error) {
	return scanConnection(s.pool.QueryRow(ctx, `UPDATE channel_connections SET name = $3 WHERE id = $2 AND user_id = $1
		RETURNING `+connectionColumns, userID, id, name))
}

// RevokeOwnConnection makes the API key of a connection of this account invalid. Its analyses stay in the history.
func (s *Store) RevokeOwnConnection(ctx context.Context, userID, id string) (Connection, error) {
	return scanConnection(s.pool.QueryRow(ctx, `UPDATE channel_connections SET status = 'revoked' WHERE id = $2 AND user_id = $1
		RETURNING `+connectionColumns, userID, id))
}

// RevokeConnection revokes any connection; only for the command line.
func (s *Store) RevokeConnection(ctx context.Context, id string) error {
	tag, err := s.pool.Exec(ctx, `UPDATE channel_connections SET status = 'revoked' WHERE id::text = $1`, id)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}

// Authenticate finds the active connection of an API key and records its activity.
func (s *Store) Authenticate(ctx context.Context, key string) (Connection, error) {
	c := Connection{Status: "active"}
	err := s.pool.QueryRow(ctx, `UPDATE channel_connections SET last_seen_at = now()
		WHERE api_key_hash = $1 AND status = 'active' RETURNING id::text, channel_type, name, user_id::text`, redact.Hash(key)).
		Scan(&c.ID, &c.ChannelType, &c.Name, &c.UserID)
	if errors.Is(err, pgx.ErrNoRows) {
		err = ErrNotFound
	}
	return c, err
}
