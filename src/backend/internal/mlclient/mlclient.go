// Package mlclient calls the Python ML service. It never invents a result: when the service does not answer
// in time after one retry, the caller gets ErrUnavailable.
package mlclient

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"time"

	"github.com/doni9977/fraud-guard/src/backend/internal/policy"
)

const (
	DefaultTimeout = 3 * time.Second
	attempts       = 2
	maxResponse    = 1 << 20
)

var (
	ErrUnavailable = errors.New("ML service is unavailable")
	ErrRejected    = errors.New("ML service rejected the text")
)

type Indicator struct {
	Type     string `json:"type"`
	Title    string `json:"title"`
	Evidence string `json:"evidence"`
	Severity string `json:"severity"`
}

type Term struct {
	Term   string  `json:"term"`
	Weight float64 `json:"weight"`
}

type Prediction struct {
	PFraud            *float64    `json:"p_fraud"`
	Indicators        []Indicator `json:"indicators"`
	TopTerms          []Term      `json:"top_terms"`
	ModelVersion      string      `json:"model_version"`
	LanguageSupported bool        `json:"language_supported"`
}

type Model struct {
	Version     string            `json:"model_version"`
	Algorithm   string            `json:"algorithm"`
	Thresholds  policy.Thresholds `json:"thresholds"`
	TestMetrics json.RawMessage   `json:"test_metrics"`
}

type Client struct {
	baseURL string
	timeout time.Duration
	http    *http.Client
}

func New(baseURL string, timeout time.Duration) *Client {
	t := http.DefaultTransport.(*http.Transport).Clone()
	t.MaxIdleConns, t.MaxIdleConnsPerHost = 128, 128
	t.Proxy = nil // private network
	return &Client{baseURL: baseURL, timeout: timeout, http: &http.Client{Transport: t}}
}

func (c *Client) Predict(ctx context.Context, text string) (Prediction, error) {
	var p Prediction
	body, err := json.Marshal(map[string]string{"text": text})
	if err != nil {
		return p, err
	}
	if err := c.call(ctx, http.MethodPost, "/predict", body, &p); err != nil {
		return p, err
	}
	if p.PFraud == nil || *p.PFraud < 0 || *p.PFraud > 1 || p.ModelVersion == "" {
		return p, fmt.Errorf("%w: invalid prediction", ErrUnavailable)
	}
	return p, nil
}

// Models returns the current model and the rule-based fallback for unsupported languages.
func (c *Client) Models(ctx context.Context) ([]Model, error) {
	var h struct {
		Model
		Fallback *Model `json:"fallback"`
	}
	if err := c.call(ctx, http.MethodGet, "/healthz", nil, &h); err != nil {
		return nil, err
	}
	models := []Model{h.Model}
	if h.Fallback != nil {
		models = append(models, *h.Fallback)
	}
	for _, m := range models {
		if m.Version == "" || m.Thresholds.Suspicious <= 0 || m.Thresholds.Fraudulent < m.Thresholds.Suspicious ||
			m.Thresholds.Fraudulent > 1 {
			return nil, fmt.Errorf("%w: invalid thresholds of model %q", ErrUnavailable, m.Version)
		}
	}
	return models, nil
}

func (c *Client) call(ctx context.Context, method, path string, body []byte, out any) error {
	var err error
	for range attempts {
		if err = c.once(ctx, method, path, body, out); err == nil || errors.Is(err, ErrRejected) || ctx.Err() != nil {
			return err
		}
	}
	return err
}

func (c *Client) once(ctx context.Context, method, path string, body []byte, out any) error {
	ctx, cancel := context.WithTimeout(ctx, c.timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, method, c.baseURL+path, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("%w: %v", ErrUnavailable, err)
	}
	defer res.Body.Close()
	limited := io.LimitReader(res.Body, maxResponse)
	switch {
	case res.StatusCode == http.StatusUnprocessableEntity:
		return ErrRejected
	case res.StatusCode != http.StatusOK:
		_, _ = io.Copy(io.Discard, limited)
		return fmt.Errorf("%w: status %d", ErrUnavailable, res.StatusCode)
	}
	if err := json.NewDecoder(limited).Decode(out); err != nil {
		return fmt.Errorf("%w: %v", ErrUnavailable, err)
	}
	return nil
}
