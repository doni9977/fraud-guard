package api

import (
	"cmp"
	"context"
	"crypto/rand"
	"errors"
	"log/slog"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	"github.com/doni9977/fraud-guard/src/backend/internal/auth"
	"github.com/doni9977/fraud-guard/src/backend/internal/redact"
	"github.com/doni9977/fraud-guard/src/backend/internal/store"
)

const (
	refreshCookie = "fg_refresh"
	refreshPath   = "/api/v1/auth" // the cookie is sent only to these endpoints
	refreshTTL    = 30 * 24 * time.Hour
	refreshGrace  = 30 * time.Second
	resetTTL      = 30 * time.Minute
	maxEmail      = 254
	maxName       = 80
)

var emailRE = regexp.MustCompile(`^[a-z0-9.!#$%&'*+/=?^_{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$`)

type userJSON struct {
	ID        string    `json:"id"`
	Email     string    `json:"email"`
	Name      string    `json:"name"`
	Role      string    `json:"role"`
	CreatedAt time.Time `json:"created_at"`
}

func toUser(u store.User) userJSON {
	return userJSON{u.ID, u.Email, u.Name, u.Role, u.CreatedAt.UTC()}
}

// --- validation

func readEmail(c *gin.Context, value string) (string, bool) {
	email := strings.ToLower(strings.TrimSpace(value))
	if len(email) > maxEmail || !emailRE.MatchString(email) {
		fail(c, http.StatusBadRequest, "invalid_email", "Enter a valid e-mail address.")
		return "", false
	}
	return email, true
}

// readName accepts a name of a person or of a connection.
func readName(c *gin.Context, value string, minimum, maximum int) (string, bool) {
	name := strings.TrimSpace(value)
	n := utf8.RuneCountInString(name)
	if n < minimum || n > maximum || strings.ContainsFunc(name, unicode.IsControl) {
		fail(c, http.StatusBadRequest, "invalid_name", "The name is empty, too long or contains control characters.")
		return "", false
	}
	return name, true
}

func readPassword(c *gin.Context, password, email string) bool {
	switch code := auth.PasswordProblem(password, email); code {
	case "":
		return true
	case "common_password":
		fail(c, http.StatusBadRequest, code, "This password is easy to guess. Choose another one.")
	default:
		fail(c, http.StatusBadRequest, code, "The password must have 8 to 128 characters.")
	}
	return false
}

// --- tokens

// user finds the account of the access token. The token proves who the user is, the session in the database
// proves that they have not signed out since.
func (s *Server) user(c *gin.Context) (user store.User, session string, ok bool) {
	userID, session, err := s.tokens.Parse(bearer(c))
	if err == nil {
		user, err = s.store.SessionUser(c.Request.Context(), session, userID)
	}
	switch {
	case err == nil:
		return user, session, true
	case errors.Is(err, auth.ErrInvalidToken), errors.Is(err, store.ErrNotFound):
		c.Header("WWW-Authenticate", "Bearer")
		fail(c, http.StatusUnauthorized, "unauthorized", "The access token is missing, wrong or expired. Sign in again.")
	default:
		s.internal(c, err)
	}
	return user, "", false
}

func bearer(c *gin.Context) string {
	scheme, token, _ := strings.Cut(c.GetHeader("Authorization"), " ")
	if !strings.EqualFold(scheme, "Bearer") {
		return ""
	}
	return strings.TrimSpace(token)
}

func (s *Server) requireUser(c *gin.Context) {
	if user, session, ok := s.user(c); ok {
		c.Set("user", user)
		c.Set("session", session)
		c.Next()
	}
}

func (s *Server) requireAdmin(c *gin.Context) {
	if user := current(c); user.Role != store.RoleAdmin {
		s.audit(c, slog.LevelWarn, "admin_denied", user.ID)
		fail(c, http.StatusForbidden, "admin_only", "Only an administrator may do this.")
	}
}

