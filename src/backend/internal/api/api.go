// Package api is the public REST API (docs/prototype.md, section 6).
package api

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"log/slog"
	"math"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	"github.com/doni9977/fraud-guard/src/backend/internal/mlclient"
	"github.com/doni9977/fraud-guard/src/backend/internal/policy"
	"github.com/doni9977/fraud-guard/src/backend/internal/redact"
	"github.com/doni9977/fraud-guard/src/backend/internal/store"
)

const (
	maxMessage   = 10_000
	maxComment   = 500
	maxMessageID = 128
	maxBody      = 256 << 10 // 10,000 characters may take 12 bytes each when escaped as \uXXXX pairs
	maxPage      = 50        // FR-4
	rateLimit    = 100       // NFR-4, requests per minute and IP address
)

//go:embed openapi.yaml
var openAPI []byte

var uuidRE = regexp.MustCompile(`^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$`)

type Store interface {
	Ping(ctx context.Context) error
	SaveModel(ctx context.Context, m mlclient.Model) (policy.Thresholds, error)
	SaveAnalysis(ctx context.Context, a store.Analysis) (store.Analysis, bool, error)
	FindDelivery(ctx context.Context, connectionID, externalID string) (store.Analysis, error)
	ListAnalyses(ctx context.Context, o store.Owner, limit, offset int) ([]store.Analysis, int, error)
	DeleteAnalyses(ctx context.Context, o store.Owner) (int64, error)
	SaveFeedback(ctx context.Context, o store.Owner, analysisID, label string, comment *string) error
	Authenticate(ctx context.Context, key string) (store.Connection, error)
}

type ML interface {
	Predict(ctx context.Context, text string) (mlclient.Prediction, error)
	Models(ctx context.Context) ([]mlclient.Model, error)
}

type Server struct {
	store      Store
	ml         ML
	log        *slog.Logger
	mu         sync.RWMutex
	thresholds map[string]policy.Thresholds
}

func NewServer(s Store, ml ML, log *slog.Logger) *Server {
	return &Server{store: s, ml: ml, log: log, thresholds: map[string]policy.Thresholds{}}
}

func (s *Server) Router(corsOrigins, trustedProxies []string) (*gin.Engine, error) {
	r := gin.New()
	// Without this gin trusts X-Forwarded-For from anyone and the rate limit could be bypassed.
	if err := r.SetTrustedProxies(trustedProxies); err != nil {
		return nil, err
	}
	r.Use(s.logRequests, gin.Recovery(), securityHeaders, cors(corsOrigins))
	r.NoRoute(func(c *gin.Context) { fail(c, http.StatusNotFound, "not_found", "Unknown endpoint.") })

	r.GET("/healthz", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"status": "ok"}) })
	r.GET("/readyz", s.ready)
	v1 := r.Group("/api/v1", drainBody, newRateLimiter(rateLimit, time.Minute).middleware)
	v1.GET("/openapi.yaml", func(c *gin.Context) { c.Data(http.StatusOK, "application/yaml; charset=utf-8", openAPI) })
	v1.POST("/analyze", s.analyze)
	v1.POST("/messages/ingest", s.ingest)
	v1.GET("/analyses", s.list)
	v1.DELETE("/analyses", s.deleteAll)
	v1.POST("/feedback", s.feedback)
	return r, nil
}

// logRequests never logs bodies, query strings or keys, only what is needed to operate the service.
func (s *Server) logRequests(c *gin.Context) {
	start := time.Now()
	c.Next()
	s.log.Info("request", "method", c.Request.Method, "path", c.FullPath(), "status", c.Writer.Status(),
		"ms", time.Since(start).Milliseconds())
}

func (s *Server) ready(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 7*time.Second)
	defer cancel()
	state := func(err error) string {
		if err != nil {
			s.log.Warn("not ready", "error", err)
			return "unavailable"
		}
		return "ok"
	}
	db, ml := state(s.store.Ping(ctx)), state(s.SyncModels(ctx))
	status, text := http.StatusOK, "ready"
	if db != "ok" || ml != "ok" {
		status, text = http.StatusServiceUnavailable, "not_ready"
	}
	c.JSON(status, gin.H{"status": text, "database": db, "ml_service": ml})
}

