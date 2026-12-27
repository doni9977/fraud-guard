// Package config reads the service settings from environment variables and, for a local start, from config/.env.
package config

import (
	"errors"
	"os"
	"path/filepath"
	"strings"

	"github.com/doni9977/fraud-guard/src/backend/internal/mail"
)

type Config struct {
	DatabaseURL    string
	Host           string // empty: all interfaces
	Port           string
	MLServiceURL   string
	CORSOrigins    []string // the first one is the address of the web application
	TrustedProxies []string
	JWTSecret      string // empty: a random one for every start
	SMTP           mail.SMTP
}

func Load() (Config, error) {
	loadFile()
	c := Config{
		DatabaseURL:    os.Getenv("DATABASE_URL"),
		Host:           os.Getenv("API_HOST"),
		Port:           first(os.Getenv("PORT"), os.Getenv("API_PORT"), "8080"),
		MLServiceURL:   strings.TrimRight(first(os.Getenv("ML_SERVICE_URL"), "http://localhost:8000"), "/"),
		CORSOrigins:    list(first(os.Getenv("CORS_ORIGIN"), "http://localhost:5173")),
		TrustedProxies: list(os.Getenv("TRUSTED_PROXIES")),
		JWTSecret:      os.Getenv("JWT_SECRET"),
		SMTP: mail.SMTP{Host: os.Getenv("SMTP_HOST"), Port: first(os.Getenv("SMTP_PORT"), "587"),
			User: os.Getenv("SMTP_USER"), Password: os.Getenv("SMTP_PASSWORD"), From: os.Getenv("MAIL_FROM")},
	}
	if c.DatabaseURL == "" {
		return c, errors.New("DATABASE_URL is not set, see config/.env.example")
	}
	if len(c.CORSOrigins) == 0 {
		return c, errors.New("CORS_ORIGIN has no address")
	}
	return c, nil
}

// loadFile looks for config/.env in the current folder and its parents.
func loadFile() {
	dir, err := os.Getwd()
	if err != nil {
		return
	}
	for range 4 {
		if data, err := os.ReadFile(filepath.Join(dir, "config", ".env")); err == nil {
			setMissing(string(data))
			return
		}
		dir = filepath.Dir(dir)
	}
}

// setMissing sets the variables of the file. Those that are already set in the environment win.
func setMissing(file string) {
	for _, line := range strings.Split(strings.TrimPrefix(file, "\ufeff"), "\n") {
		key, value, ok := strings.Cut(strings.TrimSpace(line), "=")
		if key = strings.TrimSpace(key); !ok || key == "" || strings.HasPrefix(key, "#") {
			continue
		}
		if _, set := os.LookupEnv(key); !set {
			_ = os.Setenv(key, strings.Trim(strings.TrimSpace(value), `"'`))
		}
	}
}

func first(values ...string) string {
	for _, v := range values {
		if v != "" {
			return v
		}
	}
	return ""
}

func list(s string) []string {
	var out []string
	for _, v := range strings.Split(s, ",") {
		if v = strings.TrimRight(strings.TrimSpace(v), "/"); v != "" {
			out = append(out, v)
		}
	}
	return out
}
