package api

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"regexp"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"

	"github.com/doni9977/fraud-guard/src/backend/internal/auth"
	"github.com/doni9977/fraud-guard/src/backend/internal/redact"
	"github.com/doni9977/fraud-guard/src/backend/internal/store"
)

// These tests use a real PostgreSQL database: TEST_DATABASE_URL=postgres://... go test ./internal/api
// Every test gets its own schema, so the numbers on the administrator dashboard are not mixed up.

const (
	origin   = "http://localhost:5173"
	password = "корова-дерево-7"
	secret   = "0123456789abcdef0123456789abcdef"
)

type sentMail struct{ to, subject, body string }

type fakeMail struct{ sent []sentMail }

func (m *fakeMail) Send(_ context.Context, to, subject, body string) error {
	m.sent = append(m.sent, sentMail{to, subject, body})
	return nil
}

type site struct {
	t    *testing.T
	db   *store.Store
	conn *pgx.Conn // for looking into the tables
	ml   *fakeML
	mail *fakeMail
	logs *bytes.Buffer
	h    http.Handler
}

func newSite(t *testing.T) *site {
	t.Helper()
	address := os.Getenv("TEST_DATABASE_URL")
	if address == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	conn, err := pgx.Connect(ctx, address)
	if err != nil {
		t.Fatal(err)
	}
	schema := "api_" + strings.ToLower(rand.Text())
	if _, err := conn.Exec(ctx, "CREATE SCHEMA "+schema+"; SET search_path = "+schema); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := conn.Exec(ctx, "DROP SCHEMA "+schema+" CASCADE"); err != nil {
			t.Error(err)
		}
		_ = conn.Close(ctx)
	})
	u, err := url.Parse(address)
	if err != nil {
		t.Fatal(err)
	}
	q := u.Query()
	q.Set("search_path", schema)
	u.RawQuery = q.Encode()
	db, err := store.Open(ctx, u.String())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := db.Migrate(ctx); err != nil {
		t.Fatal(err)
	}
	tokens, err := auth.NewTokens(secret)
	if err != nil {
		t.Fatal(err)
	}
	s := &site{t: t, db: db, conn: conn, ml: &fakeML{p: 0.9}, mail: &fakeMail{}, logs: &bytes.Buffer{}}
	server := NewServer(db, s.ml, slog.New(slog.NewTextHandler(s.logs, nil)), tokens, s.mail, origin)
	server.background = func(f func()) { f() }
	if s.h, err = server.Router([]string{origin}, nil); err != nil {
		t.Fatal(err)
	}
	return s
}

func (s *site) count(sql string, args ...any) (n int) {
	s.t.Helper()
	if err := s.conn.QueryRow(context.Background(), sql, args...).Scan(&n); err != nil {
		s.t.Fatal(err)
	}
	return n
}

// browser behaves like the web application: it keeps the access token and the cookie.
type browser struct {
	*site
	token   string
	cookie  *http.Cookie
	session string
	key     string
}

func (s *site) browser() *browser { return &browser{site: s} }

func (b *browser) send(method, path string, body any, headers ...string) (int, map[string]any, http.Header) {
	b.t.Helper()
	raw, _ := json.Marshal(body)
	req := httptest.NewRequest(method, path, strings.NewReader(string(raw)))
	for name, value := range map[string]string{"X-Session-ID": b.session, "X-API-Key": b.key} {
		if value != "" {
			req.Header.Set(name, value)
		}
	}
	if b.token != "" {
		req.Header.Set("Authorization", "Bearer "+b.token)
	}
	if b.cookie != nil && strings.HasPrefix(path, b.cookie.Path) {
		req.AddCookie(b.cookie)
	}
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	w := httptest.NewRecorder()
	b.h.ServeHTTP(w, req)
	for _, c := range w.Result().Cookies() {
		if c.Name == refreshCookie {
			if b.cookie = c; c.MaxAge < 0 {
				b.cookie = nil
			}
		}
	}
	out := map[string]any{}
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		b.t.Fatalf("%s %s: %v: %s", method, path, err, w.Body)
	}
	if token, ok := out["access_token"].(string); ok {
		b.token = token
	}
	return w.Code, out, w.Header()
}

