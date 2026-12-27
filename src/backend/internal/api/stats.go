package api

import (
	"encoding/json"
	"math"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/doni9977/fraud-guard/src/backend/internal/policy"
	"github.com/doni9977/fraud-guard/src/backend/internal/store"
)

const (
	maxDays   = 90
	maxOffset = 14 * 60 // minutes, the largest time zone offset
)

type dayJSON struct {
	Date       string `json:"date"`
	Safe       int    `json:"safe"`
	Suspicious int    `json:"suspicious"`
	Fraudulent int    `json:"fraudulent"`
}

type statsJSON struct {
	Total    int            `json:"total"`
	ByClass  map[string]int `json:"by_class"`
	BySource map[string]int `json:"by_source"`
	// null while there are no analyses
	FraudRate         *float64  `json:"fraud_rate"`
	AverageConfidence *float64  `json:"average_confidence"`
	AverageRisk       *float64  `json:"average_risk"`
	Trend             []dayJSON `json:"trend"`
}

type feedbackStats struct {
	Total          int `json:"total"`
	Confirmed      int `json:"confirmed"`       // the user agreed with the result
	FalsePositives int `json:"false_positives"` // a safe message was marked as risky
	FalseNegatives int `json:"false_negatives"` // a risky message was marked as safe
	WrongLevel     int `json:"wrong_level"`     // suspicious instead of fraudulent or the other way round
}

type modelJSON struct {
	Version      string            `json:"version"`
	Algorithm    string            `json:"algorithm"`
	Thresholds   policy.Thresholds `json:"thresholds"`
	TestMetrics  json.RawMessage   `json:"test_metrics"`
	RegisteredAt time.Time         `json:"registered_at"`
	Analyses     int               `json:"analyses"`
	Feedback     feedbackStats     `json:"feedback"`
}

// stats describes the analyses of the caller (UC-03).
func (s *Server) stats(c *gin.Context) {
	if owner, ok := s.owner(c); ok {
		if out, _, ok := s.collect(c, owner, false); ok {
			c.JSON(http.StatusOK, out)
		}
	}
}

// adminStats describes the whole service (UC-08, FR-08).
func (s *Server) adminStats(c *gin.Context) {
	out, byModel, ok := s.collect(c, store.Owner{}, true)
	if !ok {
		return
	}
	service, err := s.store.ServiceOverview(c.Request.Context())
	if err != nil {
		s.internal(c, err)
		return
	}
	all, reports := feedbackStats{}, map[string]*feedbackStats{}
	for _, r := range service.Reports {
		if reports[r.ModelVersion] == nil {
			reports[r.ModelVersion] = &feedbackStats{}
		}
		all.add(r)
		reports[r.ModelVersion].add(r)
	}
	models := make([]modelJSON, len(service.Models))
	for i, m := range service.Models {
		models[i] = modelJSON{Version: m.Version, Algorithm: m.Algorithm, Thresholds: m.Thresholds, TestMetrics: m.TestMetrics,
			RegisteredAt: m.RegisteredAt.UTC(), Analyses: byModel[m.Version]}
		if f := reports[m.Version]; f != nil {
			models[i].Feedback = *f
		}
	}
	c.JSON(http.StatusOK, struct {
		statsJSON
		Users             int           `json:"users"`
		ActiveConnections int           `json:"active_connections"`
		Feedback          feedbackStats `json:"feedback"`
		Models            []modelJSON   `json:"models"`
	}{out, service.Users, service.ActiveConnections, all, models})
}

func (f *feedbackStats) add(r store.ReportGroup) {
	f.Total += r.Count
	switch {
	case r.Classification == r.CorrectLabel:
		f.Confirmed += r.Count
	case r.CorrectLabel == policy.Safe:
		f.FalsePositives += r.Count
	case r.Classification == policy.Safe:
		f.FalseNegatives += r.Count
	default:
		f.WrongLevel += r.Count
	}
}

