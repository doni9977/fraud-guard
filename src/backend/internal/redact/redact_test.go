package redact

import (
	"strings"
	"testing"
	"unicode/utf8"
)

func TestPreviewMasksLinksEmailsAndDigits(t *testing.T) {
	got := Preview("Code 4821,\n pay at http://evil.example/x?u=anna or  evil.top/a, mail anna@mail.kz, +7 701 123 45 67\x00")
	for _, leak := range []string{"4821", "evil", "anna", "701", "\x00", "\n"} {
		if strings.Contains(got, leak) {
			t.Errorf("preview leaks %q: %q", leak, got)
		}
	}
	if !strings.HasPrefix(got, "Code ####, pay at [link]") {
		t.Errorf("unexpected preview %q", got)
	}
}

func TestPreviewIsShortAndValidUTF8(t *testing.T) {
	got := Preview(strings.Repeat("қауіпсіз ", 500))
	if n := utf8.RuneCountInString(got); n != PreviewLength+1 || !utf8.ValidString(got) {
		t.Errorf("got %d runes: %q", n, got)
	}
}

func TestEvidenceKeepsOnlyTheHostOfALink(t *testing.T) {
	for in, want := range map[string]string{
		"https://bank.example/login?token=abc": "https://bank.example",
		"http://user:pw@bank.example:8080/x":   "http://bank.example",
		"bit.ly/3xYz":                          "bit.ly",
	} {
		if got := Evidence("suspicious_url", in); got != want {
			t.Errorf("Evidence(%q) = %q, want %q", in, got, want)
		}
	}
	if got := Evidence("contact_number", "+7 701 123"); got != "+# ### ###" {
		t.Errorf("got %q", got)
	}
}
