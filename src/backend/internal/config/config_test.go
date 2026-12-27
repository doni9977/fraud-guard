package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSettingsComeFromTheFileAndTheEnvironment(t *testing.T) {
	root := t.TempDir()
	inner := filepath.Join(root, "src", "backend")
	for _, dir := range []string{filepath.Join(root, "config"), inner} {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			t.Fatal(err)
		}
	}
	// Written by a Windows editor: byte order mark and CRLF.
	file := "\ufeffDATABASE_URL=postgres://file?sslmode=disable\r\n# JWT_SECRET=comment\r\nJWT_SECRET=\"quoted\"\r\n\r\nPORT = 9000\r\nCORS_ORIGIN=https://a.example/, https://b.example\r\n"
	if err := os.WriteFile(filepath.Join(root, "config", ".env"), []byte(file), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Chdir(inner)
	for _, name := range []string{"JWT_SECRET", "CORS_ORIGIN", "DATABASE_URL", "PORT", "API_PORT", "SMTP_PORT"} {
		t.Setenv(name, "") // restores the original value after the test
		if err := os.Unsetenv(name); err != nil {
			t.Fatal(err)
		}
	}
	t.Setenv("PORT", "8081")

	c, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if c.DatabaseURL != "postgres://file?sslmode=disable" || c.JWTSecret != "quoted" || c.SMTP.Port != "587" {
		t.Errorf("%+v", c)
	}
	if c.Port != "8081" {
		t.Errorf("the environment must win, got port %s", c.Port)
	}
	if len(c.CORSOrigins) != 2 || c.CORSOrigins[0] != "https://a.example" {
		t.Errorf("%q", c.CORSOrigins)
	}
}

func TestDatabaseIsRequired(t *testing.T) {
	t.Chdir(t.TempDir())
	t.Setenv("DATABASE_URL", "")
	if _, err := Load(); err == nil {
		t.Error("a missing DATABASE_URL is accepted")
	}
}