// SyncModels registers the versions served by the ML service together with their thresholds.
func (s *Server) SyncModels(ctx context.Context) error {
	models, err := s.ml.Models(ctx)
	if err != nil {
		return err
	}
	for _, m := range models {
		t, err := s.store.SaveModel(ctx, m)
		if err != nil {
			return err
		}
		if math.Abs(t.Suspicious-m.Thresholds.Suspicious) > 1e-4 || math.Abs(t.Fraudulent-m.Thresholds.Fraudulent) > 1e-4 {
			s.log.Warn("thresholds of a known model version differ, the stored ones are used", "version", m.Version)
		}
		s.mu.Lock()
		s.thresholds[m.Version] = t
		s.mu.Unlock()
	}
	return nil
}

func (s *Server) thresholdsFor(ctx context.Context, version string) (policy.Thresholds, error) {
	get := func() (policy.Thresholds, bool) {
		s.mu.RLock()
		defer s.mu.RUnlock()
		t, ok := s.thresholds[version]
		return t, ok
	}
	if t, ok := get(); ok {
		return t, nil
	}
	if err := s.SyncModels(ctx); err != nil { // the ML service was started or updated after the backend
		return policy.Thresholds{}, err
	}
	if t, ok := get(); ok {
		return t, nil
	}
	return policy.Thresholds{}, errors.New("thresholds of model " + version + " are unknown")
}

type analysisJSON struct {
	ID                string               `json:"id"`
	Classification    string               `json:"classification"`
	Confidence        float64              `json:"confidence"`
	RiskLevel         string               `json:"risk_level"`
	Indicators        []mlclient.Indicator `json:"indicators"`
	TopTerms          []mlclient.Term      `json:"top_terms"`
	Warning           policy.Warning       `json:"warning"`
	Source            string               `json:"source"`
	Language          *string              `json:"language,omitempty"`
	LanguageSupported bool                 `json:"language_supported"`
	ModelVersion      string               `json:"model_version"`
	ProcessingTimeMS  int                  `json:"processing_time_ms"`
	CreatedAt         time.Time            `json:"created_at"`
	Preview           string               `json:"preview"`
	Duplicate         bool                 `json:"duplicate,omitempty"`
}

func toJSON(a store.Analysis) analysisJSON {
	return analysisJSON{
		ID: a.ID, Classification: a.Classification, RiskLevel: policy.RiskLevel(a.Classification),
		Confidence: policy.Confidence(a.PFraud, a.Thresholds),
		Indicators: a.Indicators, TopTerms: a.TopTerms, Warning: policy.WarningFor(a.Classification),
		Source: a.Source, Language: a.Language, LanguageSupported: a.LanguageSupported, ModelVersion: a.ModelVersion,
		ProcessingTimeMS: a.ProcessingTimeMS, CreatedAt: a.CreatedAt.UTC(), Preview: a.Preview,
	}
}

type messageRequest struct {
	Message    string `json:"message"`
	Language   string `json:"language"`
	Source     string `json:"source"`
	MessageID  string `json:"message_id"`
	ReceivedAt string `json:"received_at"`
}

// readMessage validates the fields shared by the web form and the channels.
func readMessage(c *gin.Context) (messageRequest, *string, bool) {
	var req messageRequest
	if !readJSON(c, &req) {
		return req, nil, false
	}
	req.Message = strings.TrimSpace(req.Message)
	if req.Message == "" {
		fail(c, http.StatusBadRequest, "empty_message", "The message is empty.")
		return req, nil, false
	}
	if utf8.RuneCountInString(req.Message) > maxMessage {
		fail(c, http.StatusBadRequest, "message_too_long", "The message is longer than 10,000 characters.")
		return req, nil, false
	}
	switch req.Language {
	case "":
		return req, nil, true
	case "en", "ru", "kk":
		return req, &req.Language, true
	}
	fail(c, http.StatusBadRequest, "invalid_language", "language must be en, ru or kk.")
	return req, nil, false
}

