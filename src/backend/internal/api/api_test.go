package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/goccy/go-yaml"

	"github.com/doni9977/fraud-guard/src/backend/internal/auth"
	"github.com/doni9977/fraud-guard/src/backend/internal/mlclient"
	"github.com/doni9977/fraud-guard/src/backend/internal/policy"
	"github.com/doni9977/fraud-guard/src/backend/internal/store"
)

const (
	sessionA = "11111111-1111-4111-8111-111111111111"
	sessionB = "22222222-2222-4222-8222-222222222222"
	tgKey    = "fg_telegram"
	fraudMsg = "Your account 4821 is blocked, verify at http://evil.example/login?token=abc"
)

func init() { gin.SetMode(gin.TestMode) }

// memStore mirrors the behaviour of the PostgreSQL store for analyses. Accounts are tested with a real database,
// see accounts_test.go.
type memStore struct {
	Accounts
	items    []store.Analysis
	feedback map[string]string
	filter   store.Filter // of the last list
	failing  error
}

func (m *memStore) Ping(context.Context) error { return m.failing }
func (m *memStore) SaveModel(_ context.Context, x mlclient.Model) (policy.Thresholds, error) {
	return x.Thresholds, m.failing
}
func (m *memStore) SaveAnalysis(_ context.Context, a store.Analysis) (store.Analysis, bool, error) {
	a.ID = fmt.Sprintf("00000000-0000-4000-8000-%012d", len(m.items)+1)
	a.CreatedAt = time.Now()
	a.Thresholds = policy.Thresholds{Suspicious: 0.3, Fraudulent: 0.7}
	m.items = append(m.items, a)
	return a, false, m.failing
}
func (m *memStore) FindDelivery(_ context.Context, conn, id string) (store.Analysis, error) {
	for _, a := range m.items {
		if a.ConnectionID != nil && *a.ConnectionID == conn && *a.ExternalID == id {
			return a, nil
		}
	}
	return store.Analysis{}, store.ErrNotFound
}
func owns(o store.Owner, a store.Analysis) bool {
	return a.SessionID != nil && *a.SessionID == o.SessionID || a.ConnectionID != nil && *a.ConnectionID == o.ConnectionID
}
func (m *memStore) ListAnalyses(_ context.Context, o store.Owner, f store.Filter, _, _ int) ([]store.Analysis, int, error) {
	m.filter = f
	var out []store.Analysis
	for _, a := range m.items {
		if owns(o, a) {
			out = append(out, a)
		}
	}
	return out, len(out), m.failing
}
func (m *memStore) GetAnalysis(_ context.Context, o store.Owner, id string) (store.Analysis, error) {
	for _, a := range m.items {
		if a.ID == id && owns(o, a) {
			return a, m.failing
		}
	}
	return store.Analysis{}, store.ErrNotFound
}
func (m *memStore) DeleteAnalysis(_ context.Context, o store.Owner, id string) error {
	for i, a := range m.items {
		if a.ID == id && owns(o, a) {
			m.items = append(m.items[:i], m.items[i+1:]...)
			return m.failing
		}
	}
	return store.ErrNotFound
}
func (m *memStore) DeleteAnalyses(_ context.Context, o store.Owner) (int64, error) {
	var kept []store.Analysis
	for _, a := range m.items {
		if !owns(o, a) {
			kept = append(kept, a)
		}
	}
	n := len(m.items) - len(kept)
	m.items = kept
	return int64(n), m.failing
}
func (m *memStore) SaveFeedback(_ context.Context, o store.Owner, id, label string, _ *string) error {
	for _, a := range m.items {
		if a.ID == id && owns(o, a) {
			m.feedback[id] = label
			return nil
		}
	}
	return store.ErrNotFound
}
func (m *memStore) Authenticate(_ context.Context, key string) (store.Connection, error) {
	if key == tgKey {
		return store.Connection{ID: "tg", ChannelType: "telegram"}, nil
	}
	return store.Connection{}, store.ErrNotFound
}

type fakeML struct {
	p     float64
	err   error
	calls int
}