// want sends a request and checks the status and, for refusals, the error code.
func (b *browser) want(status int, code, method, path string, body any, headers ...string) map[string]any {
	b.t.Helper()
	got, out, _ := b.send(method, path, body, headers...)
	if got != status || code != "" && out["error"] != code {
		b.t.Errorf("%s %s: got %d %v, want %d %s", method, path, got, out, status, code)
	}
	return out
}

type m = map[string]any

func (s *site) signUp(email string) *browser {
	s.t.Helper()
	b := s.browser()
	b.want(201, "", "POST", "/api/v1/auth/register", m{"email": email, "password": password, "name": "Алия"})
	return b
}

func TestRegistrationAndSignIn(t *testing.T) {
	s := newSite(t)
	b := s.browser()
	code, out, h := b.send("POST", "/api/v1/auth/register", m{"email": " Alice@Example.com ", "password": password, "name": " Алия "})
	user, _ := out["user"].(m)
	if code != 201 || out["token_type"] != "Bearer" || out["expires_in"] != 900.0 || user["email"] != "alice@example.com" ||
		user["name"] != "Алия" || user["role"] != "user" {
		t.Fatalf("%d %v", code, out)
	}
	cookie := h.Get("Set-Cookie")
	for _, part := range []string{"HttpOnly", "SameSite=Strict", "Path=/api/v1/auth", "Max-Age=2592000"} {
		if !strings.Contains(cookie, part) {
			t.Errorf("the cookie has no %s: %s", part, cookie)
		}
	}
	if strings.Contains(fmt.Sprint(out), b.cookie.Value) {
		t.Error("scripts can see the refresh token")
	}
	if me := b.want(200, "", "GET", "/api/v1/users/me", nil); me["id"] != user["id"] || me["password_hash"] != nil {
		t.Errorf("%v", me)
	}

	b.want(409, "email_taken", "POST", "/api/v1/auth/register", m{"email": "ALICE@example.com", "password": password})
	wrong := s.browser().want(401, "invalid_credentials", "POST", "/api/v1/auth/login", m{"email": "alice@example.com", "password": "wrong password"})
	unknown := s.browser().want(401, "invalid_credentials", "POST", "/api/v1/auth/login", m{"email": "bob@example.com", "password": password})
	if fmt.Sprint(wrong) != fmt.Sprint(unknown) {
		t.Errorf("the answers show which accounts exist: %v, %v", wrong, unknown)
	}
	s.browser().want(200, "", "POST", "/api/v1/auth/login", m{"email": "Alice@example.com", "password": password})

	var hash string
	if err := s.conn.QueryRow(context.Background(), `SELECT password_hash FROM users`).Scan(&hash); err != nil || !strings.HasPrefix(hash, "$argon2id$") {
		t.Errorf("%q %v", hash, err)
	}
	if s.count(`SELECT count(*) FROM refresh_tokens WHERE token_hash = $1`, redact.Hash(b.cookie.Value)) != 1 {
		t.Error("the refresh token must be stored as a hash")
	}
}

func TestRegistrationValidation(t *testing.T) {
	b := newSite(t).browser()
	for _, email := range []string{"", "alice", "alice@", "@example.com", "alice@example", "a b@example.com", "a@b..kz",
		"alice@example.com\r\nBcc: x@example.com", "Alice <alice@example.com>", strings.Repeat("a", 250) + "@b.kz"} {
		b.want(400, "invalid_email", "POST", "/api/v1/auth/register", m{"email": email, "password": password})
	}
	b.want(400, "invalid_password", "POST", "/api/v1/auth/register", m{"email": "a@b.kz", "password": "short"})
	b.want(400, "common_password", "POST", "/api/v1/auth/register", m{"email": "a@b.kz", "password": "qwerty123"})
	b.want(400, "invalid_name", "POST", "/api/v1/auth/register", m{"email": "a@b.kz", "password": password, "name": "a\nb"})
	b.want(400, "invalid_name", "POST", "/api/v1/auth/register", m{"email": "a@b.kz", "password": password, "name": strings.Repeat("я", 81)})
	b.want(400, "invalid_json", "POST", "/api/v1/auth/register", "text")
	if n := b.count(`SELECT count(*) FROM users`); n != 0 {
		t.Errorf("%d accounts were created", n)
	}
}