func readJSON(c *gin.Context, out any) bool {
	body := http.MaxBytesReader(c.Writer, c.Request.Body, maxBody)
	if err := json.NewDecoder(body).Decode(out); err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			fail(c, http.StatusRequestEntityTooLarge, "body_too_large", "The request body is too large.")
		} else {
			fail(c, http.StatusBadRequest, "invalid_json", "The request body is not valid JSON.")
		}
		return false
	}
	return true
}

func (s *Server) analyze(c *gin.Context) {
	req, language, ok := readMessage(c)
	if !ok {
		return
	}
	if req.Source != "" && req.Source != "web" {
		fail(c, http.StatusBadRequest, "invalid_source", "Use /api/v1/messages/ingest for external channels.")
		return
	}
	a := store.Analysis{Source: "web", Language: language}
	if id := c.GetHeader("X-Session-ID"); id != "" {
		if !uuidRE.MatchString(id) {
			fail(c, http.StatusBadRequest, "invalid_session", "X-Session-ID must be a UUID.")
			return
		}
		a.SessionID = &id
	}
	s.run(c, req.Message, a)
}

func (s *Server) ingest(c *gin.Context) {
	conn, ok := s.authenticate(c)
	if !ok {
		return
	}
	req, language, ok := readMessage(c)
	if !ok {
		return
	}
	if req.Source != conn.ChannelType {
		fail(c, http.StatusForbidden, "source_mismatch", "The API key belongs to another source.")
		return
	}
	if req.MessageID == "" || utf8.RuneCountInString(req.MessageID) > maxMessageID || strings.ContainsRune(req.MessageID, 0) {
		fail(c, http.StatusBadRequest, "invalid_message_id", "message_id must have 1 to 128 characters.")
		return
	}
	received, err := time.Parse(time.RFC3339, req.ReceivedAt)
	if err != nil {
		fail(c, http.StatusBadRequest, "invalid_received_at", "received_at must be an RFC 3339 time.")
		return
	}
	existing, err := s.store.FindDelivery(c.Request.Context(), conn.ID, req.MessageID)
	if err == nil {
		out := toJSON(existing)
		out.Duplicate = true
		c.JSON(http.StatusOK, out)
		return
	}
	if !errors.Is(err, store.ErrNotFound) {
		s.internal(c, err)
		return
	}
	s.run(c, req.Message, store.Analysis{Source: conn.ChannelType, Language: language, ConnectionID: &conn.ID,
		ExternalID: &req.MessageID, ReceivedAt: &received})
}

// run is the common pipeline of the web form and the channels: predict, apply the risk policy, store, answer.
func (s *Server) run(c *gin.Context, message string, a store.Analysis) {
	ctx, start := c.Request.Context(), time.Now()
	p, err := s.ml.Predict(ctx, message)
	if errors.Is(err, mlclient.ErrRejected) {
		fail(c, http.StatusBadRequest, "invalid_message", "The message could not be analyzed.")
		return
	}
	var t policy.Thresholds
	if err == nil {
		t, err = s.thresholdsFor(ctx, p.ModelVersion)
	}
	if err != nil {
		s.log.Error("analysis failed", "error", err)
		fail(c, http.StatusServiceUnavailable, "analysis_unavailable", "The analysis is temporarily unavailable.")
		return
	}
	a.PFraud, a.ModelVersion, a.LanguageSupported = *p.PFraud, p.ModelVersion, p.LanguageSupported
	a.Classification = policy.Classify(a.PFraud, t)
	a.TopTerms = append([]mlclient.Term{}, p.TopTerms...)
	a.Indicators = make([]mlclient.Indicator, len(p.Indicators))
	for i, ind := range p.Indicators {
		ind.Evidence = redact.Evidence(ind.Type, ind.Evidence)
		a.Indicators[i] = ind
	}
	a.MessageHash, a.Preview = redact.Hash(message), redact.Preview(message)
	a.ProcessingTimeMS = int(time.Since(start).Milliseconds())

	saved, duplicate, err := s.store.SaveAnalysis(ctx, a)
	if err != nil {
		s.internal(c, err)
		return
	}
	out := toJSON(saved)
	out.Duplicate = duplicate
	if !duplicate { // the sender gets the exact fragments, only the stored copy is masked
		out.Indicators = append([]mlclient.Indicator{}, p.Indicators...)
	}
	c.JSON(http.StatusOK, out)
}

