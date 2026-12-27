// Package config reads the service settings from environment variables.
package config

import (
	"errors"
	"os"
	"strings"
)

type Config struct {
	DatabaseURL    string
	Host           string // empty: all interfaces
	Port           string
	MLServiceURL   string
	CORSOrigins    []string
	TrustedProxies []string
}

func Load() (Config, error) {
	c := Config{
		DatabaseURL:    os.Getenv("DATABASE_URL"),
		Host:           os.Getenv("API_HOST"),
		Port:           first(os.Getenv("PORT"), os.Getenv("API_PORT"), "8080"),
		MLServiceURL:   strings.TrimRight(first(os.Getenv("ML_SERVICE_URL"), "http://localhost:8000"), "/"),
		CORSOrigins:    list(first(os.Getenv("CORS_ORIGIN"), "http://localhost:5173")),
		TrustedProxies: list(os.Getenv("TRUSTED_PROXIES")),
	}
	if c.DatabaseURL == "" {
		return c, errors.New("DATABASE_URL is not set")
	}
	return c, nil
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