func TestProtectedEndpointsNeedAValidToken(t *testing.T) {
	s := newSite(t)
	alice := s.signUp("alice@example.com")
	foreign, _ := auth.NewTokens(strings.Repeat("x", 32))
	forged, _ := foreign.Issue("00000000-0000-4000-8000-000000000000", "00000000-0000-4000-8000-000000000000")
	for _, header := range []string{"", "Bearer", "Bearer " + forged, "Basic " + alice.token, alice.token} {
		for _, path := range []string{"/api/v1/users/me", "/api/v1/connections", "/api/v1/admin/stats"} {
			code, out, h := s.browser().send("GET", path, nil, "Authorization", header)
			if code != 401 || out["error"] != "unauthorized" || h.Get("WWW-Authenticate") != "Bearer" {
				t.Errorf("%q %s: %d %v", header, path, code, out)
			}
		}
	}
	// A wrong token is an error also where an account is not needed: the message must not silently become anonymous.
	guest := s.browser()
	guest.session = sessionA
	guest.want(401, "unauthorized", "POST", "/api/v1/analyze", m{"message": "hi"}, "Authorization", "Bearer x")
	guest.want(401, "unauthorized", "GET", "/api/v1/analyses", nil, "Authorization", "Bearer x")
	if s.count(`SELECT count(*) FROM analyses`) != 0 {
		t.Error("the message was stored")
	}
}

func TestRefreshTokenWorksOnceAndTheftEndsTheSession(t *testing.T) {
	s := newSite(t)
	b := s.signUp("alice@example.com")
	stolen := *b.cookie
	b.want(200, "", "POST", "/api/v1/auth/refresh", nil)
	if b.cookie.Value == stolen.Value {
		t.Fatal("the refresh token was not replaced")
	}
	b.want(200, "", "GET", "/api/v1/users/me", nil)

	other := &browser{site: s, cookie: &stolen} // a second tab that sent the same cookie at the same moment
	other.want(200, "", "POST", "/api/v1/auth/refresh", nil)

	if _, err := s.conn.Exec(context.Background(), `UPDATE refresh_tokens SET used_at = used_at - interval '1 minute'`); err != nil {
		t.Fatal(err)
	}
	thief := &browser{site: s, cookie: &stolen}
	thief.want(401, "session_expired", "POST", "/api/v1/auth/refresh", nil)
	if thief.cookie != nil {
		t.Error("the useless cookie was not removed")
	}
	b.want(401, "session_expired", "POST", "/api/v1/auth/refresh", nil)
	b.want(401, "unauthorized", "GET", "/api/v1/users/me", nil)
	s.browser().want(401, "session_expired", "POST", "/api/v1/auth/refresh", nil)
}

func TestExpiredSessionIsRefused(t *testing.T) {
	s := newSite(t)
	b := s.signUp("alice@example.com")
	if _, err := s.conn.Exec(context.Background(), `UPDATE user_sessions SET expires_at = now() - interval '1 second'`); err != nil {
		t.Fatal(err)
	}
	b.want(401, "unauthorized", "GET", "/api/v1/users/me", nil)
	b.want(401, "session_expired", "POST", "/api/v1/auth/refresh", nil)
	s.browser().want(200, "", "POST", "/api/v1/auth/login", m{"email": "alice@example.com", "password": password})
	if n := s.count(`SELECT count(*) FROM user_sessions`); n != 1 {
		t.Errorf("expired sessions are kept: %d", n)
	}
}