func current(c *gin.Context) store.User { return c.MustGet("user").(store.User) }

// signIn opens a session and moves the analyses made in this browser without an account to the account.
func (s *Server) signIn(c *gin.Context, status int, user store.User) {
	refresh := rand.Text()
	session, err := s.store.StartSession(c.Request.Context(), user.ID, redact.Hash(refresh), refreshTTL)
	if id := c.GetHeader("X-Session-ID"); err == nil && uuidRE.MatchString(id) {
		err = s.store.AttachSession(c.Request.Context(), user.ID, id)
	}
	if err != nil {
		s.internal(c, err)
		return
	}
	s.sendTokens(c, status, user, session, refresh)
}

// sendTokens answers with the access token. The refresh token goes into a cookie that JavaScript cannot read, so
// a script injected into the page cannot steal it.
func (s *Server) sendTokens(c *gin.Context, status int, user store.User, session, refresh string) {
	access, err := s.tokens.Issue(user.ID, session)
	if err != nil {
		s.internal(c, err)
		return
	}
	s.setRefresh(c, refresh, int(refreshTTL.Seconds()))
	c.JSON(status, gin.H{"access_token": access, "token_type": "Bearer", "expires_in": int(auth.AccessTTL.Seconds()),
		"user": toUser(user)})
}

// setRefresh sets the cookie, or removes it when maxAge is negative.
func (s *Server) setRefresh(c *gin.Context, value string, maxAge int) {
	http.SetCookie(c.Writer, &http.Cookie{Name: refreshCookie, Value: value, Path: refreshPath, MaxAge: maxAge,
		HttpOnly: true, SameSite: http.SameSiteStrictMode, Secure: s.https()})
}

// --- registration, sign-in and sign-out

func (s *Server) register(c *gin.Context) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
		Name     string `json:"name"`
	}
	if !readJSON(c, &req) {
		return
	}
	email, ok := readEmail(c, req.Email)
	if !ok {
		return
	}
	name, ok := readName(c, req.Name, 0, maxName)
	if !ok || !readPassword(c, req.Password, email) || limited(c, s.registrations, c.ClientIP()) {
		return
	}
	user, err := s.store.CreateUser(c.Request.Context(), email, name, auth.HashPassword(req.Password))
	switch {
	case errors.Is(err, store.ErrTaken):
		fail(c, http.StatusConflict, "email_taken", "An account with this e-mail already exists.")
	case err != nil:
		s.internal(c, err)
	default:
		s.audit(c, slog.LevelInfo, "registered", user.ID)
		s.signIn(c, http.StatusCreated, user)
	}
}

func (s *Server) login(c *gin.Context) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if !readJSON(c, &req) {
		return
	}
	email, ok := readEmail(c, req.Email)
	if !ok {
		return
	}
	attempt := c.ClientIP() + " " + email
	if limited(c, s.logins, c.ClientIP()) || limited(c, s.passwords, attempt) {
		s.audit(c, slog.LevelWarn, "login_blocked", "")
		return
	}
	user, err := s.store.UserByEmail(c.Request.Context(), email)
	if err != nil && !errors.Is(err, store.ErrNotFound) {
		s.internal(c, err)
		return
	}
	// The same answer after the same work for an unknown e-mail and for a wrong password.
	if !auth.VerifyPassword(cmp.Or(user.PasswordHash, auth.Decoy()), req.Password) || user.ID == "" {
		s.audit(c, slog.LevelWarn, "login_failed", user.ID)
		fail(c, http.StatusUnauthorized, "invalid_credentials", "The e-mail or the password is wrong.")
		return
	}
	s.passwords.forget(attempt)
	s.audit(c, slog.LevelInfo, "login", user.ID)
	s.signIn(c, http.StatusOK, user)
}

