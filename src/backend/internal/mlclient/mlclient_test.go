package mlclient

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"
)

const okBody = `{"p_fraud":0.8,"indicators":[],"top_terms":[],"model_version":"m1","language_supported":true}`

func serve(t *testing.T, h http.HandlerFunc) *Client {
	t.Helper()
	s := httptest.NewServer(h)
	t.Cleanup(s.Close)
	return New(s.URL, 100*time.Millisecond)
}

func TestPredictRetriesOnce(t *testing.T) {
	var calls atomic.Int32
	c := serve(t, func(w http.ResponseWriter, _ *http.Request) {
		if calls.Add(1) == 1 {
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		_, _ = w.Write([]byte(okBody))
	})
	p, err := c.Predict(context.Background(), "hi")
	if err != nil || *p.PFraud != 0.8 || calls.Load() != 2 {
		t.Fatalf("p=%+v err=%v calls=%d", p, err, calls.Load())
	}
}

func TestPredictTimesOutAfterTwoAttempts(t *testing.T) {
	var calls atomic.Int32
	c := serve(t, func(_ http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		select {
		case <-r.Context().Done():
		case <-time.After(400 * time.Millisecond):
		}
	})
	if _, err := c.Predict(context.Background(), "hi"); !errors.Is(err, ErrUnavailable) || calls.Load() != 2 {
		t.Fatalf("err=%v calls=%d", err, calls.Load())
	}
}

func TestPredictRejectsInvalidAnswersInsteadOfGuessing(t *testing.T) {
	for _, body := range []string{`{}`, `not json`, `{"p_fraud":1.5,"model_version":"m"}`, `{"model_version":"m"}`} {
		c := serve(t, func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte(body)) })
		if _, err := c.Predict(context.Background(), "hi"); !errors.Is(err, ErrUnavailable) {
			t.Errorf("%s: err=%v", body, err)
		}
	}
}

func TestModelsReturnsTheFallbackToo(t *testing.T) {
	c := serve(t, func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"model_version":"m1","algorithm":"a","thresholds":{"suspicious":0.3,"fraudulent":0.7},
			"fallback":{"model_version":"rules","algorithm":"r","thresholds":{"suspicious":0.4,"fraudulent":0.8}}}`))
	})
	m, err := c.Models(context.Background())
	if err != nil || len(m) != 2 || m[0].Version != "m1" || m[1].Thresholds.Fraudulent != 0.8 {
		t.Fatalf("m=%+v err=%v", m, err)
	}
}