func (f *fakeML) Predict(context.Context, string) (mlclient.Prediction, error) {
	f.calls++
	return mlclient.Prediction{PFraud: &f.p, ModelVersion: "m1", LanguageSupported: true,
		Indicators: []mlclient.Indicator{{Type: "suspicious_url", Title: "Contains a link",
			Evidence: "http://evil.example/login?token=abc", Severity: "high"}},
		TopTerms: []mlclient.Term{{Term: "account", Weight: 0.4}}}, f.err
}
func (f *fakeML) Models(context.Context) ([]mlclient.Model, error) {
	return []mlclient.Model{{Version: "m1", Thresholds: policy.Thresholds{Suspicious: 0.3, Fraudulent: 0.7}}}, f.err
}

type env struct {
	t     *testing.T
	store *memStore
	ml    *fakeML
	h     *gin.Engine
}

func setup(t *testing.T) *env {
	t.Helper()
	e := &env{t: t, store: &memStore{feedback: map[string]string{}}, ml: &fakeML{p: 0.9}}
	tokens, err := auth.NewTokens(secret)
	if err != nil {
		t.Fatal(err)
	}
	h, err := NewServer(e.store, e.ml, slog.New(slog.NewTextHandler(io.Discard, nil)), tokens, nil, origin).
		Router([]string{origin}, nil)
	if err != nil {
		t.Fatal(err)
	}
	e.h = h
	return e
}

func (e *env) do(method, path, body string, headers ...string) (int, map[string]any, http.Header) {
	e.t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	out := map[string]any{}
	if strings.HasPrefix(w.Header().Get("Content-Type"), "application/json") {
		if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
			e.t.Fatalf("%s %s: %v: %s", method, path, err, w.Body)
		}
	}
	return w.Code, out, w.Header()
}

func toBody(v map[string]any) string {
	b, _ := json.Marshal(v)
	return string(b)
}

func TestAnalyzeReturnsTheContractAndStoresNoRawText(t *testing.T) {
	e := setup(t)
	code, out, _ := e.do("POST", "/api/v1/analyze", toBody(map[string]any{"message": fraudMsg, "language": "en"}),
		"X-Session-ID", sessionA)
	if code != 200 || out["classification"] != "fraudulent" || out["risk_level"] != "high" || out["confidence"] != 0.9 {
		t.Fatalf("%d %v", code, out)
	}
	if out["warning"].(map[string]any)["show"] != true || out["model_version"] != "m1" || len(out["top_terms"].([]any)) != 1 {
		t.Errorf("unexpected %v", out)
	}
	if ev := out["indicators"].([]any)[0].(map[string]any)["evidence"]; ev != "http://evil.example/login?token=abc" {
		t.Errorf("the sender must see the exact fragment, got %v", ev)
	}
	stored, _ := json.Marshal(e.store.items[0])
	for _, leak := range []string{"4821", "token=abc", "/login"} {
		if strings.Contains(string(stored), leak) {
			t.Errorf("stored record leaks %q: %s", leak, stored)
		}
	}
}

func TestThresholdsOfTheModelDecideTheClass(t *testing.T) {
	for p, want := range map[float64]string{0.1: "safe", 0.5: "suspicious", 0.7: "fraudulent"} {
		e := setup(t)
		e.ml.p = p
		_, out, _ := e.do("POST", "/api/v1/analyze", `{"message":"hi"}`)
		if out["classification"] != want {
			t.Errorf("p=%v: %v", p, out["classification"])
		}
	}
}

