// Package auth hashes passwords and issues the access tokens of user accounts (FR-06, ADR-006).
package auth

import (
	"crypto/rand"
	"crypto/subtle"
	_ "embed"
	"encoding/base64"
	"fmt"
	"strings"
	"sync"
	"unicode/utf8"

	"golang.org/x/crypto/argon2"
)

const (
	MinPassword = 8
	MaxPassword = 128

	// OWASP recommendation for Argon2id: 19 MiB of memory, two passes, one thread.
	memoryKiB = 19 * 1024
	passes    = 2
	threads   = 1
	saltSize  = 16
	keySize   = 32
)

//go:embed common_passwords.txt
var commonPasswords string

var isCommon = sync.OnceValue(func() map[string]bool {
	set := map[string]bool{}
	for _, p := range strings.Fields(commonPasswords) {
		set[p] = true
	}
	return set
})

// slots limits how many hashes are computed at the same time: each one needs 19 MiB, so a flood of sign-in
// requests could otherwise use up the memory of a small server.
var slots = make(chan struct{}, 4)

func derive(password string, salt []byte, t, m uint32, p uint8, size uint32) []byte {
	slots <- struct{}{}
	defer func() { <-slots }()
	return argon2.IDKey([]byte(password), salt, t, m, p, size)
}

// HashPassword returns a string with the algorithm, its parameters, a random salt and the hash. The parameters can
// be raised later without breaking stored passwords.
func HashPassword(password string) string {
	salt := make([]byte, saltSize)
	_, _ = rand.Read(salt) // never fails, see crypto/rand
	key := derive(password, salt, passes, memoryKiB, threads, keySize)
	enc := base64.RawStdEncoding
	return fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s", argon2.Version, memoryKiB, passes, threads,
		enc.EncodeToString(salt), enc.EncodeToString(key))
}

func VerifyPassword(hash, password string) bool {
	parts := strings.Split(hash, "$") // "", "argon2id", version, parameters, salt, key
	if len(parts) != 6 || parts[1] != "argon2id" || parts[2] != fmt.Sprintf("v=%d", argon2.Version) {
		return false
	}
	var m, t uint32
	var p uint8
	if _, err := fmt.Sscanf(parts[3], "m=%d,t=%d,p=%d", &m, &t, &p); err != nil || t == 0 || p == 0 {
		return false
	}
	salt, err1 := base64.RawStdEncoding.DecodeString(parts[4])
	key, err2 := base64.RawStdEncoding.DecodeString(parts[5])
	if err1 != nil || err2 != nil || len(key) == 0 {
		return false
	}
	return subtle.ConstantTimeCompare(key, derive(password, salt, t, m, p, uint32(len(key)))) == 1
}

// Decoy is a hash that no password matches. Checking it for an unknown e-mail takes as long as checking a real
// one, so the response time does not show which addresses have an account.
var Decoy = sync.OnceValue(func() string { return HashPassword(rand.Text()) })

// PasswordProblem follows NIST SP 800-63B: a minimum length and a list of common passwords instead of rules about
// digits and symbols. It returns "" for an acceptable password.
func PasswordProblem(password, email string) string {
	if n := utf8.RuneCountInString(password); n < MinPassword || n > MaxPassword {
		return "invalid_password"
	}
	lower := strings.ToLower(password)
	name, _, _ := strings.Cut(email, "@")
	_, size := utf8.DecodeRuneInString(lower)
	oneCharacter := strings.Trim(lower, lower[:size]) == ""
	if isCommon()[lower] || email != "" && (lower == email || lower == name) || oneCharacter {
		return "common_password"
	}
	return ""
}