func TestSignOutWorksAtOnce(t *testing.T) {
	s := newSite(t)
	b := s.signUp("alice@example.com")
	token := b.token
	b.token = "" // the cookie alone is enough
	b.want(200, "", "POST", "/api/v1/auth/logout", nil)
	if b.cookie != nil {
		t.Error("the cookie was not removed")
	}
	b.token = token
	b.want(401, "unauthorized", "GET", "/api/v1/users/me", nil)
	b.want(200, "", "POST", "/api/v1/auth/logout", nil)

	phone := s.browser()
	phone.want(200, "", "POST", "/api/v1/auth/login", m{"email": "alice@example.com", "password": password})
	phone.cookie = nil // and so is the token alone
	phone.want(200, "", "POST", "/api/v1/auth/logout", nil)
	phone.want(401, "unauthorized", "GET", "/api/v1/users/me", nil)
}

func TestProfileChanges(t *testing.T) {
	s := newSite(t)
	s.signUp("bob@example.com")
	alice := s.signUp("alice@example.com")
	const me = "/api/v1/users/me"
	if out := alice.want(200, "", "PATCH", me, m{"name": "Alice"}); out["name"] != "Alice" || out["email"] != "alice@example.com" {
		t.Errorf("%v", out)
	}
	alice.want(403, "wrong_password", "PATCH", me, m{"email": "new@example.com"})
	alice.want(409, "email_taken", "PATCH", me, m{"email": "bob@example.com", "current_password": password})
	alice.want(400, "invalid_email", "PATCH", me, m{"email": "x", "current_password": password})
	alice.want(202, "", "POST", "/api/v1/auth/password/forgot", m{"email": "alice@example.com"})
	if out := alice.want(200, "", "PATCH", me, m{"email": "New@example.com", "current_password": password}); out["email"] != "new@example.com" || out["name"] != "Alice" {
		t.Errorf("%v", out)
	}
	if s.count(`SELECT count(*) FROM password_resets`) != 0 {
		t.Error("the link sent to the old address still works")
	}
}

func TestPasswordChangeSignsOutOtherBrowsers(t *testing.T) {
	s := newSite(t)
	laptop, phone := s.signUp("alice@example.com"), s.browser()
	login := m{"email": "alice@example.com", "password": password}
	phone.want(200, "", "POST", "/api/v1/auth/login", login)
	const path = "/api/v1/users/me/password"
	laptop.want(403, "wrong_password", "POST", path, m{"current_password": "wrong", "new_password": "другой пароль"})
	laptop.want(400, "common_password", "POST", path, m{"current_password": password, "new_password": "password1"})
	laptop.want(200, "", "POST", path, m{"current_password": password, "new_password": "другой пароль"})
	laptop.want(200, "", "GET", "/api/v1/users/me", nil)
	laptop.want(200, "", "POST", "/api/v1/auth/refresh", nil)
	phone.want(401, "unauthorized", "GET", "/api/v1/users/me", nil)
	phone.want(401, "session_expired", "POST", "/api/v1/auth/refresh", nil)
	phone.token = ""
	phone.want(401, "invalid_credentials", "POST", "/api/v1/auth/login", login)
	phone.want(200, "", "POST", "/api/v1/auth/login", m{"email": "alice@example.com", "password": "другой пароль"})
}