func (s *Server) list(c *gin.Context) {
	owner, ok := s.owner(c)
	if !ok {
		return
	}
	limit, err1 := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, err2 := strconv.Atoi(c.DefaultQuery("offset", "0"))
	if err1 != nil || err2 != nil || limit < 1 || limit > maxPage || offset < 0 {
		fail(c, http.StatusBadRequest, "invalid_page", "limit must be 1 to 50 and offset must not be negative.")
		return
	}
	items, total, err := s.store.ListAnalyses(c.Request.Context(), owner, limit, offset)
	if err != nil {
		s.internal(c, err)
		return
	}
	out := make([]analysisJSON, len(items))
	for i, a := range items {
		out[i] = toJSON(a)
	}
	c.JSON(http.StatusOK, gin.H{"items": out, "total": total})
}

func (s *Server) deleteAll(c *gin.Context) {
	owner, ok := s.owner(c)
	if !ok {
		return
	}
	n, err := s.store.DeleteAnalyses(c.Request.Context(), owner)
	if err != nil {
		s.internal(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"deleted": n})
}

func (s *Server) feedback(c *gin.Context) {
	owner, ok := s.owner(c)
	if !ok {
		return
	}
	var req struct {
		AnalysisID   string `json:"analysis_id"`
		CorrectLabel string `json:"correct_label"`
		Comment      string `json:"comment"`
	}
	if !readJSON(c, &req) {
		return
	}
	comment := strings.TrimSpace(strings.ReplaceAll(req.Comment, "\x00", ""))
	if !policy.ValidLabel(req.CorrectLabel) || utf8.RuneCountInString(comment) > maxComment {
		fail(c, http.StatusBadRequest, "invalid_feedback",
			"correct_label must be safe, suspicious or fraudulent; the comment has at most 500 characters.")
		return
	}
	err := store.ErrNotFound
	if uuidRE.MatchString(req.AnalysisID) {
		var text *string
		if comment != "" {
			text = &comment
		}
		err = s.store.SaveFeedback(c.Request.Context(), owner, req.AnalysisID, req.CorrectLabel, text)
	}
	switch {
	case errors.Is(err, store.ErrNotFound):
		fail(c, http.StatusNotFound, "analysis_not_found", "The analysis was not found.")
	case err != nil:
		s.internal(c, err)
	default:
		c.JSON(http.StatusOK, gin.H{"status": "recorded"})
	}
}

// owner identifies whose analyses are requested: those of a channel (X-API-Key) or of a browser session.
// The session id is a random UUID created by the web app; knowing it is what gives access to the history.
func (s *Server) owner(c *gin.Context) (store.Owner, bool) {
	if c.GetHeader("X-API-Key") != "" {
		conn, ok := s.authenticate(c)
		return store.Owner{ConnectionID: conn.ID}, ok
	}
	id := c.GetHeader("X-Session-ID")
	if !uuidRE.MatchString(id) {
		fail(c, http.StatusUnauthorized, "unauthorized", "Send X-Session-ID or X-API-Key.")
		return store.Owner{}, false
	}
	return store.Owner{SessionID: id}, true
}

func (s *Server) authenticate(c *gin.Context) (store.Connection, bool) {
	key := c.GetHeader("X-API-Key")
	conn, err := store.Connection{}, store.ErrNotFound
	if key != "" {
		conn, err = s.store.Authenticate(c.Request.Context(), key)
	}
	switch {
	case errors.Is(err, store.ErrNotFound):
		fail(c, http.StatusUnauthorized, "unauthorized", "The API key is missing, unknown or revoked.")
	case err != nil:
		s.internal(c, err)
	}
	return conn, err == nil
}

func (s *Server) internal(c *gin.Context, err error) {
	s.log.Error("request failed", "path", c.FullPath(), "error", err)
	fail(c, http.StatusInternalServerError, "internal", "Internal error.")
}
