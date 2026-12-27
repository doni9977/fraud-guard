package auth

import (
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const secret = "0123456789abcdef0123456789abcdef"

func TestPasswordIsHashedWithItsOwnSalt(t *testing.T) {
	a, b := HashPassword("Сложный пароль 1"), HashPassword("Сложный пароль 1")
	if a == b || !strings.HasPrefix(a, "$argon2id$v=19$m=19456,t=2,p=1$") || strings.Contains(a, "пароль") {
		t.Fatalf("%s\n%s", a, b)
	}
	if !VerifyPassword(a, "Сложный пароль 1") || !VerifyPassword(b, "Сложный пароль 1") {
		t.Error("the right password is refused")
	}
	for _, wrong := range []string{"", "сложный пароль 1", "Сложный пароль 1 "} {
		if VerifyPassword(a, wrong) {
			t.Errorf("%q is accepted", wrong)
		}
	}
}

func TestDamagedHashIsNeverAccepted(t *testing.T) {
	good := HashPassword("password-1")
	for _, hash := range []string{"", "password-1", "$argon2id$", strings.Replace(good, "argon2id", "argon2i", 1),
		strings.Replace(good, "v=19", "v=16", 1), strings.Replace(good, "t=2", "t=0", 1), strings.Replace(good, "p=1", "p=0", 1),
		good[:strings.LastIndex(good, "$")+1], good + "!"} {
		if VerifyPassword(hash, "password-1") {
			t.Errorf("%q is accepted", hash)
		}
	}
	if VerifyPassword(Decoy(), "") {
		t.Error("the decoy accepts a password")
	}
}

func TestPasswordProblem(t *testing.T) {
	const email = "alice.smith@example.com"
	for password, want := range map[string]string{
		"1234567":                 "invalid_password",
		strings.Repeat("x1", 65):  "invalid_password",
		"12345678":                "common_password",
		"PassWord123":             "common_password",
		"Йцукен123":               "common_password",
		"aaaaaaaaaaaa":            "common_password",
		"ыыыыыыыыыы":              "common_password",
		"alice.smith":             "common_password",
		"Alice.Smith@example.com": "common_password",
		"корова-дерево-7":         "",
		"tr0ubadour horse":        "",
	} {
		if got := PasswordProblem(password, email); got != want {
			t.Errorf("%q: got %q, want %q", password, got, want)
		}
	}
	if PasswordProblem("анықтама-8", "") != "" {
		t.Error("an empty e-mail must not match")
	}
}

func newTokens(t *testing.T) *Tokens {
	t.Helper()
	tokens, err := NewTokens(secret)
	if err != nil {
		t.Fatal(err)
	}
	return tokens
}

func TestAccessTokenExpires(t *testing.T) {
	tokens, now := newTokens(t), time.Unix(1_800_000_000, 0)
	tokens.now = func() time.Time { return now }
	token, err := tokens.Issue("user-1", "session-1")
	if err != nil {
		t.Fatal(err)
	}
	now = now.Add(AccessTTL - time.Second)
	if user, session, err := tokens.Parse(token); err != nil || user != "user-1" || session != "session-1" {
		t.Errorf("%q %q %v", user, session, err)
	}
	now = now.Add(time.Second)
	if _, _, err := tokens.Parse(token); !errors.Is(err, ErrInvalidToken) {
		t.Errorf("an expired token is accepted: %v", err)
	}
}

func TestForgedTokensAreRefused(t *testing.T) {
	tokens := newTokens(t)
	valid := claims{"s", jwt.RegisteredClaims{Issuer: issuer, Subject: "u", ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour))}}
	sign := func(method jwt.SigningMethod, key any, c claims) string {
		token, err := jwt.NewWithClaims(method, c).SignedString(key)
		if err != nil {
			t.Fatal(err)
		}
		return token
	}
	if _, _, err := tokens.Parse(sign(jwt.SigningMethodHS256, []byte(secret), valid)); err != nil {
		t.Fatalf("the control token is refused: %v", err)
	}
	foreign, endless, anonymous := valid, valid, valid
	foreign.Issuer, endless.ExpiresAt, anonymous.Subject = "someone", nil, ""
	good := sign(jwt.SigningMethodHS256, []byte(secret), valid)
	for name, token := range map[string]string{
		"empty":            "",
		"text":             "a.b.c",
		"another key":      sign(jwt.SigningMethodHS256, []byte(strings.Repeat("x", 32)), valid),
		"no signature":     sign(jwt.SigningMethodNone, jwt.UnsafeAllowNoneSignatureType, valid),
		"cut signature":    good[:strings.LastIndex(good, ".")+1],
		"another method":   sign(jwt.SigningMethodHS512, []byte(secret), valid),
		"another issuer":   sign(jwt.SigningMethodHS256, []byte(secret), foreign),
		"without expiry":   sign(jwt.SigningMethodHS256, []byte(secret), endless),
		"without the user": sign(jwt.SigningMethodHS256, []byte(secret), anonymous),
	} {
		if _, _, err := tokens.Parse(token); !errors.Is(err, ErrInvalidToken) {
			t.Errorf("%s: accepted", name)
		}
	}
}

func TestShortSecretIsRefused(t *testing.T) {
	if _, err := NewTokens(secret[1:]); err == nil {
		t.Error("31 characters are accepted")
	}
}