func TestAnalyzeValidation(t *testing.T) {
	e := setup(t)
	for name, tc := range map[string]struct {
		body, code string
		status     int
	}{
		"json":     {`{`, "invalid_json", 400},
		"empty":    {`{"message":"  \n "}`, "empty_message", 400},
		"long":     {toBody(map[string]any{"message": strings.Repeat("ж", 10_001)}), "message_too_long", 400},
		"huge":     {toBody(map[string]any{"message": strings.Repeat("x", maxBody)}), "body_too_large", 413},
		"language": {`{"message":"hi","language":"de"}`, "invalid_language", 400},
		"source":   {`{"message":"hi","source":"sms"}`, "invalid_source", 400},
	} {
		if status, out, _ := e.do("POST", "/api/v1/analyze", tc.body); status != tc.status || out["error"] != tc.code {
			t.Errorf("%s: %d %v", name, status, out)
		}
	}
	if status, _, _ := e.do("POST", "/api/v1/analyze", toBody(map[string]any{"message": strings.Repeat("ж", 10_000)})); status != 200 {
		t.Errorf("10,000 characters must be accepted, got %d", status)
	}
	if status, out, _ := e.do("POST", "/api/v1/analyze", `{"message":"hi"}`, "X-Session-ID", "x"); status != 400 || out["error"] != "invalid_session" {
		t.Errorf("session: %d %v", status, out)
	}
}

func TestMLFailureIs503AndNothingIsStored(t *testing.T) {
	e := setup(t)
	e.ml.err = mlclient.ErrUnavailable
	if code, out, _ := e.do("POST", "/api/v1/analyze", `{"message":"hi"}`); code != 503 || out["error"] != "analysis_unavailable" {
		t.Errorf("%d %v", code, out)
	}
	if code, out, _ := e.do("GET", "/readyz", ""); code != 503 || out["ml_service"] != "unavailable" || out["database"] != "ok" {
		t.Errorf("%d %v", code, out)
	}
	if code, _, _ := e.do("GET", "/healthz", ""); code != 200 || len(e.store.items) != 0 {
		t.Error("liveness must not depend on the ML service and nothing may be stored")
	}
}

func TestDatabaseErrorsAreNotShown(t *testing.T) {
	e := setup(t)
	_, _, _ = e.do("GET", "/readyz", "")
	e.store.failing = errors.New("password=secret")
	code, out, _ := e.do("POST", "/api/v1/analyze", `{"message":"hi"}`)
	if code != 500 || strings.Contains(fmt.Sprint(out), "secret") {
		t.Errorf("%d %v", code, out)
	}
}

// Over a real connection: a client that sends the body after the headers must still receive the 401.
func TestRejectedRequestIsAnsweredWithoutConnectionReset(t *testing.T) {
	srv := httptest.NewServer(setup(t).h)
	defer srv.Close()
	for range 20 {
		conn, err := net.Dial("tcp", srv.Listener.Addr().String())
		if err != nil {
			t.Fatal(err)
		}
		_, _ = fmt.Fprint(conn, "POST /api/v1/messages/ingest HTTP/1.1\r\nHost: x\r\nConnection: close\r\nContent-Length: 5000\r\n\r\n")
		time.Sleep(5 * time.Millisecond)
		_, _ = fmt.Fprint(conn, strings.Repeat("x", 5000))
		time.Sleep(5 * time.Millisecond)
		answer, err := io.ReadAll(conn)
		_ = conn.Close()
		if err != nil || !strings.HasPrefix(string(answer), "HTTP/1.1 401") {
			t.Fatalf("err=%v answer=%.40q", err, answer)
		}
	}
}

func ingestBody(over map[string]any) string {
	b := map[string]any{"message_id": "tg-1", "source": "telegram", "message": fraudMsg, "received_at": "2026-10-22T12:00:00Z"}
	for k, v := range over {
		b[k] = v
	}
	return toBody(b)
}

func TestIngestIsProtectedAndIdempotent(t *testing.T) {
	e := setup(t)
	for _, h := range [][]string{nil, {"X-API-Key", "wrong"}, {"X-Session-ID", sessionA}} {
		if code, _, _ := e.do("POST", "/api/v1/messages/ingest", ingestBody(nil), h...); code != 401 {
			t.Errorf("%v: got %d", h, code)
		}
	}
	code, first, _ := e.do("POST", "/api/v1/messages/ingest", ingestBody(nil), "X-API-Key", tgKey)
	if code != 200 || first["source"] != "telegram" || first["duplicate"] != nil {
		t.Fatalf("%d %v", code, first)
	}
	_, second, _ := e.do("POST", "/api/v1/messages/ingest", ingestBody(nil), "X-API-Key", tgKey)
	if second["id"] != first["id"] || second["duplicate"] != true || e.ml.calls != 1 || len(e.store.items) != 1 {
		t.Errorf("repeated delivery was analyzed again: %v", second)
	}
}

