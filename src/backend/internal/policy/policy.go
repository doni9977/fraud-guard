// Package policy maps the fraud probability of the ML service to the risk shown to the user (FR-2, FR-12).
package policy

import "math"

const (
	Safe       = "safe"
	Suspicious = "suspicious"
	Fraudulent = "fraudulent"
)

// Thresholds belong to a model version and are fixed on its validation split.
type Thresholds struct {
	Suspicious float64 `json:"suspicious"`
	Fraudulent float64 `json:"fraudulent"`
}

type Warning struct {
	Show  bool   `json:"show"`
	Title string `json:"title"`
	Text  string `json:"text"`
}

func Classify(p float64, t Thresholds) string {
	switch {
	case p >= t.Fraudulent:
		return Fraudulent
	case p >= t.Suspicious:
		return Suspicious
	default:
		return Safe
	}
}

// RiskScore puts the probability on the risk scale of the interface, where Suspicious starts at 0.30 and
// Fraudulent at 0.70 (FR-2). Every model version has its own thresholds, so the raw probability would be
// misleading: with a threshold of 0.29 a Fraudulent result could show "29%". The order of messages is kept.
func RiskScore(p float64, t Thresholds) float64 {
	segment := func(from, to, low, high float64) float64 {
		if to <= from {
			return high
		}
		return low + (high-low)*(p-from)/(to-from)
	}
	switch {
	case p < t.Suspicious:
		return segment(0, t.Suspicious, 0, 0.30)
	case p < t.Fraudulent:
		return segment(t.Suspicious, t.Fraudulent, 0.30, 0.70)
	default:
		return segment(t.Fraudulent, 1, 0.70, 1)
	}
}

const maxConfidence = 0.99 // an automatic assessment is never certain

// Confidence is the risk score for Suspicious and Fraudulent and its complement for Safe.
func Confidence(p float64, t Thresholds) float64 {
	score := RiskScore(p, t)
	if Classify(p, t) == Safe {
		score = 1 - score
	}
	return min(maxConfidence, math.Round(score*1e4)/1e4)
}

func RiskLevel(classification string) string {
	switch classification {
	case Fraudulent:
		return "high"
	case Suspicious:
		return "medium"
	default:
		return "low"
	}
}

// WarningFor returns the high-risk warning. Adapters notify the user when Show is true, so it is set only for
// Fraudulent results.
func WarningFor(classification string) Warning {
	if classification == Fraudulent {
		return Warning{true, "High-risk message detected", "Do not open links or share personal information."}
	}
	return Warning{}
}

func ValidLabel(s string) bool {
	return s == Safe || s == Suspicious || s == Fraudulent
}