func TestPasswordRecovery(t *testing.T) {
	s := newSite(t)
	alice, guest := s.signUp("alice@example.com"), s.browser()
	const forgot, reset = "/api/v1/auth/password/forgot", "/api/v1/auth/password/reset"
	known := guest.want(202, "", "POST", forgot, m{"email": "Alice@example.com", "language": "ru"})
	unknown := guest.want(202, "", "POST", forgot, m{"email": "bob@example.com"})
	if fmt.Sprint(known) != fmt.Sprint(unknown) || len(s.mail.sent) != 1 {
		t.Fatalf("%v %v %v", known, unknown, s.mail.sent)
	}
	mail := s.mail.sent[0]
	link := regexp.MustCompile(origin + `/reset-password#token=(\w+)`).FindStringSubmatch(mail.body)
	if mail.to != "alice@example.com" || !strings.Contains(mail.subject, "новый пароль") || link == nil {
		t.Fatalf("%+v", mail)
	}
	if s.count(`SELECT count(*) FROM password_resets WHERE token_hash = $1`, link[1]) != 0 {
		t.Error("the token itself is stored")
	}

	guest.want(400, "invalid_token", "POST", reset, m{"token": "x", "password": "другой пароль"})
	guest.want(400, "invalid_password", "POST", reset, m{"token": link[1], "password": "short"})
	guest.want(200, "", "POST", reset, m{"token": link[1], "password": "другой пароль"})
	guest.want(400, "invalid_token", "POST", reset, m{"token": link[1], "password": "третий пароль"})
	alice.want(401, "unauthorized", "GET", "/api/v1/users/me", nil)
	guest.want(401, "invalid_credentials", "POST", "/api/v1/auth/login", m{"email": "alice@example.com", "password": password})
	guest.want(200, "", "POST", "/api/v1/auth/login", m{"email": "alice@example.com", "password": "другой пароль"})

	guest.want(202, "", "POST", forgot, m{"email": "alice@example.com"})
	if _, err := s.conn.Exec(context.Background(), `UPDATE password_resets SET expires_at = now() - interval '1 second'`); err != nil {
		t.Fatal(err)
	}
	link = regexp.MustCompile(`token=(\w+)`).FindStringSubmatch(s.mail.sent[1].body)
	guest.want(400, "invalid_token", "POST", reset, m{"token": link[1], "password": "третий пароль"})
	for range 3 {
		guest.want(202, "", "POST", forgot, m{"email": "alice@example.com"})
	}
	guest.want(429, "rate_limited", "POST", forgot, m{"email": "alice@example.com"})
}

func TestPasswordGuessingIsStopped(t *testing.T) {
	s := newSite(t)
	alice := s.signUp("alice@example.com")
	s.signUp("bob@example.com")
	login := func(email, password string) (int, http.Header) {
		code, _, h := s.browser().send("POST", "/api/v1/auth/login", m{"email": email, "password": password})
		return code, h
	}
	for range 9 {
		login("alice@example.com", "wrong password")
	}
	if code, _ := login("alice@example.com", password); code != 200 {
		t.Fatalf("the owner is locked out after 9 mistakes: %d", code)
	}
	for i := range 10 { // the counter started again
		if code, _ := login("alice@example.com", "wrong password"); code != 401 {
			t.Fatalf("attempt %d: %d", i+1, code)
		}
	}
	if code, h := login("alice@example.com", password); code != 429 || h.Get("Retry-After") == "" {
		t.Errorf("%d %q", code, h.Get("Retry-After"))
	}
	if code, _ := login("bob@example.com", password); code != 200 {
		t.Errorf("another account is blocked: %d", code)
	}
	for range 10 {
		alice.want(403, "wrong_password", "POST", "/api/v1/users/me/delete", m{"current_password": "guess"})
	}
	alice.want(429, "rate_limited", "POST", "/api/v1/users/me/delete", m{"current_password": password})
}

func TestSignInsAreLoggedWithoutPersonalData(t *testing.T) {
	s := newSite(t)
	alice := s.signUp("alice@example.com")
	id, _ := alice.want(200, "", "GET", "/api/v1/users/me", nil)["id"].(string)
	login := func(password string) {
		s.browser().send("POST", "/api/v1/auth/login", m{"email": "alice@example.com", "password": password})
	}
	login(password)
	for range 11 {
		login("wrong password")
	}
	alice.want(403, "admin_only", "GET", "/api/v1/admin/stats", nil)
	logs := s.logs.String()
	for _, line := range []string{"event=registered user=" + id, "event=login user=" + id + " ip=192.0.2.1",
		"event=login_failed user=" + id, `event=login_blocked user=""`, "event=admin_denied user=" + id} {
		if !strings.Contains(logs, line) {
			t.Errorf("the log has no %q", line)
		}
	}
	for _, private := range []string{"alice@", password, "wrong password", alice.token, alice.cookie.Value} {
		if strings.Contains(logs, private) {
			t.Errorf("the log contains %q", private)
		}
	}
}