func TestIngestValidation(t *testing.T) {
	e := setup(t)
	for want, over := range map[string]map[string]any{
		"source_mismatch":     {"source": "sms"},
		"invalid_message_id":  {"message_id": ""},
		"invalid_received_at": {"received_at": "yesterday"},
		"empty_message":       {"message": ""},
	} {
		if code, out, _ := e.do("POST", "/api/v1/messages/ingest", ingestBody(over), "X-API-Key", tgKey); code < 400 || out["error"] != want {
			t.Errorf("%s: %d %v", want, code, out)
		}
	}
}

func TestHistoryFeedbackAndDeletionAreLimitedToTheOwner(t *testing.T) {
	e := setup(t)
	_, a, _ := e.do("POST", "/api/v1/analyze", `{"message":"hi"}`, "X-Session-ID", sessionA)
	report := toBody(map[string]any{"analysis_id": a["id"], "correct_label": "safe"})

	if code, _, _ := e.do("GET", "/api/v1/analyses", ""); code != 401 {
		t.Errorf("anonymous list: %d", code)
	}
	if _, out, _ := e.do("GET", "/api/v1/analyses", "", "X-Session-ID", sessionB); out["total"] != 0.0 || out["items"] == nil {
		t.Errorf("another session sees %v", out)
	}
	if code, _, _ := e.do("POST", "/api/v1/feedback", report, "X-Session-ID", sessionB); code != 404 {
		t.Errorf("another session reports: %d", code)
	}
	one := "/api/v1/analyses/" + a["id"].(string)
	for _, method := range []string{"GET", "DELETE"} {
		if code, _, _ := e.do(method, one, "", "X-Session-ID", sessionB); code != 404 {
			t.Errorf("another session: %s gives %d", method, code)
		}
	}
	if code, out, _ := e.do("GET", one, "", "X-Session-ID", sessionA); code != 200 || out["id"] != a["id"] {
		t.Errorf("%d %v", code, out)
	}
	if _, out, _ := e.do("DELETE", "/api/v1/analyses", "", "X-Session-ID", sessionB); out["deleted"] != 0.0 {
		t.Errorf("another session deletes %v", out)
	}
	if code, out, _ := e.do("POST", "/api/v1/feedback", report, "X-Session-ID", sessionA); code != 200 || out["status"] != "recorded" {
		t.Errorf("%d %v", code, out)
	}
	if _, out, _ := e.do("GET", "/api/v1/analyses?limit=50", "", "X-Session-ID", sessionA); out["total"] != 1.0 {
		t.Errorf("%v", out)
	}
	if _, out, _ := e.do("DELETE", "/api/v1/analyses", "", "X-Session-ID", sessionA); out["deleted"] != 1.0 {
		t.Errorf("%v", out)
	}
	for q, reason := range map[string]string{
		"limit=0": "invalid_page", "limit=101": "invalid_page", "limit=x": "invalid_page", "offset=-1": "invalid_page",
		"classification=spam": "invalid_filter", "source=email": "invalid_filter", "q=" + strings.Repeat("a", 101): "invalid_filter",
		"q=%00": "invalid_filter", "q=%ff": "invalid_filter", "from=2026-12-27": "invalid_filter", "to=yesterday": "invalid_filter",
	} {
		if code, out, _ := e.do("GET", "/api/v1/analyses?"+q, "", "X-Session-ID", sessionA); code != 400 || out["error"] != reason {
			t.Errorf("%s: %d %v", q, code, out)
		}
	}
	e.do("GET", "/api/v1/analyses?classification=safe&source=sms&q=+%D0%BA%D0%BE%D0%B4+&from=2026-12-27T00:00:00+05:00&to=2026-12-27T19:00:00Z",
		"", "X-Session-ID", sessionA)
	f := e.store.filter
	if f.Classification != "safe" || f.Source != "sms" || f.Text != "код" || f.From == nil || f.To == nil || f.To.Sub(*f.From) != 24*time.Hour {
		t.Errorf("%+v", f)
	}
}