func (s *Server) refresh(c *gin.Context) {
	old, _ := c.Cookie(refreshCookie)
	refresh := rand.Text()
	user, session, err := s.store.RotateToken(c.Request.Context(), redact.Hash(old), redact.Hash(refresh), refreshTTL, refreshGrace)
	switch {
	case errors.Is(err, store.ErrNotFound), errors.Is(err, store.ErrReused):
		if errors.Is(err, store.ErrReused) {
			s.audit(c, slog.LevelWarn, "refresh_token_reused", user.ID) // the session is closed
		}
		s.setRefresh(c, "", -1)
		fail(c, http.StatusUnauthorized, "session_expired", "The session has ended. Sign in again.")
	case err != nil:
		s.internal(c, err)
	default:
		s.sendTokens(c, http.StatusOK, user, session, refresh)
	}
}

// logout ends the session of the access token or of the cookie. It succeeds also when nobody is signed in.
func (s *Server) logout(c *gin.Context) {
	_, session, _ := s.tokens.Parse(bearer(c))
	refresh, _ := c.Cookie(refreshCookie)
	if err := s.store.EndSession(c.Request.Context(), session, redact.Hash(refresh)); err != nil {
		s.internal(c, err)
		return
	}
	s.setRefresh(c, "", -1)
	c.JSON(http.StatusOK, gin.H{"status": "signed_out"})
}

// --- password recovery

// forgot always gives the same answer and does the work afterwards, so neither the text nor the time shows
// whether the account exists.
func (s *Server) forgot(c *gin.Context) {
	var req struct {
		Email    string `json:"email"`
		Language string `json:"language"`
	}
	if !readJSON(c, &req) {
		return
	}
	email, ok := readEmail(c, req.Email)
	if !ok || limited(c, s.resets, email) {
		return
	}
	ctx := context.WithoutCancel(c.Request.Context())
	s.background(func() { s.sendReset(ctx, email, req.Language) })
	c.JSON(http.StatusAccepted, gin.H{"status": "accepted"})
}

func (s *Server) sendReset(ctx context.Context, email, language string) {
	token := rand.Text()
	err := s.store.CreateReset(ctx, email, redact.Hash(token), resetTTL)
	if errors.Is(err, store.ErrNotFound) {
		return
	}
	if err != nil {
		s.log.Error("password reset failed", "error", err)
		return
	}
	link := s.webURL + "/reset-password#token=" + token // the part after # is not sent to servers and proxies
	switch {
	case s.mail != nil:
		text, ok := resetMail[language]
		if !ok {
			text = resetMail["en"]
		}
		if err := s.mail.Send(ctx, email, text.subject, strings.ReplaceAll(text.body, "{link}", link)); err != nil {
			s.log.Error("the password reset message was not sent", "error", err)
		}
	case strings.HasPrefix(s.webURL, "http://localhost"), strings.HasPrefix(s.webURL, "http://127.0.0.1"):
		s.log.Warn("SMTP is not configured, open the link for the new password yourself", "link", link)
	default:
		s.log.Error("SMTP is not configured, the password reset message was not sent")
	}
}

var resetMail = map[string]struct{ subject, body string }{
	"en": {"FraudGuard: new password", "Someone asked to change the password of your FraudGuard account.\n\n" +
		"To choose a new password, open this link within 30 minutes:\n{link}\n\n" +
		"If it was not you, ignore this message. Your password stays the same.\n"},
	"ru": {"FraudGuard: новый пароль", "Кто-то запросил смену пароля для вашего аккаунта FraudGuard.\n\n" +
		"Чтобы задать новый пароль, откройте ссылку в течение 30 минут:\n{link}\n\n" +
		"Если это были не вы, ничего не делайте. Пароль останется прежним.\n"},
	"kk": {"FraudGuard: жаңа құпиясөз", "Біреу FraudGuard аккаунтыңыздың құпиясөзін өзгертуді сұрады.\n\n" +
		"Жаңа құпиясөз орнату үшін сілтемені 30 минут ішінде ашыңыз:\n{link}\n\n" +
		"Егер бұл сіз болмасаңыз, ештеңе істемеңіз. Құпиясөз өзгермейді.\n"},
}