func TestHistoryMovesToTheAccountAndIsPrivate(t *testing.T) {
	s := newSite(t)
	s.signUp("alice@example.com")
	mallory := s.signUp("mallory@example.com")
	b := s.browser()
	b.session = sessionA
	first := b.want(200, "", "POST", "/api/v1/analyze", m{"message": "made before signing in"})
	b.want(200, "", "POST", "/api/v1/auth/login", m{"email": "alice@example.com", "password": password})
	second := b.want(200, "", "POST", "/api/v1/analyze", m{"message": "made after signing in"})

	list := b.want(200, "", "GET", "/api/v1/analyses", nil)
	if items := list["items"].([]any); list["total"] != 2.0 || items[0].(m)["id"] != second["id"] || items[1].(m)["id"] != first["id"] {
		t.Fatalf("%v", list)
	}
	guest := s.browser()
	guest.session = sessionA
	for name, stranger := range map[string]*browser{"another account": mallory, "the same browser after signing out": guest} {
		if out := stranger.want(200, "", "GET", "/api/v1/analyses", nil); out["total"] != 0.0 {
			t.Errorf("%s sees %v", name, out)
		}
		path := "/api/v1/analyses/" + first["id"].(string)
		stranger.want(404, "analysis_not_found", "GET", path, nil)
		stranger.want(404, "analysis_not_found", "DELETE", path, nil)
		stranger.want(404, "analysis_not_found", "POST", "/api/v1/feedback", m{"analysis_id": first["id"], "correct_label": "safe"})
		if out := stranger.want(200, "", "DELETE", "/api/v1/analyses", nil); out["deleted"] != 0.0 {
			t.Errorf("%s deletes %v", name, out)
		}
	}

	path := "/api/v1/analyses/" + first["id"].(string)
	if out := b.want(200, "", "GET", path, nil); out["preview"] != "made before signing in" || out["confidence"] != first["confidence"] {
		t.Errorf("%v", out)
	}
	b.want(200, "", "POST", "/api/v1/feedback", m{"analysis_id": first["id"], "correct_label": "safe", "comment": "from a friend"})
	if s.count(`SELECT count(*) FROM feedback JOIN users ON users.id = user_id WHERE email = 'alice@example.com'`) != 1 {
		t.Error("the report has no author")
	}
	b.want(200, "", "DELETE", path, nil)
	b.want(404, "analysis_not_found", "GET", path, nil)
	b.want(404, "analysis_not_found", "GET", "/api/v1/analyses/x", nil)
	if out := b.want(200, "", "GET", "/api/v1/analyses", nil); out["total"] != 1.0 {
		t.Errorf("%v", out)
	}
}

func TestConnectedSources(t *testing.T) {
	s := newSite(t)
	alice, mallory := s.signUp("alice@example.com"), s.signUp("mallory@example.com")
	const path = "/api/v1/connections"
	alice.want(400, "invalid_channel", "POST", path, m{"channel_type": "fax", "name": "x"})
	alice.want(400, "invalid_name", "POST", path, m{"channel_type": "sms", "name": " "})
	created := alice.want(201, "", "POST", path, m{"channel_type": "telegram", "name": "Бот"})
	id := created["connection"].(m)["id"].(string)

	bot := s.browser()
	bot.key = created["api_key"].(string)
	message := m{"message_id": "1", "source": "telegram", "message": fraudMsg, "received_at": "2026-12-27T12:00:00Z"}
	result := bot.want(200, "", "POST", "/api/v1/messages/ingest", message)
	list := alice.want(200, "", "GET", "/api/v1/analyses", nil)
	if items := list["items"].([]any); len(items) != 1 || items[0].(m)["id"] != result["id"] || items[0].(m)["source"] != "telegram" {
		t.Errorf("the message of the bot is not in the history: %v", list)
	}
	sources := alice.want(200, "", "GET", path, nil)
	if x := sources["items"].([]any)[0].(m); x["messages"] != 1.0 || x["last_seen_at"] == nil || x["status"] != "active" || x["name"] != "Бот" {
		t.Errorf("%v", x)
	}
	if strings.Contains(fmt.Sprint(sources), "fg_") {
		t.Error("the API key is shown again")
	}

	if out := mallory.want(200, "", "GET", path, nil); len(out["items"].([]any)) != 0 {
		t.Errorf("%v", out)
	}
	mallory.want(404, "connection_not_found", "PATCH", path+"/"+id, m{"name": "mine"})
	mallory.want(404, "connection_not_found", "DELETE", path+"/"+id, nil)
	alice.want(404, "connection_not_found", "DELETE", path+"/x", nil)
	if out := alice.want(200, "", "PATCH", path+"/"+id, m{"name": "Семейный бот"}); out["name"] != "Семейный бот" {
		t.Errorf("%v", out)
	}
	if out := alice.want(200, "", "DELETE", path+"/"+id, nil); out["status"] != "revoked" {
		t.Errorf("%v", out)
	}
	bot.want(401, "unauthorized", "POST", "/api/v1/messages/ingest", message)
	if out := alice.want(200, "", "GET", "/api/v1/analyses", nil); out["total"] != 1.0 {
		t.Error("disconnecting must not delete the history")
	}

	for range store.MaxConnections {
		alice.want(201, "", "POST", path, m{"channel_type": "sms", "name": "phone"})
	}
	alice.want(409, "too_many_connections", "POST", path, m{"channel_type": "sms", "name": "one more"})
}