func TestFeedbackValidation(t *testing.T) {
	e := setup(t)
	for _, tc := range []struct {
		body string
		code int
	}{
		{`{"analysis_id":"x","correct_label":"safe"}`, 404},
		{`{"analysis_id":"x","correct_label":"spam"}`, 400},
		{toBody(map[string]any{"analysis_id": "x", "correct_label": "safe", "comment": strings.Repeat("я", 501)}), 400},
	} {
		if code, _, _ := e.do("POST", "/api/v1/feedback", tc.body, "X-Session-ID", sessionA); code != tc.code {
			t.Errorf("%.60s: got %d, want %d", tc.body, code, tc.code)
		}
	}
}

func TestRateLimitReturns429WithRetryAfter(t *testing.T) {
	e := setup(t)
	for i := range rateLimit {
		// A forged X-Forwarded-For must not give a new quota.
		if code, _, _ := e.do("POST", "/api/v1/analyze", `{"message":"hi"}`, "X-Forwarded-For", fmt.Sprintf("10.0.0.%d", i)); code != 200 {
			t.Fatalf("request %d: %d", i+1, code)
		}
	}
	code, out, h := e.do("POST", "/api/v1/analyze", `{"message":"hi"}`, "X-Forwarded-For", "10.9.9.9")
	if code != 429 || out["error"] != "rate_limited" || h.Get("Retry-After") == "" {
		t.Errorf("%d %v %q", code, out, h.Get("Retry-After"))
	}
	if code, _, _ := e.do("GET", "/healthz", ""); code != 200 {
		t.Error("health checks must not be limited")
	}
}

func TestRateLimiterWindowSlides(t *testing.T) {
	now := time.Unix(0, 0)
	l := newRateLimiter(2, time.Minute)
	l.now = func() time.Time { return now }
	step := func(d time.Duration, want bool) {
		t.Helper()
		now = now.Add(d)
		if ok, _ := l.allow("a"); ok != want {
			t.Errorf("at %v: got %v", now, ok)
		}
	}
	step(0, true)
	step(30*time.Second, true)
	step(20*time.Second, false)
	step(10*time.Second, true) // the first request is 60 s old
	step(0, false)
	now = now.Add(3 * time.Minute)
	l.allow("b")
	if len(l.clients) != 1 {
		t.Errorf("idle clients are not removed: %d", len(l.clients))
	}
}

func TestCORSAllowsOnlyTheConfiguredOrigin(t *testing.T) {
	e := setup(t)
	code, _, h := e.do("OPTIONS", "/api/v1/analyze", "", "Origin", origin)
	if code != 204 || h.Get("Access-Control-Allow-Origin") != origin || h.Get("Access-Control-Allow-Credentials") != "true" ||
		!strings.Contains(h.Get("Access-Control-Allow-Headers"), "Authorization, Content-Type, X-API-Key, X-Session-ID") {
		t.Errorf("%d %v", code, h)
	}
	if _, _, h := e.do("OPTIONS", "/api/v1/analyze", "", "Origin", "http://evil.example"); h.Get("Access-Control-Allow-Origin") != "" {
		t.Error("unknown origin is allowed")
	}
}

func TestOpenAPIDescribesEveryRoute(t *testing.T) {
	var spec struct {
		Paths map[string]map[string]any `yaml:"paths"`
	}
	if err := yaml.Unmarshal(openAPI, &spec); err != nil {
		t.Fatal(err)
	}
	described := 0
	for _, methods := range spec.Paths {
		for name := range methods {
			if name != "parameters" {
				described++
			}
		}
	}
	routes := setup(t).h.Routes()
	for _, r := range routes {
		path := strings.ReplaceAll(r.Path, ":id", "{id}")
		if _, ok := spec.Paths[path][strings.ToLower(r.Method)]; !ok {
			t.Errorf("%s %s is not described", r.Method, r.Path)
		}
	}
	if described != len(routes) {
		t.Errorf("specification has %d operations, the router has %d", described, len(routes))
	}
}
