package api

import (
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/doni9977/fraud-guard/src/backend/internal/store"
)

const maxConnectionName = 100

type connectionJSON struct {
	ID          string     `json:"id"`
	ChannelType string     `json:"channel_type"`
	Name        string     `json:"name"`
	Status      string     `json:"status"`
	CreatedAt   time.Time  `json:"created_at"`
	LastSeenAt  *time.Time `json:"last_seen_at"`
	Messages    int        `json:"messages"`
}

func toConnection(x store.Connection) connectionJSON {
	if x.LastSeenAt != nil {
		seen := x.LastSeenAt.UTC()
		x.LastSeenAt = &seen
	}
	return connectionJSON{x.ID, x.ChannelType, x.Name, x.Status, x.CreatedAt.UTC(), x.LastSeenAt, x.Messages}
}

func (s *Server) connections(c *gin.Context) {
	items, err := s.store.ListConnections(c.Request.Context(), current(c).ID)
	if err != nil {
		s.internal(c, err)
		return
	}
	out := make([]connectionJSON, len(items))
	for i, x := range items {
		out[i] = toConnection(x)
	}
	c.JSON(http.StatusOK, gin.H{"items": out})
}

func (s *Server) connect(c *gin.Context) {
	var req struct {
		ChannelType string `json:"channel_type"`
		Name        string `json:"name"`
	}
	if !readJSON(c, &req) {
		return
	}
	if req.ChannelType != "telegram" && req.ChannelType != "sms" {
		fail(c, http.StatusBadRequest, "invalid_channel", "channel_type must be telegram or sms.")
		return
	}
	name, ok := readName(c, req.Name, 1, maxConnectionName)
	if !ok {
		return
	}
	userID := current(c).ID
	x, key, err := s.store.CreateConnection(c.Request.Context(), &userID, req.ChannelType, name)
	switch {
	case errors.Is(err, store.ErrLimit):
		fail(c, http.StatusConflict, "too_many_connections", "An account may have at most 10 active sources.")
	case err != nil:
		s.internal(c, err)
	default:
		c.JSON(http.StatusCreated, gin.H{"connection": toConnection(x), "api_key": key})
	}
}

func (s *Server) renameConnection(c *gin.Context) {
	var req struct {
		Name string `json:"name"`
	}
	if !readJSON(c, &req) {
		return
	}
	name, ok := readName(c, req.Name, 1, maxConnectionName)
	if !ok {
		return
	}
	s.changeConnection(c, func(id string) (store.Connection, error) {
		return s.store.RenameConnection(c.Request.Context(), current(c).ID, id, name)
	})
}

func (s *Server) disconnect(c *gin.Context) {
	s.changeConnection(c, func(id string) (store.Connection, error) {
		return s.store.RevokeOwnConnection(c.Request.Context(), current(c).ID, id)
	})
}

func (s *Server) changeConnection(c *gin.Context, change func(id string) (store.Connection, error)) {
	x, err := store.Connection{}, store.ErrNotFound
	if id := c.Param("id"); uuidRE.MatchString(id) {
		x, err = change(id)
	}
	switch {
	case errors.Is(err, store.ErrNotFound):
		fail(c, http.StatusNotFound, "connection_not_found", "The source was not found.")
	case err != nil:
		s.internal(c, err)
	default:
		c.JSON(http.StatusOK, toConnection(x))
	}
}
