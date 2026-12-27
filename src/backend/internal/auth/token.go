package auth

import (
	"errors"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const (
	AccessTTL = 15 * time.Minute

	issuer    = "fraudguard"
	minSecret = 32 // bytes, the size of the SHA-256 output (RFC 7518, section 3.2)
)

var ErrInvalidToken = errors.New("invalid access token")

type claims struct {
	SessionID string `json:"sid"`
	jwt.RegisteredClaims
}

// Tokens signs and checks access tokens (JWT, HMAC-SHA256).
type Tokens struct {
	secret []byte
	now    func() time.Time
}

func NewTokens(secret string) (*Tokens, error) {
	if len(secret) < minSecret {
		return nil, errors.New("JWT_SECRET must have at least 32 characters")
	}
	return &Tokens{[]byte(secret), time.Now}, nil
}

func (t *Tokens) Issue(userID, sessionID string) (string, error) {
	now := t.now()
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims{sessionID, jwt.RegisteredClaims{
		Issuer: issuer, Subject: userID, IssuedAt: jwt.NewNumericDate(now), ExpiresAt: jwt.NewNumericDate(now.Add(AccessTTL)),
	}}).SignedString(t.secret)
}

// Parse checks the signature and the expiry. The algorithm is fixed: a token must not choose how it is checked.
func (t *Tokens) Parse(token string) (userID, sessionID string, err error) {
	var c claims
	_, err = jwt.ParseWithClaims(token, &c, func(*jwt.Token) (any, error) { return t.secret, nil },
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}), jwt.WithIssuer(issuer),
		jwt.WithExpirationRequired(), jwt.WithTimeFunc(t.now))
	if err != nil || c.Subject == "" || c.SessionID == "" {
		return "", "", ErrInvalidToken
	}
	return c.Subject, c.SessionID, nil
}
