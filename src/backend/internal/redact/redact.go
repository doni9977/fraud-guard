// Package redact prepares the only traces of a message that may be stored (NFR-6): a hash, a short masked
// preview and masked indicator evidence.
package redact

import (
	"crypto/sha256"
	"encoding/hex"
	"regexp"
	"strings"
	"unicode"
)

const PreviewLength = 80

var (
	email = regexp.MustCompile(`[\p{L}\p{N}_.+-]+@[\p{L}\p{N}-]+\.[\p{L}\p{N}.-]+`)
	link  = regexp.MustCompile(`(?i)(?:https?://|www\.)\S+|(?:[\p{L}\p{N}-]+\.)+\p{L}{2,24}(?:/\S*)?`)
	host  = regexp.MustCompile(`(?i)^((?:https?://)?)(?:[^/@\s]*@)?([^/?#\s:]+)`)
)

func Hash(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}

// Preview returns the first 80 characters with links, e-mail addresses and all digits masked.
func Preview(message string) string {
	s := email.ReplaceAllString(message, "[email]")
	s = link.ReplaceAllString(s, "[link]")
	r := []rune(strings.Join(strings.Fields(maskDigits(s)), " "))
	if len(r) > PreviewLength {
		return string(r[:PreviewLength]) + "…"
	}
	return string(r)
}

// Evidence keeps the host of a link, which explains the result, but drops its path and query, which may
// carry personal tokens. Digits in other fragments are masked.
func Evidence(indicatorType, evidence string) string {
	if indicatorType == "suspicious_url" {
		if m := host.FindStringSubmatch(evidence); m != nil {
			return clean(m[1] + m[2])
		}
		return "[link]"
	}
	return maskDigits(evidence)
}

func maskDigits(s string) string {
	return strings.Map(func(r rune) rune {
		if unicode.IsDigit(r) {
			return '#'
		}
		return control(r)
	}, s)
}

func clean(s string) string { return strings.Map(control, s) }

// control drops NUL and other control characters, which PostgreSQL text columns do not accept.
func control(r rune) rune {
	if unicode.IsControl(r) && !unicode.IsSpace(r) {
		return -1
	}
	return r
}
