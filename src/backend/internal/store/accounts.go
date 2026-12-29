package store

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

const (
	RoleUser  = "user"
	RoleAdmin = "admin"
)

var (
	ErrTaken  = errors.New("already taken")
	ErrReused = errors.New("a refresh token was used twice")
)

type User struct {
	ID           string
	Email        string // in lower case
	Name         string
	Role         string
	PasswordHash string
	CreatedAt    time.Time
}

const userColumns = `users.id::text, users.email, users.name, users.role, users.password_hash, users.created_at`

func (u *User) fields() []any {
	return []any{&u.ID, &u.Email, &u.Name, &u.Role, &u.PasswordHash, &u.CreatedAt}
}

func scanUser(row pgx.Row) (User, error) {
	var u User
	err := row.Scan(u.fields()...)
	var pg *pgconn.PgError
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		err = ErrNotFound
	case errors.As(err, &pg) && pg.Code == "23505": // unique violation, only the e-mail is unique
		err = ErrTaken
	}
	return u, err
}

func (s *Store) CreateUser(ctx context.Context, email, name, passwordHash string) (User, error) {
	return scanUser(s.pool.QueryRow(ctx, `INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3)
		RETURNING `+userColumns, email, name, passwordHash))
}

func (s *Store) UserByEmail(ctx context.Context, email string) (User, error) {
	return scanUser(s.pool.QueryRow(ctx, `SELECT `+userColumns+` FROM users WHERE email = $1`, email))
}

// UpdateUser changes the profile. A new e-mail cancels the reset links sent to the old one.
func (s *Store) UpdateUser(ctx context.Context, userID, email, name string) (u User, err error) {
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `DELETE FROM password_resets USING users
			WHERE users.id = user_id AND user_id = $1 AND email <> $2`, userID, email); err != nil {
			return err
		}
		u, err = scanUser(tx.QueryRow(ctx, `UPDATE users SET email = $2, name = $3 WHERE id = $1 RETURNING `+userColumns,
			userID, email, name))
		return err
	})
	return u, err
}

func (s *Store) SetRole(ctx context.Context, email, role string) error {
	tag, err := s.pool.Exec(ctx, `UPDATE users SET role = $2 WHERE email = $1`, email, role)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}

// DeleteUser removes the account with everything that belongs to it.
func (s *Store) DeleteUser(ctx context.Context, userID string) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		for _, sql := range []string{
			`SELECT 1 FROM users WHERE id = $1 FOR UPDATE`, // nothing can be added to the account from now on
			`DELETE FROM analyses WHERE user_id = $1
				OR channel_connection_id IN (SELECT id FROM channel_connections WHERE user_id = $1)`,
			`DELETE FROM channel_connections WHERE user_id = $1`,
			`DELETE FROM users WHERE id = $1`, // sessions and reset links are removed by the foreign keys
		} {
			if _, err := tx.Exec(ctx, sql, userID); err != nil {
				return err
			}
		}
		return nil
	})
}

// StartSession signs the user in on one more browser. The refresh token itself is not stored, only its hash.
func (s *Store) StartSession(ctx context.Context, userID, tokenHash string, ttl time.Duration) (session string, err error) {
	if _, err := s.pool.Exec(ctx, `DELETE FROM user_sessions WHERE expires_at < now()`); err != nil {
		return "", err
	}
	err = s.pool.QueryRow(ctx, `
		WITH session AS (INSERT INTO user_sessions (user_id, expires_at) VALUES ($1, now() + $3::interval) RETURNING id)
		INSERT INTO refresh_tokens (session_id, token_hash) SELECT id, $2 FROM session RETURNING session_id::text`,
		userID, tokenHash, ttl).Scan(&session)
	return session, err
}

