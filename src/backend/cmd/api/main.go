// Command api runs the FraudGuard backend.
//
//	api [serve]                           start the server
//	api apikey create telegram "My bot"   register a channel adapter and print its API key (shown once)
//	api apikey revoke <connection id>     revoke the key
//	api admin grant user@example.com      give an account access to the administrator dashboard
//	api admin revoke user@example.com     take it away
package main

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/doni9977/fraud-guard/src/backend/internal/api"
	"github.com/doni9977/fraud-guard/src/backend/internal/auth"
	"github.com/doni9977/fraud-guard/src/backend/internal/config"
	"github.com/doni9977/fraud-guard/src/backend/internal/mlclient"
	"github.com/doni9977/fraud-guard/src/backend/internal/store"
)

func main() {
	log := slog.New(slog.NewTextHandler(os.Stdout, nil))
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, log, os.Args[1:]); err != nil {
		log.Error("stopped", "error", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, log *slog.Logger, args []string) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	db, err := connect(ctx, log, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer db.Close()
	if err := db.Migrate(ctx); err != nil {
		return fmt.Errorf("migrations: %w", err)
	}
	if len(args) > 0 && args[0] != "serve" {
		return command(ctx, db, args)
	}

	if super, err := db.Superuser(ctx); err != nil {
		return err
	} else if super {
		log.Warn("the backend is connected as an administrator of the database, scripts/db-limit-rights.ps1 fixes it")
	}
	for _, origin := range cfg.CORSOrigins {
		if u, err := url.Parse(origin); err != nil || u.Scheme != "https" && u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1" {
			log.Warn("the web application is not on HTTPS, passwords can be read on the way", "origin", origin)
		}
	}
	if cfg.JWTSecret == "" {
		log.Warn("JWT_SECRET is not set, a random one is used: access tokens stop working when the backend restarts")
		cfg.JWTSecret = rand.Text() + rand.Text()
	}
	tokens, err := auth.NewTokens(cfg.JWTSecret)
	if err != nil {
		return err
	}
	var mailer api.Mailer
	if cfg.SMTP.Host != "" {
		mailer = cfg.SMTP
	}
	server := api.NewServer(db, mlclient.New(cfg.MLServiceURL, mlclient.DefaultTimeout), log, tokens, mailer, cfg.CORSOrigins[0])
	if err := server.SyncModels(ctx); err != nil {
		log.Warn("ML service is not available yet, analyses return 503 until it is", "error", err)
	}
	gin.SetMode(gin.ReleaseMode)
	router, err := server.Router(cfg.CORSOrigins, cfg.TrustedProxies)
	if err != nil {
		return err
	}
	srv := &http.Server{Addr: net.JoinHostPort(cfg.Host, cfg.Port), Handler: router, ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout: 15 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 2 * time.Minute}
	failed := make(chan error, 1)
	go func() { failed <- srv.ListenAndServe() }()
	log.Info("listening", "port", cfg.Port, "ml", cfg.MLServiceURL)
	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	return srv.Shutdown(shutdown)
}

// connect waits for PostgreSQL, which may start later than the backend.
func connect(ctx context.Context, log *slog.Logger, url string) (*store.Store, error) {
	var err error
	for range 15 {
		var db *store.Store
		if db, err = store.Open(ctx, url); err == nil {
			return db, nil
		}
		log.Warn("waiting for the database", "error", err)
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-time.After(2 * time.Second):
		}
	}
	return nil, fmt.Errorf("database: %w", err)
}

func command(ctx context.Context, db *store.Store, args []string) error {
	switch {
	case len(args) == 4 && args[0] == "apikey" && args[1] == "create" && (args[2] == "telegram" || args[2] == "sms"):
		conn, key, err := db.CreateConnection(ctx, nil, args[2], args[3])
		if err != nil {
			return err
		}
		fmt.Printf("connection: %s\nAPI key (shown only once): %s\n", conn.ID, key)
		return nil
	case len(args) == 3 && args[0] == "apikey" && args[1] == "revoke":
		return db.RevokeConnection(ctx, args[2])
	case len(args) == 3 && args[0] == "admin" && (args[1] == "grant" || args[1] == "revoke"):
		role := store.RoleUser
		if args[1] == "grant" {
			role = store.RoleAdmin
		}
		if err := db.SetRole(ctx, strings.ToLower(args[2]), role); err != nil {
			return fmt.Errorf("account %s: %w", args[2], err)
		}
		fmt.Printf("%s: the role is now %q\n", args[2], role)
		return nil
	}
	return errors.New(`usage: api apikey create telegram|sms "name" | api apikey revoke <connection id> | api admin grant|revoke <e-mail>`)
}
