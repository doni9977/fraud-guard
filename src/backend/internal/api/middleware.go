package api

import (
	"io"
	"log/slog"
	"math"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

func fail(c *gin.Context, status int, code, message string) {
	c.AbortWithStatusJSON(status, gin.H{"error": code, "message": message})
}

// securityHeaders: the API answers with data only, so a browser must never run or frame an answer.
func (s *Server) securityHeaders(c *gin.Context) {
	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("X-Frame-Options", "DENY")
	c.Header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
	c.Header("Referrer-Policy", "no-referrer")
	c.Header("Cache-Control", "no-store")
	if s.https() {
		c.Header("Strict-Transport-Security", "max-age=31536000")
	}
	c.Next()
}

func (s *Server) https() bool { return strings.HasPrefix(s.webURL, "https://") }

// audit records a security event: who (the id of the account, empty when unknown) and from which address. E-mails,
// passwords, tokens and keys are never logged.
func (s *Server) audit(c *gin.Context, level slog.Level, event, userID string) {
	s.log.Log(c.Request.Context(), level, "security", "event", event, "user", userID, "ip", c.ClientIP())
}

// drainBody reads what a rejected request (401, 429) left unread. Otherwise the server closes the connection
// with data pending and the client sees a connection reset instead of the answer.
func drainBody(c *gin.Context) {
	c.Next()
	_, _ = io.Copy(io.Discard, io.LimitReader(c.Request.Body, maxBody))
}

func cors(origins []string) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Vary", "Origin")
		if origin := c.GetHeader("Origin"); origin != "" && slices.Contains(origins, origin) {
			c.Header("Access-Control-Allow-Origin", origin)
			c.Header("Access-Control-Allow-Credentials", "true") // the refresh cookie
			c.Header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
			c.Header("Access-Control-Allow-Headers", "Accept, Authorization, Content-Type, X-API-Key, X-Session-ID")
			c.Header("Access-Control-Expose-Headers", "Retry-After")
			c.Header("Access-Control-Max-Age", "600")
		}
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

// knownOrigin protects the endpoints that use the cookie from other websites, in addition to SameSite=Strict.
// Programs such as Postman do not send Origin.
func knownOrigin(origins []string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if origin := c.GetHeader("Origin"); origin != "" && !slices.Contains(origins, origin) {
			fail(c, http.StatusForbidden, "unknown_origin", "This website may not use the sign-in endpoints.")
		}
	}
}

// rateLimiter allows at most “limit“ requests per client in any window (NFR-4). It is a sliding log:
// a token bucket with a full burst would let almost twice as many requests through in the first minute.
type rateLimiter struct {
	mu        sync.Mutex
	limit     int
	window    time.Duration
	now       func() time.Time
	clients   map[string][]time.Time
	lastSweep time.Time
}

func newRateLimiter(limit int, window time.Duration) *rateLimiter {
	return &rateLimiter{limit: limit, window: window, now: time.Now, clients: map[string][]time.Time{}}
}

func (l *rateLimiter) allow(key string) (bool, time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.now()
	if now.Sub(l.lastSweep) > l.window {
		for k, hits := range l.clients {
			if now.Sub(hits[len(hits)-1]) >= l.window {
				delete(l.clients, k)
			}
		}
		l.lastSweep = now
	}
	hits := l.clients[key]
	for len(hits) > 0 && now.Sub(hits[0]) >= l.window {
		hits = hits[1:]
	}
	if len(hits) >= l.limit {
		l.clients[key] = hits
		return false, l.window - now.Sub(hits[0])
	}
	l.clients[key] = append(hits, now)
	return true, 0
}

// forget gives the client its full quota again.
func (l *rateLimiter) forget(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.clients, key)
}

// limited counts the request and answers 429 when the client has used up its quota.
func limited(c *gin.Context, l *rateLimiter, key string) bool {
	ok, wait := l.allow(key)
	if !ok {
		c.Header("Retry-After", strconv.Itoa(int(math.Ceil(wait.Seconds()))))
		fail(c, http.StatusTooManyRequests, "rate_limited", "Too many requests, try again later.")
	}
	return !ok
}

func (l *rateLimiter) middleware(c *gin.Context) {
	if !limited(c, l, c.ClientIP()) {
		c.Next()
	}
}