// collect returns the totals for all time, the trend for the requested days and the number of analyses by model.
func (s *Server) collect(c *gin.Context, owner store.Owner, all bool) (statsJSON, map[string]int, bool) {
	out := statsJSON{ByClass: map[string]int{policy.Safe: 0, policy.Suspicious: 0, policy.Fraudulent: 0},
		BySource: map[string]int{"web": 0, "telegram": 0, "sms": 0}}
	days, err1 := strconv.Atoi(c.DefaultQuery("days", "30"))
	offset, err2 := strconv.Atoi(c.DefaultQuery("tz_offset", "0"))
	if err1 != nil || err2 != nil || days < 1 || days > maxDays || offset < -maxOffset || offset > maxOffset {
		fail(c, http.StatusBadRequest, "invalid_period", "days must be 1 to 90 and tz_offset -840 to 840 minutes.")
		return out, nil, false
	}
	now := time.Now().In(time.FixedZone("", offset*60))
	first := time.Date(now.Year(), now.Month(), now.Day()-days+1, 0, 0, 0, 0, now.Location())
	groups, err := s.store.GroupAnalyses(c.Request.Context(), owner, all)
	var counts []store.DayCount
	if err == nil {
		counts, err = s.store.CountDays(c.Request.Context(), owner, all, first, offset)
	}
	if err != nil {
		s.internal(c, err)
		return out, nil, false
	}

	byModel := map[string]int{}
	var confidence, risk float64
	for _, g := range groups {
		out.Total += g.Count
		out.ByClass[g.Classification] += g.Count
		out.BySource[g.Source] += g.Count
		byModel[g.ModelVersion] += g.Count
		value := policy.Confidence(g.PFraud, g.Thresholds)
		confidence += value * float64(g.Count)
		if g.Classification == policy.Safe {
			value = 1 - value
		}
		risk += value * float64(g.Count) // the same numbers that the user sees in the single results
	}
	if out.Total > 0 {
		average := func(sum float64) *float64 {
			v := math.Round(sum/float64(out.Total)*1e4) / 1e4
			return &v
		}
		out.FraudRate = average(float64(out.ByClass[policy.Fraudulent]))
		out.AverageConfidence, out.AverageRisk = average(confidence), average(risk)
	}

	index := make(map[string]int, days)
	out.Trend = make([]dayJSON, days)
	for i := range days {
		date := first.AddDate(0, 0, i).Format(time.DateOnly)
		out.Trend[i].Date, index[date] = date, i
	}
	for _, d := range counts {
		i, ok := index[d.Date]
		if !ok { // midnight passed between the two queries
			continue
		}
		switch d.Classification {
		case policy.Safe:
			out.Trend[i].Safe = d.Count
		case policy.Suspicious:
			out.Trend[i].Suspicious = d.Count
		default:
			out.Trend[i].Fraudulent = d.Count
		}
	}
	return out, byModel, true
}

type reportJSON struct {
	ID           string       `json:"id"`
	CorrectLabel string       `json:"correct_label"`
	Comment      *string      `json:"comment"`
	CreatedAt    time.Time    `json:"created_at"`
	Analysis     reportedJSON `json:"analysis"`
}

type reportedJSON struct {
	ID                string    `json:"id"`
	Classification    string    `json:"classification"`
	Confidence        float64   `json:"confidence"`
	Source            string    `json:"source"`
	Language          *string   `json:"language,omitempty"`
	LanguageSupported bool      `json:"language_supported"`
	ModelVersion      string    `json:"model_version"`
	Preview           string    `json:"preview"`
	CreatedAt         time.Time `json:"created_at"`
}

// reports lists the feedback of all users with the masked previews, without saying who sent it.
func (s *Server) reports(c *gin.Context) {
	limit, offset, ok := readPage(c)
	if !ok {
		return
	}
	items, total, err := s.store.ListReports(c.Request.Context(), limit, offset)
	if err != nil {
		s.internal(c, err)
		return
	}
	out := make([]reportJSON, len(items))
	for i, x := range items {
		a := x.Analysis
		out[i] = reportJSON{ID: x.ID, CorrectLabel: x.CorrectLabel, Comment: x.Comment, CreatedAt: x.CreatedAt.UTC(),
			Analysis: reportedJSON{ID: a.ID, Classification: a.Classification, Confidence: policy.Confidence(a.PFraud, a.Thresholds),
				Source: a.Source, Language: a.Language, LanguageSupported: a.LanguageSupported, ModelVersion: a.ModelVersion,
				Preview: a.Preview, CreatedAt: a.CreatedAt.UTC()}}
	}
	c.JSON(http.StatusOK, gin.H{"items": out, "total": total})
}