func TestStatisticsAndAdministratorDashboard(t *testing.T) {
	s := newSite(t)
	alice, admin := s.signUp("alice@example.com"), s.signUp("admin@example.com")
	analyze := func(b *browser, p float64) string {
		s.ml.p = p
		return b.want(200, "", "POST", "/api/v1/analyze", m{"message": "code 1234"})["id"].(string)
	}
	empty := alice.want(200, "", "GET", "/api/v1/stats", nil)
	if empty["total"] != 0.0 || empty["fraud_rate"] != nil || empty["average_risk"] != nil || len(empty["trend"].([]any)) != 30 {
		t.Errorf("%v", empty)
	}
	safe, fraud := analyze(alice, 0.1), analyze(alice, 0.9)
	analyze(admin, 0.9)

	stats := alice.want(200, "", "GET", "/api/v1/stats?days=7&tz_offset=300", nil)
	trend := stats["trend"].([]any)
	today := trend[len(trend)-1].(m)
	if stats["total"] != 2.0 || stats["fraud_rate"] != 0.5 || stats["average_confidence"] != 0.9 || stats["average_risk"] != 0.5 ||
		stats["by_source"].(m)["web"] != 2.0 || len(trend) != 7 || today["safe"] != 1.0 || today["fraudulent"] != 1.0 {
		t.Errorf("%v", stats)
	}
	for _, q := range []string{"days=0", "days=91", "days=x", "tz_offset=841"} {
		alice.want(400, "invalid_period", "GET", "/api/v1/stats?"+q, nil)
	}

	alice.want(200, "", "POST", "/api/v1/feedback", m{"analysis_id": fraud, "correct_label": "safe", "comment": "a real bank"})
	alice.want(200, "", "POST", "/api/v1/feedback", m{"analysis_id": safe, "correct_label": "fraudulent"})
	admin.want(403, "admin_only", "GET", "/api/v1/admin/stats", nil)
	admin.want(403, "admin_only", "GET", "/api/v1/admin/feedback", nil)
	if err := s.db.SetRole(context.Background(), "admin@example.com", store.RoleAdmin); err != nil {
		t.Fatal(err)
	}
	all := admin.want(200, "", "GET", "/api/v1/admin/stats", nil) // the role works without signing in again
	feedback, model := all["feedback"].(m), all["models"].([]any)[0].(m)
	if all["total"] != 3.0 || all["users"] != 2.0 || all["active_connections"] != 0.0 || feedback["total"] != 2.0 ||
		feedback["false_positives"] != 1.0 || feedback["false_negatives"] != 1.0 || model["version"] != "m1" ||
		model["analyses"] != 3.0 || model["feedback"].(m)["total"] != 2.0 {
		t.Errorf("%v", all)
	}
	reports := admin.want(200, "", "GET", "/api/v1/admin/feedback?limit=1", nil)
	report := reports["items"].([]any)[0].(m)
	if reports["total"] != 2.0 || report["correct_label"] != "fraudulent" || report["analysis"].(m)["preview"] != "code ####" {
		t.Errorf("%v", reports)
	}
	if strings.Contains(fmt.Sprint(reports), "alice") {
		t.Error("the administrator sees who sent the report")
	}
	admin.want(400, "invalid_page", "GET", "/api/v1/admin/feedback?limit=101", nil)
}