func (s *Server) resetPassword(c *gin.Context) {
	var req struct {
		Token    string `json:"token"`
		Password string `json:"password"`
	}
	if !readJSON(c, &req) || !readPassword(c, req.Password, "") {
		return
	}
	userID, err := s.store.ResetPassword(c.Request.Context(), redact.Hash(strings.TrimSpace(req.Token)), auth.HashPassword(req.Password))
	switch {
	case errors.Is(err, store.ErrNotFound):
		fail(c, http.StatusBadRequest, "invalid_token", "The link is wrong, expired or was already used.")
	case err != nil:
		s.internal(c, err)
	default:
		s.audit(c, slog.LevelInfo, "password_reset", userID)
		c.JSON(http.StatusOK, gin.H{"status": "password_changed"})
	}
}

// --- profile

func (s *Server) profile(c *gin.Context) { c.JSON(http.StatusOK, toUser(current(c))) }

// confirmed checks the current password before a change that could take the account away from its owner.
func (s *Server) confirmed(c *gin.Context, password string) bool {
	user := current(c)
	if limited(c, s.passwords, user.ID) {
		return false
	}
	if !auth.VerifyPassword(user.PasswordHash, password) {
		s.audit(c, slog.LevelWarn, "wrong_password", user.ID)
		// Not 401: the access token is fine and refreshing it would not help.
		fail(c, http.StatusForbidden, "wrong_password", "The current password is wrong.")
		return false
	}
	s.passwords.forget(user.ID)
	return true
}

func (s *Server) updateProfile(c *gin.Context) {
	user := current(c)
	req := struct {
		Name            string `json:"name"`
		Email           string `json:"email"`
		CurrentPassword string `json:"current_password"`
	}{Name: user.Name, Email: user.Email} // fields missing in the request stay as they are
	if !readJSON(c, &req) {
		return
	}
	name, ok := readName(c, req.Name, 0, maxName)
	if !ok {
		return
	}
	email, ok := readEmail(c, req.Email)
	if !ok || email != user.Email && !s.confirmed(c, req.CurrentPassword) {
		return
	}
	user, err := s.store.UpdateUser(c.Request.Context(), user.ID, email, name)
	switch {
	case errors.Is(err, store.ErrTaken):
		fail(c, http.StatusConflict, "email_taken", "An account with this e-mail already exists.")
	case err != nil:
		s.internal(c, err)
	default:
		c.JSON(http.StatusOK, toUser(user))
	}
}

func (s *Server) changePassword(c *gin.Context) {
	var req struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
	user := current(c)
	if !readJSON(c, &req) || !readPassword(c, req.NewPassword, user.Email) || !s.confirmed(c, req.CurrentPassword) {
		return
	}
	if err := s.store.SetPassword(c.Request.Context(), user.ID, auth.HashPassword(req.NewPassword), c.GetString("session")); err != nil {
		s.internal(c, err)
		return
	}
	s.audit(c, slog.LevelInfo, "password_changed", user.ID)
	c.JSON(http.StatusOK, gin.H{"status": "password_changed"})
}

// deleteAccount is a POST request because the password must not be in the address and OpenAPI 3.0 does not allow a
// body in DELETE.
func (s *Server) deleteAccount(c *gin.Context) {
	var req struct {
		CurrentPassword string `json:"current_password"`
	}
	if !readJSON(c, &req) || !s.confirmed(c, req.CurrentPassword) {
		return
	}
	if err := s.store.DeleteUser(c.Request.Context(), current(c).ID); err != nil {
		s.internal(c, err)
		return
	}
	s.audit(c, slog.LevelInfo, "account_deleted", current(c).ID)
	s.setRefresh(c, "", -1)
	c.JSON(http.StatusOK, gin.H{"status": "deleted"})
}