// RotateToken exchanges a refresh token for a new one. Two tabs may send the same token at the same moment, so it
// is accepted again during the grace period. A later second use means that the token was stolen: the session is
// ended for both the thief and the owner, and ErrReused is returned.
func (s *Store) RotateToken(ctx context.Context, oldHash, newHash string, ttl, grace time.Duration) (u User, session string, err error) {
	reused := false
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if err := tx.QueryRow(ctx, `SELECT s.id::text, COALESCE(r.used_at < now() - $2::interval, false), `+userColumns+`
			FROM refresh_tokens r JOIN user_sessions s ON s.id = r.session_id JOIN users ON users.id = s.user_id
			WHERE r.token_hash = $1 AND s.expires_at > now() FOR UPDATE OF s`, oldHash, grace).
			Scan(append([]any{&session, &reused}, u.fields()...)...); err != nil {
			return err
		}
		if reused {
			_, err := tx.Exec(ctx, `DELETE FROM user_sessions WHERE id = $1`, session)
			return err
		}
		if _, err := tx.Exec(ctx, `UPDATE refresh_tokens SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL`,
			oldHash); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `INSERT INTO refresh_tokens (session_id, token_hash) VALUES ($1, $2)`,
			session, newHash); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `UPDATE user_sessions SET expires_at = now() + $2::interval WHERE id = $1`, session, ttl)
		return err
	})
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		err = ErrNotFound
	case err == nil && reused:
		err = ErrReused
	}
	return u, session, err
}

// SessionUser returns the account of a session that is still open. It is read on every request, so signing out, a
// new password or another role work at once and not only when the access token expires.
func (s *Store) SessionUser(ctx context.Context, session, userID string) (User, error) {
	return scanUser(s.pool.QueryRow(ctx, `SELECT `+userColumns+` FROM user_sessions s JOIN users ON users.id = s.user_id
		WHERE s.id = $1 AND s.user_id = $2 AND s.expires_at > now()`, session, userID))
}

// EndSession signs one browser out. It is found by its id or by its refresh token.
func (s *Store) EndSession(ctx context.Context, session, tokenHash string) error {
	_, err := s.pool.Exec(ctx, `DELETE FROM user_sessions WHERE id = NULLIF($1, '')::uuid
		OR id = (SELECT session_id FROM refresh_tokens WHERE token_hash = $2)`, session, tokenHash)
	return err
}

// SetPassword also signs out all other browsers and cancels the reset links.
func (s *Store) SetPassword(ctx context.Context, userID, passwordHash, keepSession string) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		return setPassword(ctx, tx, userID, passwordHash, keepSession)
	})
}

func setPassword(ctx context.Context, tx pgx.Tx, userID, passwordHash, keepSession string) error {
	if _, err := tx.Exec(ctx, `UPDATE users SET password_hash = $2 WHERE id = $1`, userID, passwordHash); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM user_sessions WHERE user_id = $1 AND id::text <> $2`, userID, keepSession); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `DELETE FROM password_resets WHERE user_id = $1`, userID)
	return err
}

// CreateReset stores the hash of a reset token; ErrNotFound when there is no such account.
func (s *Store) CreateReset(ctx context.Context, email, tokenHash string, ttl time.Duration) error {
	if _, err := s.pool.Exec(ctx, `DELETE FROM password_resets WHERE expires_at < now()`); err != nil {
		return err
	}
	tag, err := s.pool.Exec(ctx, `INSERT INTO password_resets (token_hash, user_id, expires_at)
		SELECT $2, id, now() + $3::interval FROM users WHERE email = $1`, email, tokenHash, ttl)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}

// ResetPassword uses up a reset token and returns the id of its account; ErrNotFound when the token is unknown,
// expired or was used before.
func (s *Store) ResetPassword(ctx context.Context, tokenHash, passwordHash string) (userID string, err error) {
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if err := tx.QueryRow(ctx, `DELETE FROM password_resets WHERE token_hash = $1 AND expires_at > now()
			RETURNING user_id::text`, tokenHash).Scan(&userID); err != nil {
			return err
		}
		return setPassword(ctx, tx, userID, passwordHash, "")
	})
	if errors.Is(err, pgx.ErrNoRows) {
		err = ErrNotFound
	}
	return userID, err
}

// AttachSession moves the analyses made in a browser before signing in to the account. The session identifier
// stops giving access to them.
func (s *Store) AttachSession(ctx context.Context, userID, browserSession string) error {
	_, err := s.pool.Exec(ctx, `UPDATE analyses SET user_id = $1, session_id = NULL WHERE session_id = $2`, userID, browserSession)
	return err
}