func TestTrendUsesTheTimeZoneOfTheViewer(t *testing.T) {
	s := newSite(t)
	b := s.signUp("alice@example.com")
	b.want(200, "", "POST", "/api/v1/analyze", m{"message": "hi"})
	// Half past eight in the evening of the day before yesterday in UTC is already the next day in Almaty (UTC+5).
	if _, err := s.conn.Exec(context.Background(), `UPDATE analyses SET created_at =
		(date_trunc('day', now() AT TIME ZONE 'UTC') - interval '2 days' + interval '20 hours 30 minutes') AT TIME ZONE 'UTC'`); err != nil {
		t.Fatal(err)
	}
	day := func(query string) string {
		for _, d := range b.want(200, "", "GET", "/api/v1/stats?days=5&"+query, nil)["trend"].([]any) {
			if d.(m)["fraudulent"] == 1.0 {
				return d.(m)["date"].(string)
			}
		}
		return ""
	}
	if utc, almaty := day("tz_offset=0"), day("tz_offset=300"); utc == "" || almaty <= utc {
		t.Errorf("UTC %q, Almaty %q", utc, almaty)
	}
}

func TestAccountDeletionRemovesEverything(t *testing.T) {
	s := newSite(t)
	alice, bob := s.signUp("alice@example.com"), s.signUp("bob@example.com")
	bob.want(200, "", "POST", "/api/v1/analyze", m{"message": "hi"})
	own := alice.want(200, "", "POST", "/api/v1/analyze", m{"message": "hi"})
	alice.want(200, "", "POST", "/api/v1/feedback", m{"analysis_id": own["id"], "correct_label": "safe"})
	created := alice.want(201, "", "POST", "/api/v1/connections", m{"channel_type": "sms", "name": "phone"})
	phone := s.browser()
	phone.key = created["api_key"].(string)
	message := m{"message_id": "1", "source": "sms", "message": "hi", "received_at": "2026-12-27T12:00:00Z"}
	phone.want(200, "", "POST", "/api/v1/messages/ingest", message)

	alice.want(403, "wrong_password", "POST", "/api/v1/users/me/delete", m{"current_password": "wrong"})
	alice.want(200, "", "POST", "/api/v1/users/me/delete", m{"current_password": password})
	alice.want(401, "unauthorized", "GET", "/api/v1/users/me", nil)
	phone.want(401, "unauthorized", "POST", "/api/v1/messages/ingest", message)
	s.browser().want(401, "invalid_credentials", "POST", "/api/v1/auth/login", m{"email": "alice@example.com", "password": password})
	for table, want := range map[string]int{"users": 1, "analyses": 1, "feedback": 0, "channel_connections": 0, "user_sessions": 1} {
		if n := s.count("SELECT count(*) FROM " + table); n != want {
			t.Errorf("%s: %d rows, want %d", table, n, want)
		}
	}
	bob.want(200, "", "GET", "/api/v1/users/me", nil)
}

func TestSignInEndpointsRefuseOtherWebsites(t *testing.T) {
	b := newSite(t).signUp("alice@example.com")
	b.want(403, "unknown_origin", "POST", "/api/v1/auth/refresh", nil, "Origin", "http://evil.example")
	code, _, h := b.send("POST", "/api/v1/auth/refresh", nil, "Origin", origin)
	if code != 200 || h.Get("Access-Control-Allow-Credentials") != "true" || h.Get("Access-Control-Allow-Origin") != origin {
		t.Errorf("%d %v", code, h)
	}
}
