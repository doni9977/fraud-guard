package api

import (
	"io"
	"math"
	"net/http"
	"slices"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

func fail(c *gin.Context, status int, code, message string) {
	c.AbortWithStatusJSON(status, gin.H{"error": code, "message": message})
}

func securityHeaders(c *gin.Context) {
	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Cache-Control", "no-store")
	c.Next()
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
			c.Header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
			c.Header("Access-Control-Allow-Headers", "Accept, Content-Type, X-API-Key, X-Session-ID")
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

func (l *rateLimiter) middleware(c *gin.Context) {
	if ok, wait := l.allow(c.ClientIP()); !ok {
		c.Header("Retry-After", strconv.Itoa(int(math.Ceil(wait.Seconds()))))
		fail(c, http.StatusTooManyRequests, "rate_limited", "Too many requests, try again later.")
		return
	}
	c.Next()
}
